#!/usr/bin/env bash
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
[[ $(uname -m) == aarch64 ]] || { echo "ARM64 Linux szükséges."; exit 1; }
if [[ -z ${VAULT_IP:-} && -n ${SSH_CONNECTION:-} ]]; then
  read -r _ _ VAULT_IP _ <<< "$SSH_CONNECTION"
fi
export VAULT_IP=${VAULT_IP:?Set VAULT_IP to the private IPv4 address of the Pi}
export VAULT_PORT=${VAULT_PORT:-8443}
ip -4 -o addr show | awk '{split($4,a,"/");print a[1]}' | grep -Fxq "$VAULT_IP" ||
  { echo "A megadott IP-cím nem található ezen a gépen: $VAULT_IP"; exit 1; }
dc() { docker compose -p memory-vault-pi -f infra/compose.yaml -f infra/pi.yaml "$@"; }
dc config -q
docker info --format 'Docker adattár: {{.DockerRootDir}}'
url="https://$VAULT_IP:$VAULT_PORT"
cert="$HOME/memory-vault-root.crt"
case "${1:-install}" in
  install|update)
    dc build
    if [[ -n $(dc ps -q api) ]]; then
      # Stop all writers before copying the entire SQLite directory, including WAL.
      dest=$(mktemp -d "$HOME/memory-vault-snapshot.XXXXXXXX")
      dc stop api
      trap 'dc start api' EXIT
      dc cp api:/vault/data/. "$dest/"
      test -s "$dest/vault.sqlite"
      dc start api
      trap - EXIT
      echo "Helyi frissítés előtti másolat: $dest"
    elif [[ ${1:-install} == update ]]; then
      echo "Frissítés előtt indítsd el a korábbi verziót."; exit 1
    fi
    dc up -d --no-build
    for i in {1..60}; do
      if dc exec -T proxy cat /data/caddy/pki/authorities/local/root.crt > "$cert.tmp" 2>/dev/null &&
         curl --noproxy '*' -fsS --cacert "$cert.tmp" "$url/api/v1/health/live" >/dev/null 2>&1; then
        mv "$cert.tmp" "$cert"
        break
      fi
      sleep 2
    done
    curl --noproxy '*' -fsS --cacert "$cert" "$url/manifest.webmanifest" >/dev/null
    if ! curl --noproxy '*' -fs --cacert "$cert" "$url/api/v1/health/ready" >/dev/null; then
      dc exec api node scripts/owner.ts
    fi
    curl --noproxy '*' -fsS --cacert "$cert" "$url/api/v1/health/ready"
    printf '\n%s\n' "$url"
    sha256sum "$cert"
    ;;
  status) dc ps ;;
  start) dc start ;;
  stop) dc stop ;;
  reset) dc exec api node scripts/owner.ts --reset ;;
  *) echo "Használat: bash scripts/pi.sh [install|update|start|stop|status|reset]"; exit 2 ;;
esac
