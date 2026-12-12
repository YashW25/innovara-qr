#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")"
for tool in docker openssl; do command -v "$tool" >/dev/null || { echo "Missing $tool"; exit 1; }; done
docker compose version
docker info >/dev/null
for f in package.json package-lock.json schema.sql 'app/r/[slug]/route.ts'; do
  test -f "$f" || { echo "Missing $f. Run from the original innovara-qr checkout."; exit 1; }
done
root="$HOME/innovara-qr-host"
mkdir -p "$root"
chmod 700 "$root"
if [[ ! -f "$root/.env" ]]; then
  printf 'POSTGRES_PASSWORD=%s\nADMIN_KEY=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > "$root/.env"
fi
chmod 600 "$root/.env"
for key in POSTGRES_PASSWORD ADMIN_KEY; do
  grep -Eq "^$key=[a-f0-9]{64}$" "$root/.env" || { echo "Check existing $key in $root/.env"; exit 1; }
done
stage=$(mktemp -d "$root/build.XXXXXX")
trap 'rm -rf -- "$stage"' EXIT
cp -R app lib tests public package.json package-lock.json tsconfig.json "$stage/"
cp schema.sql "$root/schema.sql"
cat > "$stage/Dockerfile" <<'DOCKER'
FROM node:24-bookworm-slim
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN node patch.cjs && npm test && npm run build && chown -R node:node .next && chmod -R a+rX app public lib .next package.json
ENV NODE_ENV=production
USER node
CMD ["node","node_modules/next/dist/bin/next","start","-H","0.0.0.0","-p","3000"]
DOCKER
cat > "$stage/patch.cjs" <<'NODE'
const fs = require("node:fs")
const file = "app/r/[slug]/route.ts"
const original = fs.readFileSync(file,"utf8")
const updated = original.replace(/import\s*\{\s*ipAddress\s*\}\s*from\s*["']@vercel\/functions["'];?/,"")
.replace(/const ip\s*=\s*process\.env\.VERCEL\s*===\s*["']1["']\s*\?\s*ipAddress\(req\)\s*:\s*undefined;?/, 'const ip = req.headers.get("cf-connecting-ip") || undefined;')
if (!updated.includes('req.headers.get("cf-connecting-ip")') || updated.includes("ipAddress(req)")) throw Error("Review updated IP handling before deployment")
fs.writeFileSync(file,updated)
NODE
cat > "$root/compose.yaml" <<'YAML'
name: innovara-qr
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: innovara_qr
      POSTGRES_USER: qr_owner
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?missing}
    volumes:
      - qrdata:/var/lib/postgresql/data
    networks: [storage]
    healthcheck:
      test: ["CMD-SHELL","pg_isready -U qr_owner -d innovara_qr"]
      interval: 3s
      timeout: 5s
      retries: 30
  app:
    image: innovara-qr-local:latest
    restart: unless-stopped
    environment:
      DATABASE_URL: postgres://qr_owner:${POSTGRES_PASSWORD}@db:5432/innovara_qr
      APP_ORIGIN: https://qr.innovaradynamics.in
      ADMIN_KEY: ${ADMIN_KEY:?missing}
    networks: [storage, edge]
    depends_on:
      db:
        condition: service_healthy
    healthcheck:
      test: ["CMD","node","-e","fetch('http://127.0.0.1:3000/api/links').then(r=>process.exit(r.status===401?0:1))"]
      interval: 5s
      timeout: 5s
      retries: 18
  cleanup:
    image: postgres:16-alpine
    restart: unless-stopped
    networks: [storage]
    environment:
      PGPASSWORD: ${POSTGRES_PASSWORD}
    depends_on:
      db:
        condition: service_healthy
    entrypoint: ["/bin/sh","-ec"]
    command:
      - |
        while true; do
          psql -h db -U qr_owner -d innovara_qr -v ON_ERROR_STOP=1 -c "UPDATE qr_scans SET ip=NULL WHERE ip IS NOT NULL AND scanned < now() - interval '30 days'"
          sleep 3600
        done
  tunnel:
    image: cloudflare/cloudflared:latest
    command: tunnel --no-autoupdate run
    restart: unless-stopped
    environment:
      TUNNEL_TOKEN: ${TUNNEL_TOKEN:-}
    networks: [edge]
    depends_on:
      app:
        condition: service_healthy
networks:
  edge: {}
  storage:
    internal: true
volumes:
  qrdata:
YAML
docker build -t innovara-qr-local:latest "$stage"
cd "$root"
docker compose up -d --wait db
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U qr_owner -d innovara_qr < schema.sql
docker compose up -d --wait app cleanup
docker compose exec -T db psql -U qr_owner -d innovara_qr -c 'SELECT count(*) AS qr_links FROM qr_links' -c 'SELECT count(*) AS visits FROM qr_scans'
if ! grep -q '^TUNNEL_TOKEN=.' .env; then
  echo "Cloudflare dashboard > Networking > Tunnels > Create a tunnel > innovara-qr > Docker."
  read -rsp 'Paste ONLY the token after --token, then press Enter: ' token
  echo
  [[ "$token" =~ ^[A-Za-z0-9_+/=-]{40,}$ ]] || { echo 'Invalid token format. Rerun this installer.'; exit 1; }
  printf 'TUNNEL_TOKEN=%s\n' "$token" >> .env
  unset token
fi
docker compose up -d tunnel
docker compose ps
echo 'Add the Cloudflare published application route qr.innovaradynamics.in -> http://app:3000'
echo 'Private configuration is stored in ~/innovara-qr-host/.env. Keep it out of Git.'
