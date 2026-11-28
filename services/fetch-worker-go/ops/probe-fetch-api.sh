#!/bin/bash
set -euo pipefail
echo '===relay-status==='
systemctl is-active halaldl-fetch-api.service
systemctl is-active halaldl-fetch-api-relay.socket
systemctl is-active halaldl-fetch-api-relay.service || true
echo '===listen==='
ss -lnt | grep 3010 || true
echo '===loopback==='
curl -sS -m 5 -o /tmp/s1 -w 'loopback:%{http_code} time:%{time_total}\n' http://127.0.0.1:3010/api/fetch/status
echo '===relay==='
curl -sS -m 5 -o /tmp/s2 -w 'relay:%{http_code} time:%{time_total}\n' http://10.0.1.1:3010/api/fetch/status || echo relay_failed
echo '===proxy==='
PROXY=$(docker ps --format '{{.Names}}' | grep -E 'coolify-proxy|traefik' | head -1)
echo "proxy=$PROXY"
docker exec "$PROXY" wget -q -O- -T 5 http://10.0.1.1:3010/api/fetch/status | head -c 200 || true
echo
echo '===dynamic==='
docker exec "$PROXY" ls -l /traefik 2>/dev/null || true
docker inspect "$PROXY" --format '{{range .Mounts}}{{.Source}} -> {{.Destination}}{{println}}{{end}}'
echo '===https-status==='
curl -sk -m 15 -o /tmp/s3 -w 'https:%{http_code} time:%{time_total} err:%{errormsg}\n' https://halaldl-fetch.13.140.157.250.sslip.io/api/fetch/status || true
head -c 200 /tmp/s3; echo
echo '===https-fetch-html==='
curl -sk -m 10 -o /dev/null -w 'html:%{http_code}\n' https://halaldl-fetch.13.140.157.250.sslip.io/fetch || true
