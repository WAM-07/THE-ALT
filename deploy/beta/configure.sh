#!/usr/bin/env bash
# Writes the beta server's settings (/etc/alt/beta.env) from .env.beta and uploads them. Run from the repository
# root in Git Bash after setup.sh:  bash deploy/beta/configure.sh   (again after changing .env.beta, then restart)
set -euo pipefail
cd "$(dirname "$0")/../.."
val() { { grep -E "^$1=" .env.beta || true; } | cut -d= -f2- | tr -d '\r'; }  # a missing key is empty
IP="$(val BETA_SERVER_IP)"; USR="$(val BETA_SSH_USER)"; USR="${USR:-ubuntu}"; MAIL="$(val BETA_GMAIL_ADDRESS)"; APPPW="$(val BETA_GMAIL_APP_PASSWORD | tr -d ' ')"
DEMOPW="$(val BETA_DEMO_PASSWORD)"; GROQ="$(val BETA_GROQ_API_KEY)"; GEMINI="$(val BETA_GEMINI_API_KEY)"
for v in IP MAIL APPPW DEMOPW GROQ; do [ -n "${!v}" ] || { echo "$v is empty in .env.beta"; exit 1; }; done
# Optional (empty = off): Pinata for IPFS, the Firebase key for push, Polygon Amoy instead of the private test chain.
PINATA="$(val BETA_PINATA_JWT)"; [ -n "$PINATA" ] || PINATA="$(grep -E '^PINATA_JWT=' .env 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '\r')"
FCM_FILE="$(val BETA_FCM_SERVICE_ACCOUNT_FILE)"; FCM_FILE="${FCM_FILE:-.data/firebase-service-account.json}"
CHAIN="$(val BETA_CHAIN_MODE)"; RPC="$(val BETA_CHAIN_RPC_URL)"; RELAYER="$(val BETA_RELAYER_PRIVATE_KEY)"; GOVERNOR="$(val BETA_GOVERNOR_PRIVATE_KEY)"
if [ "$CHAIN" = "amoy" ]; then
  for v in RPC RELAYER; do [ -n "${!v}" ] || { echo "BETA_CHAIN_MODE=amoy needs $v in .env.beta"; exit 1; }; done
  [ -f packages/contracts/deployments/amoy.json ] || { echo "deploy the contracts to Amoy first (packages/contracts/deployments/amoy.json)"; exit 1; }
fi
HOST="${IP//./-}.sslip.io"
OUT="$(mktemp)"
cat > "$OUT" <<EOF
# ALT beta server settings, written by deploy/beta/configure.sh from .env.beta
ALT_PUBLIC_URL=https://${HOST}
MAIL_MODE=smtp
SMTP_URL=smtps://${MAIL/@/%40}:${APPPW}@smtp.gmail.com:465
MAIL_FROM=ALT Beta <${MAIL}>
GROQ_API_KEY=${GROQ}
GEMINI_API_KEY=${GEMINI}
ADMIN_EMAILS=admin@demo.alt
ALT_DEMO_PASSWORD=${DEMOPW}
EOF
if [ -n "$PINATA" ]; then printf 'IPFS_MODE=pinata\nPINATA_JWT=%s\n' "$PINATA" >> "$OUT"; fi
if [ -f "$FCM_FILE" ]; then echo "FCM_SERVICE_ACCOUNT=/etc/alt/firebase-service-account.json" >> "$OUT"; fi
# The trainer PC's key (add-trainer.sh makes it): opens only the trainer socket.
TRAINER="$(val BETA_TRAINER_KEY)"; if [ -n "$TRAINER" ]; then echo "TRAINER_KEY=$TRAINER" >> "$OUT"; fi
# The training PC also serves the trained AIs through its tunnel (windows/run-trainer.ps1); when it is off, they
# answer with the base engine.
if [ -n "$TRAINER" ]; then echo "ADAPTER_INFERENCE_URL=http://127.0.0.1:4600" >> "$OUT"; fi
if [ "$CHAIN" = "amoy" ]; then
  printf 'CHAIN_MODE=amoy\nCHAIN_RPC_URL=%s\nRELAYER_PRIVATE_KEY=%s\nCHAIN_CONFIRMATIONS=2\nCHAIN_LOG_RANGE=10\nSTARTER_TEST_POL=0\n' "$RPC" "$RELAYER" >> "$OUT"
  [ -n "$GOVERNOR" ] && echo "GOVERNOR_PRIVATE_KEY=$GOVERNOR" >> "$OUT"
else
  echo "STARTER_TEST_POL=100" >> "$OUT"
fi
scp -i "$HOME/.ssh/alt_beta" -q "$OUT" "$USR@$IP:/tmp/beta.env"
rm -f "$OUT"
ssh -i "$HOME/.ssh/alt_beta" "$USR@$IP" 'sudo install -o root -g alt -m 640 /tmp/beta.env /etc/alt/beta.env && rm -f /tmp/beta.env'
if [ -f "$FCM_FILE" ]; then
  scp -i "$HOME/.ssh/alt_beta" -q "$FCM_FILE" "$USR@$IP:/tmp/fcm.json"
  ssh -i "$HOME/.ssh/alt_beta" "$USR@$IP" 'sudo install -o root -g alt -m 640 /tmp/fcm.json /etc/alt/firebase-service-account.json && rm -f /tmp/fcm.json'
  echo "Firebase key uploaded (push on)"
fi
[ -n "$PINATA" ] && echo "IPFS: Pinata"
[ "$CHAIN" = "amoy" ] && echo "chain: Polygon Amoy" || echo "chain: the private test chain"
echo "settings uploaded for https://${HOST}"
