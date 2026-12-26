#!/usr/bin/env bash
# One command to run the whole stack, locally or on a VPS.
#
#   ./scripts/run.sh local
#   ./scripts/run.sh vps --domain example.com --email you@example.com
#   ./scripts/run.sh status | logs | down | check
#
# What it does, in order:
#   1. Creates .env from .env.example when missing.
#   2. Generates every infrastructure secret that does not exist yet.
#   3. Starts Vault, initializes and unseals it on first run, enables
#      KV v2 and AppRole, and stores all secrets in Vault.
#   4. Writes only SHA-256 fingerprints of the secrets into .env, and
#      scrubs any secret value you typed there. A hash proves a value
#      matches, it cannot recover it. The value itself lives in Vault.
#   5. Renders .env.runtime (chmod 600, gitignored) from Vault for
#      Docker Compose, and the Traefik routes for the subdomains:
#      app, api, n8n, webhook, evogo, clickhouse, secret.
#   6. Builds and starts the stack, then waits for the app health check.
set -euo pipefail
cd "$(dirname "$0")/.."

MODE="${1:-local}"
shift || true
DOMAIN_ARG=""
EMAIL_ARG=""
while [ $# -gt 0 ]; do
  case "$1" in
    --domain) DOMAIN_ARG="$2"; shift 2 ;;
    --email) EMAIL_ARG="$2"; shift 2 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

# ---------- small helpers ----------
get_env() { # get_env FILE KEY
  python3 - "$1" "$2" <<'PY'
import sys
path, key = sys.argv[1], sys.argv[2]
try:
    for line in open(path):
        line = line.strip()
        if line.startswith(key + "="):
            print(line.split("=", 1)[1].strip().strip('"').strip("'"))
            break
except FileNotFoundError:
    pass
PY
}

set_env() { # set_env FILE KEY VALUE
  python3 - "$1" "$2" "$3" <<'PY'
import re, sys
path, key, value = sys.argv[1], sys.argv[2], sys.argv[3]
try:
    text = open(path).read()
except FileNotFoundError:
    text = ""
pattern = re.compile(rf"^{re.escape(key)}=.*$", re.M)
if pattern.search(text):
    text = pattern.sub(f"{key}={value}", text, count=1)
else:
    text = text.rstrip("\n") + f"\n{key}={value}\n"
open(path, "w").write(text)
PY
}

export_env_file() { # export_env_file FILE
  [ -f "$1" ] || return 0
  eval "$(python3 - "$1" <<'PY'
import shlex, sys
for line in open(sys.argv[1]):
    line = line.strip()
    if line and not line.startswith("#") and "=" in line:
        key, value = line.split("=", 1)
        print(f"export {key.strip()}={shlex.quote(value.strip())}")
PY
)"
}

gen() { openssl rand -hex "${1:-32}"; }
fingerprint() { printf '%s' "$1" | sha256sum | cut -d' ' -f1; }

compose() {
  docker compose --env-file .env --env-file .env.runtime "$@"
}

require() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "Missing dependency: $1" >&2
    exit 1
  }
}

# ---------- configuration ----------
[ -f .env ] || cp .env.example .env
chmod 600 .env

case "$MODE" in
  local)
    DOMAIN="${DOMAIN_ARG:-localhost}"
    HTTP_PORT=8080; HTTPS_PORT=8443; PUBLIC_PROTOCOL=http
    BASE_URL="http://%s.${DOMAIN}:${HTTP_PORT}"
    ;;
  vps)
    DOMAIN="${DOMAIN_ARG:-$(get_env .env DOMAIN)}"
    if [ -z "$DOMAIN" ] || [ "$DOMAIN" = "localhost" ]; then
      echo "VPS mode needs a domain: ./scripts/run.sh vps --domain example.com --email you@example.com" >&2
      exit 2
    fi
    HTTP_PORT=80; HTTPS_PORT=443; PUBLIC_PROTOCOL=https
    BASE_URL="https://%s.${DOMAIN}"
    ;;
  down|status|logs|check)
    DOMAIN="$(get_env .env DOMAIN)"; DOMAIN="${DOMAIN:-localhost}"
    HTTP_PORT="$(get_env .env HTTP_PORT)"; HTTP_PORT="${HTTP_PORT:-8080}"
    HTTPS_PORT="$(get_env .env HTTPS_PORT)"; HTTPS_PORT="${HTTPS_PORT:-8443}"
    PUBLIC_PROTOCOL="$(get_env .env PUBLIC_PROTOCOL)"; PUBLIC_PROTOCOL="${PUBLIC_PROTOCOL:-http}"
    BASE_URL="${PUBLIC_PROTOCOL}://%s.${DOMAIN}:${HTTP_PORT}"
    ;;
  *)
    echo "Usage: $0 local|vps|status|logs|down|check [--domain D] [--email E]" >&2
    exit 2
    ;;
