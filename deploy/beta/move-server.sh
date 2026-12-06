#!/usr/bin/env bash
# Moves the ALT beta to a new server (owner, 2026-12-06: a new AWS account), keeping everything: accounts, AIs and
# their trained versions, the private test chain, uploads, the apps' updates and the keys that unlock wallets and 2FA.
# Run from the repository root in Git Bash on the PC that has .env.beta and ~/.ssh/alt_beta:
#
#   bash deploy/beta/move-server.sh <new-ip>    the move (the old server stays as it is until the copy, ~15 min down)
#   bash deploy/beta/move-server.sh --rehost    only rewrite the old address in the database (after restoring a
#                                               backup made on the old server)
#
# The new server: Ubuntu 24.04, user ubuntu with sudo, the alt_beta key (deploy/beta/README.md, "A new server").
# Steps: prepare the new server and deploy the code (the old one still serves) → stop the old one and copy its
# database and /var/lib/alt (also kept on this PC in .data/beta-move-<date>/) → put them on the new one and rewrite
# the old address stored in the database → start → reconnect the trainer → the old address forwards to the new
# server, so apps not yet updated keep working.
set -Eeuo pipefail
cd "$(dirname "$0")/../.."
val() { { grep -E "^$1=" .env.beta || true; } | cut -d= -f2- | tr -d '\r'; }
USR="$(val BETA_SSH_USER)"; USR="${USR:-ubuntu}"
KEY="$HOME/.ssh/alt_beta"
on() { local ip="$1"; shift; ssh -i "$KEY" -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 "$USR@$ip" "$@"; }
host() { echo "${1//./-}.sslip.io"; }

# Every column in ALT's schemas that holds text: the old public address becomes the new one (pictures' URLs).
rehost() {
  local ip="$1" old="$2" new="$3" db="${4:-alt_beta}"
  on "$ip" "sudo -u postgres psql -d $db -v ON_ERROR_STOP=1 -q" <<SQL
DO \$\$
DECLARE r record; n bigint; total bigint := 0;
BEGIN
  FOR r IN SELECT c.table_schema s, c.table_name t, c.column_name col, c.udt_name u
             FROM information_schema.columns c JOIN information_schema.tables b USING (table_schema, table_name)
            WHERE c.table_schema IN ('core', 'altera', 'altar') AND b.table_type = 'BASE TABLE'
              AND c.udt_name IN ('text', 'varchar', 'jsonb', '_text')
  LOOP
    EXECUTE format('SELECT count(*) FROM %I.%I WHERE %I::text LIKE %L', r.s, r.t, r.col, '%$old%') INTO n;
    IF n > 0 THEN
      EXECUTE format('UPDATE %I.%I SET %I = replace(%I::text, %L, %L)::%s WHERE %I::text LIKE %L',
                     r.s, r.t, r.col, r.col, '$old', '$new', r.u, r.col, '%$old%');
      RAISE NOTICE '%.%.%: % rows', r.s, r.t, r.col, n;
      total := total + n;
    END IF;
  END LOOP;
  RAISE NOTICE 'address rewritten in % rows', total;
END
\$\$;
SQL
}

if [ "${1:-}" = "--rehost" ]; then
  OLD="$(val BETA_OLD_SERVER_IP)"; IP="$(val BETA_SERVER_IP)"
  [ -n "$OLD" ] && [ -n "$IP" ] || { echo "needs BETA_OLD_SERVER_IP and BETA_SERVER_IP in .env.beta"; exit 1; }
  rehost "$IP" "$(host "$OLD")" "$(host "$IP")"
  exit 0
fi

