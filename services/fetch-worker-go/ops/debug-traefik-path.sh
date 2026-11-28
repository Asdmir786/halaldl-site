#!/bin/bash
set -euo pipefail
PROXY=coolify-proxy
echo '===proxy-nets==='
docker inspect "$PROXY" --format '{{json .NetworkSettings.Networks}}'
echo
echo '===iptables-3010==='
iptables -S | grep -E '3010|18658' || true
nft list ruleset 2>/dev/null | grep -E '3010|18658' || true
echo '===from-proxy-wake==='
docker exec "$PROXY" wget -q -O- -T 3 http://10.0.1.1:18658/wake || echo "wake_http=$?"
echo '===from-proxy-3010==='
docker exec "$PROXY" wget -q -O- -T 3 http://10.0.1.1:3010/api/fetch/status || echo "api_http=$?"
echo '===proxy-ip==='
docker inspect "$PROXY" --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{$v.IPAddress}} gw={{$v.Gateway}}{{println}}{{end}}'
echo '===dynamic-yml==='
ls -l /data/coolify/proxy/dynamic/halaldl-fetch-api.yml /data/coolify/proxy/dynamic/halaldl-wake.yml
echo '===traefik-api-yml-in-container==='
docker exec "$PROXY" cat /traefik/dynamic/halaldl-fetch-api.yml
echo '===traefik-logs==='
docker logs "$PROXY" --since 15m 2>&1 | grep -iE 'halaldl-fetch|acme|error|3010' | tail -40