esac

ACME_EMAIL="${EMAIL_ARG:-$(get_env .env ACME_EMAIL)}"
APP_URL="$(printf "$BASE_URL" app)"
N8N_URL="$(printf "$BASE_URL" n8n)"
WEBHOOK_URL="$(printf "$BASE_URL" webhook)"

if [ "$MODE" = "local" ] || [ "$MODE" = "vps" ]; then
  set_env .env MODE "$MODE"
  set_env .env DOMAIN "$DOMAIN"
  set_env .env HTTP_PORT "$HTTP_PORT"
  set_env .env HTTPS_PORT "$HTTPS_PORT"
  set_env .env PUBLIC_PROTOCOL "$PUBLIC_PROTOCOL"
  [ -n "$ACME_EMAIL" ] && set_env .env ACME_EMAIL "$ACME_EMAIL"
fi

# Traefik routing for the standard subdomains. clickhouse and secret sit
# behind basic auth (user: admin, password: ADMIN_PASSWORD in Vault).
render_traefik() {
  mkdir -p .runtime/traefik
  local hash entry tls redirect=""
  hash="$(openssl passwd -apr1 "$ADMIN_PASSWORD")"
  if [ "$MODE" = "vps" ]; then
    entry="websecure"
    tls=$'\n      tls:\n        certResolver: letsencrypt'
  else
    entry="web"
    tls=""
  fi
  python3 - "$DOMAIN" "$entry" "$tls" "$hash" "$MODE" <<'PY'
import sys
domain, entry, tls, auth_hash, mode = sys.argv[1:6]
routes = {
    "app": "http://langfuse-web:3000",
    "api": "http://app:3333",
    "n8n": "http://n8n:5678",
    "webhook": "http://n8n:5678",
    "evogo": "http://evogo:8080",
    "clickhouse": "http://clickhouse:8123",
    "secret": "http://vault:8200",
}
out = ["http:", "  routers:"]
for name, url in routes.items():
    out.append(f"    {name}:")
    out.append(f'      rule: "Host(`{name}.{domain}`)"')
    out.append(f"      entryPoints: [{entry}]")
    out.append(f"      service: {name}")
    if name in ("clickhouse", "secret"):
        out.append("      middlewares: [admin-auth]")
    if tls:
        out.append("      tls:")
        out.append("        certResolver: letsencrypt")
    if mode == "vps":
        out.append(f"    {name}-http:")
        out.append(f'      rule: "Host(`{name}.{domain}`)"')
        out.append("      entryPoints: [web]")
        out.append(f"      service: {name}")
        out.append("      middlewares: [https-redirect]")
out.append("  middlewares:")
out.append("    admin-auth:")
out.append("      basicAuth:")
out.append("        users:")
out.append(f'          - "admin:{auth_hash}"')
out.append("    https-redirect:")
out.append("      redirectScheme:")
out.append("        scheme: https")
out.append("        permanent: true")
out.append("  services:")
for name, url in routes.items():
    out.append(f"    {name}:")
    out.append("      loadBalancer:")
    out.append("        servers:")
    out.append(f'          - url: "{url}"')
open(".runtime/traefik/dynamic.yml", "w").write("\n".join(out) + "\n")
PY
}

render_runtime() {
  umask 077
  cat > .env.runtime <<EOF
POSTGRES_PASSWORD=$POSTGRES_PASSWORD
REDIS_PASSWORD=$REDIS_PASSWORD
CLICKHOUSE_PASSWORD=$CLICKHOUSE_PASSWORD
MINIO_ROOT_PASSWORD=$MINIO_ROOT_PASSWORD
LANGFUSE_SALT=$LANGFUSE_SALT
LANGFUSE_ENCRYPTION_KEY=$LANGFUSE_ENCRYPTION_KEY
NEXTAUTH_SECRET=$NEXTAUTH_SECRET
N8N_ENCRYPTION_KEY=$N8N_ENCRYPTION_KEY
EVOGO_API_KEY=$EVOGO_API_KEY
ADMIN_PASSWORD=$ADMIN_PASSWORD
VAULT_ROLE_ID=${VAULT_ROLE_ID:-}
VAULT_SECRET_ID=${VAULT_SECRET_ID:-}
APP_URL=$APP_URL
N8N_URL=$N8N_URL
WEBHOOK_URL=$WEBHOOK_URL
EOF
  chmod 600 .env.runtime
}

