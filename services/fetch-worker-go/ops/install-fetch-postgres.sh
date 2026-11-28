#!/bin/bash
set -euo pipefail

umask 077
install -d -m 700 /var/lib/halaldl-fetch/postgres
install -d -m 700 /var/backups/halaldl-fetch
install -d -m 755 /opt/halaldl-fetch

if [ ! -s /etc/halaldl-fetch-postgres.env ]; then
  password=$(openssl rand -base64 36 | tr -d '\n/+=')
  printf 'POSTGRES_USER=halaldl_fetch\nPOSTGRES_DB=halaldl_fetch\nPOSTGRES_PASSWORD=%s\n' "$password" > /etc/halaldl-fetch-postgres.env
  chmod 600 /etc/halaldl-fetch-postgres.env
  unset password
fi

install -m 755 /opt/halaldl-fetch/ops-staging/halaldl-fetch-postgres /opt/halaldl-fetch/halaldl-fetch-postgres
install -m 755 /opt/halaldl-fetch/ops-staging/halaldl-fetch-dump /opt/halaldl-fetch/halaldl-fetch-dump
install -m 644 /opt/halaldl-fetch/ops-staging/halaldl-fetch-postgres.service /etc/systemd/system/halaldl-fetch-postgres.service
install -m 644 /opt/halaldl-fetch/ops-staging/halaldl-fetch-dump.service /etc/systemd/system/halaldl-fetch-dump.service
install -m 644 /opt/halaldl-fetch/ops-staging/halaldl-fetch-dump.timer /etc/systemd/system/halaldl-fetch-dump.timer

systemctl daemon-reload
systemctl enable --now halaldl-fetch-postgres.service
systemctl enable --now halaldl-fetch-dump.timer

for _ in $(seq 1 30); do
  if /usr/bin/docker exec halaldl-fetch-postgres pg_isready -U halaldl_fetch -d halaldl_fetch >/dev/null 2>&1; then
    echo postgres_ready
    exit 0
  fi
  sleep 2
done
echo postgres_not_ready >&2
exit 1
