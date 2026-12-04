#!/usr/bin/env bash
# Deploys the working tree to the ALT beta server. Run from the repository root in Git Bash:
#   bash deploy/beta/deploy.sh            update the code and restart the beta
#   bash deploy/beta/deploy.sh --seed     first deployment: also build the demo story before starting
#   bash deploy/beta/deploy.sh --showcase also add the showcase (team and writer AIs) from .data/showcase
#                                          (python services/trainer/showcase/prepare_showcase.py makes it)
# Reads BETA_SERVER_IP and BETA_SSH_USER from .env.beta and uses the SSH key ~/.ssh/alt_beta (the user has sudo).
set -euo pipefail
cd "$(dirname "$0")/../.."
IP="$(grep -E '^BETA_SERVER_IP=' .env.beta | cut -d= -f2- | tr -d '\r')"
[ -n "$IP" ] || { echo "BETA_SERVER_IP is empty in .env.beta"; exit 1; }
USR="$(grep -E '^BETA_SSH_USER=' .env.beta | cut -d= -f2- | tr -d '\r')"; USR="${USR:-ubuntu}"
SSH="ssh -i $HOME/.ssh/alt_beta -o StrictHostKeyChecking=accept-new $USR@$IP"

echo "packing the code…"
tar czf /tmp/alt-beta.tgz \
  --exclude=node_modules --exclude=.git --exclude=.data --exclude=_archive --exclude=docs --exclude=artifacts \
  --exclude=.next --exclude='.env' --exclude='.env.*' --exclude='apps/alter' --exclude='apps/altera' \
  --exclude='packages/alt_account' --exclude='packages/contracts/artifacts' --exclude='packages/contracts/cache' \
  --exclude='*.log' --exclude=.venv --exclude=.models --exclude=__pycache__ \
  package.json package-lock.json packages services apps scripts deploy
echo "uploading ($(du -h /tmp/alt-beta.tgz | cut -f1))…"
scp -i "$HOME/.ssh/alt_beta" -q /tmp/alt-beta.tgz "$USR@$IP:/tmp/alt-beta.tgz"
if [ "${1:-}" = "--showcase" ]; then
  # Only the writers' prepared texts (style.txt, the works, manifest.json), not the raw downloads or training runs.
  [ -d .data/showcase ] || { echo "no .data/showcase: run python services/trainer/showcase/prepare_showcase.py first"; exit 1; }
  (cd .data/showcase && tar czf /tmp/alt-showcase.tgz --exclude=./raw --exclude=./runs .)
  scp -i "$HOME/.ssh/alt_beta" -q /tmp/alt-showcase.tgz "$USR@$IP:/tmp/alt-showcase.tgz"
fi

$SSH sudo bash -s -- "${1:-}" <<'REMOTE'
set -euo pipefail
SEED="${1:-}"
rm -rf /opt/alt/app.new && mkdir -p /opt/alt/app.new
tar xzf /tmp/alt-beta.tgz -C /opt/alt/app.new && chown -R alt:alt /opt/alt/app.new
cd /opt/alt/app.new
echo "installing dependencies…"
sudo -u alt npm ci --no-audit --no-fund --loglevel=error
echo "building the contracts and the two websites…"
(cd packages/contracts && sudo -u alt node ../../node_modules/hardhat/dist/src/cli.js build >/dev/null)
(cd apps/altar-web && sudo -u alt NEXT_TELEMETRY_DISABLED=1 npx next build >/dev/null)
(cd apps/command-centre && sudo -u alt NEXT_TELEMETRY_DISABLED=1 npx next build >/dev/null)
echo "setting up the ML service (packages and pinned models, kept between deployments)…"
dpkg -s python3-venv >/dev/null 2>&1 || DEBIAN_FRONTEND=noninteractive apt-get install -y -q python3-venv >/dev/null
[ -x /var/lib/alt/ml-venv/bin/python ] || sudo -u alt python3 -m venv /var/lib/alt/ml-venv
(cd services/ml && sudo -u alt /var/lib/alt/ml-venv/bin/python -m pip install --quiet --disable-pip-version-check -r requirements.txt \
  && sudo -u alt env ML_MODEL_DIR=/var/lib/alt/models /var/lib/alt/ml-venv/bin/python models.py >/dev/null)
systemctl stop alt-beta 2>/dev/null || true
rm -rf /opt/alt/app.old
[ -d /opt/alt/app ] && mv /opt/alt/app /opt/alt/app.old
mv /opt/alt/app.new /opt/alt/app
if [ "$SEED" = "--showcase" ]; then
  rm -rf /var/lib/alt/showcase && mkdir -p /var/lib/alt/showcase
  tar xzf /tmp/alt-showcase.tgz -C /var/lib/alt/showcase && chown -R alt:alt /var/lib/alt/showcase
fi
if [ "$SEED" = "--seed" ] || [ "$SEED" = "--showcase" ]; then
  echo "building the demo story or the showcase (several minutes)…"
  # It runs in development mode (the development mailbox gives it the email codes), so nothing may reach it.
  systemctl stop caddy
  cd /opt/alt/app
  sudo -u alt env $(cat /etc/alt/db.env) ALT_ENV_FILE=/etc/alt/beta.env ALT_STATE_DIR=/var/lib/alt node deploy/beta/start.mjs "$SEED"
  systemctl start caddy
fi
systemctl enable --now alt-beta
systemctl restart alt-beta
echo "deployed."
REMOTE