# ---------- simple commands ----------
if [ "$MODE" = "check" ]; then
  require python3
  ADMIN_PASSWORD="check-only" render_traefik
  echo "run.sh syntax, .env and Traefik routing render: ok"
  if command -v docker >/dev/null 2>&1; then
    POSTGRES_PASSWORD=x REDIS_PASSWORD=x CLICKHOUSE_PASSWORD=x \
    MINIO_ROOT_PASSWORD=x LANGFUSE_SALT=x LANGFUSE_ENCRYPTION_KEY=x \
    NEXTAUTH_SECRET=x N8N_ENCRYPTION_KEY=x EVOGO_API_KEY=x \
      docker compose --env-file .env config -q && echo "docker compose config: ok"
  else
    echo "docker not found, compose config not checked"
  fi
  exit 0
fi

require docker; require openssl; require curl; require python3
docker compose version >/dev/null

if [ "$MODE" = "down" ]; then compose down; exit 0; fi
if [ "$MODE" = "status" ]; then compose ps; exit 0; fi
if [ "$MODE" = "logs" ]; then compose logs -f --tail=100; exit 0; fi

# ---------- secrets: generate, then let Vault be the source of truth ----------
export_env_file .env.runtime
POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-$(gen)}"
REDIS_PASSWORD="${REDIS_PASSWORD:-$(gen)}"
CLICKHOUSE_PASSWORD="${CLICKHOUSE_PASSWORD:-$(gen)}"
MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-$(gen)}"
LANGFUSE_SALT="${LANGFUSE_SALT:-$(gen)}"
LANGFUSE_ENCRYPTION_KEY="${LANGFUSE_ENCRYPTION_KEY:-$(gen)}"
NEXTAUTH_SECRET="${NEXTAUTH_SECRET:-$(gen)}"
N8N_ENCRYPTION_KEY="${N8N_ENCRYPTION_KEY:-$(gen)}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-$(gen 16)}"

# One-time inputs: process environment wins, then .env. They are moved
# into Vault below and scrubbed from .env.
OPENAI_API_KEY="${OPENAI_API_KEY:-$(get_env .env OPENAI_API_KEY)}"
OWNER_WHATSAPP_NUMBER="${OWNER_WHATSAPP_NUMBER:-$(get_env .env OWNER_WHATSAPP_NUMBER)}"
LANGFUSE_PUBLIC_KEY="${LANGFUSE_PUBLIC_KEY:-$(get_env .env LANGFUSE_PUBLIC_KEY)}"
LANGFUSE_SECRET_KEY="${LANGFUSE_SECRET_KEY:-$(get_env .env LANGFUSE_SECRET_KEY)}"
EVOGO_API_KEY="${EVOGO_API_KEY:-$(gen)}"

VAULT_ROLE_ID=""; VAULT_SECRET_ID=""
render_runtime
render_traefik

echo "Starting Vault..."
compose up -d vault >/dev/null

VAULT_ADDR_HOST="http://127.0.0.1:${VAULT_PORT:-8200}"
for _ in $(seq 1 30); do
  curl -sf "$VAULT_ADDR_HOST/v1/sys/health?standbyok=true&sealedcode=200&uninitcode=200" >/dev/null 2>&1 && break
  sleep 1
done

mkdir -p .vault; chmod 700 .vault
if [ ! -f .vault/init.json ]; then
  echo "Initializing Vault (first run). Back up .vault/init.json offline:"
  echo "it holds the unseal key and root token. Losing it loses the secrets."
  curl -sf -X POST "$VAULT_ADDR_HOST/v1/sys/init" \
    -d '{"secret_shares":1,"secret_threshold":1}' > .vault/init.json
  chmod 600 .vault/init.json
fi