NEW="${1:?usage: move-server.sh <new-ip>   (or --rehost)}"
[[ "$NEW" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "give the new server's public IP (the Elastic IP), e.g. 13.200.1.2"; exit 1; }
OLD="$(val BETA_SERVER_IP)"
[ -n "$OLD" ] || { echo "BETA_SERVER_IP (the old server) is empty in .env.beta"; exit 1; }
[ "$OLD" != "$NEW" ] || { echo "the new IP is the one already in .env.beta: nothing to move"; exit 1; }
OLDHOST="$(host "$OLD")"; NEWHOST="$(host "$NEW")"
echo "moving the beta: https://$OLDHOST → https://$NEWHOST"
on "$NEW" true || { echo "cannot sign in to $USR@$NEW with ~/.ssh/alt_beta (key pair, security group port 22?)"; exit 1; }
on "$NEW" 'lsb_release -rs | grep -q "^24.04"' || { echo "the new server should run Ubuntu 24.04"; exit 1; }

echo "1/6 preparing the new server (Node.js, PostgreSQL, Caddy, firewall)…"
scp -i "$KEY" -q deploy/beta/setup.sh "$USR@$NEW:/tmp/setup.sh"
on "$NEW" "sudo bash /tmp/setup.sh $NEWHOST >/tmp/setup.log 2>&1 && rm /tmp/setup.sh" || { echo "setup failed: see /tmp/setup.log on the new server"; exit 1; }

echo "2/6 settings and code on the new server (the old one still serves)…"
# From here on .env.beta points at the new server; the old address is kept for --rehost and the forward.
sed -i.bak -E "s/^BETA_SERVER_IP=.*/BETA_SERVER_IP=$NEW/" .env.beta && rm -f .env.beta.bak
grep -q '^BETA_OLD_SERVER_IP=' .env.beta && sed -i -E "s/^BETA_OLD_SERVER_IP=.*/BETA_OLD_SERVER_IP=$OLD/" .env.beta \
  || printf '\n# The server before the move (deploy/beta/move-server.sh)\nBETA_OLD_SERVER_IP=%s\n' "$OLD" >> .env.beta
undo() { sed -i -E "s/^BETA_SERVER_IP=.*/BETA_SERVER_IP=$OLD/" .env.beta; echo "stopped: .env.beta points at the old server again"; }
trap undo ERR
bash deploy/beta/configure.sh
bash deploy/beta/deploy.sh
trap - ERR

echo "3/6 stopping the old server and copying its data (the site is down from now until step 5)…"
OUT=".data/beta-move-$(date +%Y-%m-%d)"
mkdir -p "$OUT"
restart_old() { undo; on "$OLD" 'sudo systemctl start alt-beta' || true; echo "the old server is serving again; the new one keeps the code (run the move again)"; }
trap restart_old ERR
on "$OLD" 'sudo systemctl stop alt-beta'
on "$OLD" 'sudo -u postgres pg_dump -Fc alt_beta' > "$OUT/alt_beta.dump"
# The models and the ML packages are made again by deploy.sh; everything else under /var/lib/alt moves.
on "$OLD" 'cd /var/lib/alt && sudo tar czf - --exclude=./ml-venv --exclude=./models .' > "$OUT/var-lib-alt.tgz"
[ -s "$OUT/alt_beta.dump" ] && [ -s "$OUT/var-lib-alt.tgz" ] || { echo "the copy is empty"; false; }
echo "   copied: database $(du -h "$OUT/alt_beta.dump" | cut -f1), files $(du -h "$OUT/var-lib-alt.tgz" | cut -f1) (kept in $OUT)"

echo "4/6 putting the data on the new server…"
scp -i "$KEY" -q "$OUT/alt_beta.dump" "$OUT/var-lib-alt.tgz" "$USR@$NEW:/tmp/"
on "$NEW" sudo bash -s <<'REMOTE'
set -euo pipefail
systemctl stop alt-beta
# The empty start of step 2 made its own keys and chain: the old server's replace them.
cd /var/lib/alt && find . -mindepth 1 -maxdepth 1 ! -name ml-venv ! -name models -exec rm -rf {} +
tar xzf /tmp/var-lib-alt.tgz -C /var/lib/alt && chown -R alt:alt /var/lib/alt
sudo -u postgres psql -q -v ON_ERROR_STOP=1 -c 'DROP DATABASE alt_beta' -c 'CREATE DATABASE alt_beta OWNER alt'
sudo -u postgres pg_restore --exit-on-error -d alt_beta /tmp/alt_beta.dump
rm -f /tmp/alt_beta.dump /tmp/var-lib-alt.tgz
REMOTE
rehost "$NEW" "$OLDHOST" "$NEWHOST"

echo "5/6 starting the new server…"
on "$NEW" 'sudo systemctl start alt-beta'
ok=""
for _ in $(seq 1 60); do
  if [ "$(curl -s -o /dev/null -w '%{http_code}' "https://$NEWHOST/core/health")" = 200 ]; then ok=1; break; fi
  sleep 5
done
[ -n "$ok" ] || { echo "the new server did not answer in 5 minutes: journalctl -u alt-beta on it"; false; }
trap - ERR
echo "   https://$NEWHOST answers"

echo "6/6 the trainer and the old address…"
bash deploy/beta/add-trainer.sh "$(grep -E '^TRAINER_NAME=' .data/trainer/.env 2>/dev/null | cut -d= -f2- | tr -d '\r' || echo rtx3070-pc)" >/dev/null
# The old server no longer runs ALT (and does not start it after a reboot); its Caddy forwards the old address to
# the new server, so apps built for the old address keep working until they update. Its data stays as it was.
on "$OLD" sudo bash -s -- "$OLDHOST" "$NEWHOST" <<'REMOTE'
set -euo pipefail
systemctl disable alt-beta >/dev/null 2>&1 || true
cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.before-move
cat > /etc/caddy/Caddyfile <<EOF
# The beta moved to https://$2 (deploy/beta/move-server.sh): this address forwards there.
$1 {
	request_body {
		max_size 30MB
	}
	reverse_proxy https://$2 {
		header_up Host {upstream_hostport}
	}
}
EOF
systemctl reload caddy
REMOTE

cat <<EOF

Moved. The beta is at https://$NEWHOST (the old address forwards there).
Next:
  1. The training PC: in services\\trainer\\.env set ALT_TUNNEL_HOST=$NEW, then in services\\trainer
     remove and install the trainer again (services/trainer/README.md, "Updating the trainer").
  2. New apps for the new address: powershell -ExecutionPolicy Bypass -File deploy/beta/build-apks.ps1, then
     bash deploy/beta/publish-apks.sh "The beta moved to a new server" (the apps offer it through the forward).
  3. When everyone has the new apps: terminate the old instance and release its Elastic IP in the old AWS account.
     A copy of the old data stays in $OUT.
EOF
