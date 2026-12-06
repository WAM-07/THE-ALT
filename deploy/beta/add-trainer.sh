#!/usr/bin/env bash
# Connects a training PC (e.g. the RTX 3070 PC) to the beta server as ALT's trainer. Run from the repository root in
# Git Bash on this PC (the one with .env.beta and ~/.ssh/alt_beta):
#   bash deploy/beta/add-trainer.sh [trainer-name]        (default rtx3070-pc)
# It makes, once:
#   - BETA_TRAINER_KEY in .env.beta: a key that opens only Core's trainer socket (/internal/trainer/*), set as
#     TRAINER_KEY on the server (Core restarts, a few seconds);
#   - an SSH key that can only open a tunnel to Core on the server (user alt-tunnel: no shell, no other port);
#   - .data/trainer/: the trainer's .env and its tunnel key, to copy into services/trainer/ on the training PC.
# The trainer socket is never open to the internet (the gateway refuses /internal/*); the PC reaches it through
# the tunnel. Running it again keeps the same keys (delete .data/trainer and BETA_TRAINER_KEY to replace them).
set -euo pipefail
cd "$(dirname "$0")/../.."
NAME="${1:-rtx3070-pc}"
[[ "$NAME" =~ ^[a-z0-9][a-z0-9._-]{0,62}$ ]] || { echo "the trainer name may use a-z, 0-9, '.', '_' and '-'"; exit 1; }
val() { { grep -E "^$1=" .env.beta || true; } | cut -d= -f2- | tr -d '\r'; }
IP="$(val BETA_SERVER_IP)"; USR="$(val BETA_SSH_USER)"; USR="${USR:-ubuntu}"
[ -n "$IP" ] || { echo "BETA_SERVER_IP is empty in .env.beta"; exit 1; }
SSH="ssh -i $HOME/.ssh/alt_beta -o StrictHostKeyChecking=accept-new $USR@$IP"
OUT=.data/trainer
mkdir -p "$OUT"

# 1. The trainer key (kept in .env.beta, so configure.sh writes it to the server every time).
KEY="$(val BETA_TRAINER_KEY)"
if [ -z "$KEY" ]; then
  KEY="$(node -e 'console.log(require("crypto").randomBytes(32).toString("base64url"))')"
  printf '\n# The training PC'"'"'s key for the trainer socket only (deploy/beta/add-trainer.sh)\nBETA_TRAINER_KEY=%s\n' "$KEY" >> .env.beta
  echo "made a trainer key (BETA_TRAINER_KEY in .env.beta)"
fi

# 2. The tunnel key.
if [ ! -f "$OUT/tunnel_key" ]; then
  ssh-keygen -q -t ed25519 -N "" -C "alt-trainer-tunnel" -f "$OUT/tunnel_key"
  echo "made the tunnel key"
fi
PUB="$(cat "$OUT/tunnel_key.pub")"

# 3. The server: a tunnel-only user, and TRAINER_KEY for Core.
# ssh joins the remote command into one line: quote the key (it has spaces) for the remote shell.
$SSH "sudo bash -s -- $(printf %q "$KEY") $(printf %q "$PUB")" <<'REMOTE'
set -euo pipefail
KEY="$1"; PUB="$2"
id alt-tunnel >/dev/null 2>&1 || useradd --system --create-home --home-dir /var/lib/alt-tunnel --shell /usr/sbin/nologin alt-tunnel
install -d -o alt-tunnel -g alt-tunnel -m 700 /var/lib/alt-tunnel/.ssh
# This key may only forward to Core on the server itself, and open one port on the server's loopback for the PC's
# inference server (the trained AIs answer from the PC; ADAPTER_INFERENCE_URL): no shell, no commands, no other port.
echo "restrict,port-forwarding,permitopen=\"127.0.0.1:4000\",permitlisten=\"127.0.0.1:4600\",command=\"/usr/sbin/nologin\" $PUB" > /var/lib/alt-tunnel/.ssh/authorized_keys
chown alt-tunnel:alt-tunnel /var/lib/alt-tunnel/.ssh/authorized_keys && chmod 600 /var/lib/alt-tunnel/.ssh/authorized_keys
# A PC that vanished (power cut) must not hold port 4600 for hours: drop its tunnel after ~90 s of silence.
printf 'Match User alt-tunnel\n\tClientAliveInterval 30\n\tClientAliveCountMax 3\n' > /etc/ssh/sshd_config.d/alt-tunnel.conf
sshd -t && systemctl reload ssh
if grep -q '^TRAINER_KEY=' /etc/alt/beta.env; then
  sed -i "s|^TRAINER_KEY=.*|TRAINER_KEY=$KEY|" /etc/alt/beta.env
else
  echo "TRAINER_KEY=$KEY" >> /etc/alt/beta.env
fi
systemctl restart alt-beta
REMOTE
echo "server ready (tunnel user alt-tunnel, TRAINER_KEY set, ALT restarted)"

# 4. What the training PC needs (copy both files into services/trainer/ there).
cat > "$OUT/.env" <<EOF
# ALT's trainer on this PC (written by deploy/beta/add-trainer.sh). Keep this file private.
CORE_URL=http://127.0.0.1:4700
TRAINER_KEY=$KEY
TRAINER_NAME=$NAME
ALT_TUNNEL_HOST=$IP
ALT_TUNNEL_USER=alt-tunnel
ALT_TUNNEL_PORT=4700
EOF
echo
echo "Copy these two files into services/trainer/ on the training PC (USB or a private share, never the repository):"
echo "  $OUT/.env"
echo "  $OUT/tunnel_key"
echo "then follow services/trainer/README.md, \"The trainer PC for the beta server\"."