UNSEAL_KEY="$(python3 -c "import json;print(json.load(open('.vault/init.json'))['keys'][0])")"
ROOT_TOKEN="$(python3 -c "import json;print(json.load(open('.vault/init.json'))['root_token'])")"

SEALED="$(curl -sf "$VAULT_ADDR_HOST/v1/sys/seal-status" | python3 -c "import json,sys;print(json.load(sys.stdin)['sealed'])")"
if [ "$SEALED" = "True" ]; then
  curl -sf -X POST "$VAULT_ADDR_HOST/v1/sys/unseal" \
    -d "{\"key\":\"$UNSEAL_KEY\"}" >/dev/null
  echo "Vault unsealed."
fi

vault_api() { # vault_api METHOD PATH [JSON]
  curl -sf -X "$1" -H "X-Vault-Token: $ROOT_TOKEN" \
    -H 'Content-Type: application/json' \
    ${3:+-d "$3"} "$VAULT_ADDR_HOST/v1/$2"
}

# Engines and auth, idempotent: already-enabled answers are ignored.
vault_api POST sys/mounts/secret '{"type":"kv","options":{"version":"2"}}' >/dev/null 2>&1 || true
vault_api POST sys/auth/approle '{"type":"approle"}' >/dev/null 2>&1 || true
vault_api PUT sys/audit/file \
  '{"type":"file","options":{"file_path":"/vault/logs/audit.log"}}' >/dev/null 2>&1 || true

POLICY_JSON="$(python3 -c "import json;print(json.dumps({'policy':open('infra/vault/app-policy.hcl').read()}))")"
vault_api PUT sys/policies/acl/whatsapp-local-agent "$POLICY_JSON" >/dev/null
vault_api POST auth/approle/role/whatsapp-local-agent \
  '{"token_policies":["whatsapp-local-agent"],"token_ttl":"1h","token_max_ttl":"4h"}' >/dev/null

# Existing Vault values win over freshly generated ones, so rerunning
# this script never rotates a database password under a live volume.
EXISTING="$(vault_api GET secret/data/whatsapp-local-agent 2>/dev/null || echo '{}')"
eval "$(EXISTING="$EXISTING" python3 <<'PY'
import json, os, shlex
try:
    data = json.loads(os.environ["EXISTING"])["data"]["data"]
except Exception:
    data = {}
for key in ["POSTGRES_PASSWORD","REDIS_PASSWORD","CLICKHOUSE_PASSWORD",
            "MINIO_ROOT_PASSWORD","LANGFUSE_SALT","LANGFUSE_ENCRYPTION_KEY",
            "NEXTAUTH_SECRET","N8N_ENCRYPTION_KEY","ADMIN_PASSWORD",
            "EVOGO_API_KEY","OPENAI_API_KEY","OWNER_WHATSAPP_NUMBER",
            "LANGFUSE_PUBLIC_KEY","LANGFUSE_SECRET_KEY"]:
    if data.get(key):
        print(f"VAULT_{key}={shlex.quote(str(data[key]))}")
PY
)"
for key in POSTGRES_PASSWORD REDIS_PASSWORD CLICKHOUSE_PASSWORD \
           MINIO_ROOT_PASSWORD LANGFUSE_SALT LANGFUSE_ENCRYPTION_KEY \
           NEXTAUTH_SECRET N8N_ENCRYPTION_KEY ADMIN_PASSWORD EVOGO_API_KEY; do
  vault_var="VAULT_${key}"
  [ -n "${!vault_var:-}" ] && printf -v "$key" '%s' "${!vault_var}"
done
# User-provided inputs only replace Vault when explicitly given again.
[ -z "$OPENAI_API_KEY" ] && OPENAI_API_KEY="${VAULT_OPENAI_API_KEY:-}"
[ -z "$OWNER_WHATSAPP_NUMBER" ] && OWNER_WHATSAPP_NUMBER="${VAULT_OWNER_WHATSAPP_NUMBER:-}"
[ -z "$LANGFUSE_PUBLIC_KEY" ] && LANGFUSE_PUBLIC_KEY="${VAULT_LANGFUSE_PUBLIC_KEY:-}"
[ -z "$LANGFUSE_SECRET_KEY" ] && LANGFUSE_SECRET_KEY="${VAULT_LANGFUSE_SECRET_KEY:-}"

DATABASE_URL="postgresql://postgres:${POSTGRES_PASSWORD}@postgres:5432/agent"

