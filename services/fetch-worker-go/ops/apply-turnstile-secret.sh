#!/bin/bash
set -euo pipefail
sed -i 's/\r$//' /opt/halaldl-fetch/ops-staging/install-turnstile-secret.py
chmod 600 /root/halaldl-turnstile.secret
python3 /opt/halaldl-fetch/ops-staging/install-turnstile-secret.py
chown root:halaldl-fetch-api /etc/halaldl-fetch-api.env
chmod 640 /etc/halaldl-fetch-api.env
python3 - <<'PY'
from pathlib import Path
vals = {}
for line in Path("/etc/halaldl-fetch-api.env").read_text().splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        vals[k] = v
print("api_secret_len", len(vals.get("TURNSTILE_SECRET_KEY", "")))
print("placeholder", vals.get("TURNSTILE_SECRET_KEY", "") in ("[SENSITIVE]", "Hidden"))
PY
systemctl restart halaldl-fetch-api.service
sleep 2
systemctl is-active halaldl-fetch-api.service
python3 - <<'PY'
from pathlib import Path
import json
import urllib.parse
import urllib.request
secret = ""
for line in Path("/etc/halaldl-fetch-api.env").read_text().splitlines():
    if line.startswith("TURNSTILE_SECRET_KEY="):
        secret = line.split("=", 1)[1]
body = urllib.parse.urlencode({"secret": secret, "response": "x"}).encode()
req = urllib.request.Request("https://challenges.cloudflare.com/turnstile/v0/siteverify", data=body)
with urllib.request.urlopen(req, timeout=10) as response:
    data = json.loads(response.read().decode())
codes = data.get("error-codes") or []
print("invalid_secret", "invalid-input-secret" in codes)
print("invalid_response", "invalid-input-response" in codes)
PY
rm -f /root/halaldl-turnstile.secret
curl -sS -m 8 -o /tmp/s -w "status:%{http_code}\n" http://127.0.0.1:3010/api/fetch/status
python3 - <<'PY'
import json
data = json.load(open("/tmp/s"))
print({k: data.get(k) for k in ["available", "workerConnected", "reason"]})
PY
