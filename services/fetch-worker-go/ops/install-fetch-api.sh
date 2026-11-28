#!/bin/bash
set -euo pipefail

umask 077
id -u halaldl-fetch-api >/dev/null 2>&1 || useradd --system --home /opt/halaldl-fetch-api --shell /usr/sbin/nologin --user-group halaldl-fetch-api
install -d -m 755 /opt/halaldl-fetch-api
install -m 644 /opt/halaldl-fetch/ops-staging/halaldl-fetch-api.service /etc/systemd/system/halaldl-fetch-api.service
install -m 644 /opt/halaldl-fetch/ops-staging/halaldl-fetch-api-relay.socket /etc/systemd/system/halaldl-fetch-api-relay.socket
install -m 644 /opt/halaldl-fetch/ops-staging/halaldl-fetch-api-relay.service /etc/systemd/system/halaldl-fetch-api-relay.service
install -m 644 /opt/halaldl-fetch/ops-staging/halaldl-fetch-api.yml /data/coolify/proxy/dynamic/halaldl-fetch-api.yml
chown root:root /data/coolify/proxy/dynamic/halaldl-fetch-api.yml
chmod 644 /data/coolify/proxy/dynamic/halaldl-fetch-api.yml

python3 /opt/halaldl-fetch/ops-staging/compose-fetch-api-env.py
chown root:halaldl-fetch-api /etc/halaldl-fetch-api.env
chmod 640 /etc/halaldl-fetch-api.env

if command -v ufw >/dev/null; then
  ufw allow from 10.0.1.0/24 to 10.0.1.1 port 3010 proto tcp comment 'halaldl-fetch-api traefik' >/dev/null
fi

systemctl daemon-reload
systemctl enable --now halaldl-fetch-api-relay.socket
systemctl enable halaldl-fetch-api.service
echo api_units_installed