export POSTGRES_PASSWORD REDIS_PASSWORD CLICKHOUSE_PASSWORD \
  MINIO_ROOT_PASSWORD LANGFUSE_SALT LANGFUSE_ENCRYPTION_KEY \
  NEXTAUTH_SECRET N8N_ENCRYPTION_KEY ADMIN_PASSWORD EVOGO_API_KEY \
  OPENAI_API_KEY OWNER_WHATSAPP_NUMBER LANGFUSE_PUBLIC_KEY \
  LANGFUSE_SECRET_KEY DATABASE_URL
SECRETS_JSON="$(python3 <<'PY'
import json, os
keys = ["POSTGRES_PASSWORD","REDIS_PASSWORD","CLICKHOUSE_PASSWORD",
        "MINIO_ROOT_PASSWORD","LANGFUSE_SALT","LANGFUSE_ENCRYPTION_KEY",
        "NEXTAUTH_SECRET","N8N_ENCRYPTION_KEY","ADMIN_PASSWORD",
        "EVOGO_API_KEY","OPENAI_API_KEY","OWNER_WHATSAPP_NUMBER",
        "LANGFUSE_PUBLIC_KEY","LANGFUSE_SECRET_KEY","DATABASE_URL"]
print(json.dumps({"data": {k: os.environ.get(k, "") for k in keys}}))
PY
)"
vault_api POST secret/data/whatsapp-local-agent "$SECRETS_JSON" >/dev/null
echo "Secrets stored in Vault at secret/whatsapp-local-agent."

# Fingerprints into .env, secret values out of .env.
for key in OPENAI_API_KEY OWNER_WHATSAPP_NUMBER LANGFUSE_PUBLIC_KEY \
           LANGFUSE_SECRET_KEY EVOGO_API_KEY DATABASE_URL; do
  value="${!key}"
  if [ -n "$value" ]; then
    set_env .env "${key}_SHA256" "$(fingerprint "$value")"
  fi
done
for key in OPENAI_API_KEY OWNER_WHATSAPP_NUMBER LANGFUSE_PUBLIC_KEY LANGFUSE_SECRET_KEY; do
  set_env .env "$key" ""
done

VAULT_ROLE_ID="$(vault_api GET auth/approle/role/whatsapp-local-agent/role-id \
  | python3 -c "import json,sys;print(json.load(sys.stdin)['data']['role_id'])")"
VAULT_SECRET_ID="$(vault_api POST auth/approle/role/whatsapp-local-agent/secret-id '{}' \
  | python3 -c "import json,sys;print(json.load(sys.stdin)['data']['secret_id'])")"

render_runtime
render_traefik

# ---------- build and start ----------
if [ "${SKIP_BUILD:-0}" = "1" ]; then
  echo "Starting stack with prebuilt image ${APP_IMAGE:-whatsapp-local-agent:local}..."
  compose up -d
else
  echo "Building and starting the stack..."
  compose up -d --build
fi

echo "Waiting for the app health check..."
for _ in $(seq 1 60); do
  if compose exec -T app wget -qO- http://127.0.0.1:3333/health >/dev/null 2>&1; then
    break
  fi
  sleep 2
done
compose exec -T app wget -qO- http://127.0.0.1:3333/health >/dev/null

echo
echo "Stack up ($MODE, domain: $DOMAIN)"
for sub in app api n8n webhook evogo clickhouse secret; do
  printf '  %-10s %s\n' "$sub" "$(printf "$BASE_URL" "$sub")"
done
echo
echo "app is Langfuse, api is the assistant, secret is Vault."
echo "clickhouse and secret ask basic auth: user admin, password is"
echo "ADMIN_PASSWORD inside Vault. Vault root token and unseal key:"
echo ".vault/init.json (back it up offline, never commit it)."
if [ -z "$LANGFUSE_PUBLIC_KEY" ]; then
  echo
  echo "Next: open the app URL, create the Langfuse user and project,"
  echo "put its public and secret keys in .env, and rerun this script."
  echo "The keys move into Vault and are scrubbed from .env."
fi
if [ -z "$OPENAI_API_KEY" ]; then
  echo "No OPENAI_API_KEY in Vault yet: put it in .env and rerun,"
  echo "or switch EMBEDDING_PROVIDER and models to Ollama."
fi
