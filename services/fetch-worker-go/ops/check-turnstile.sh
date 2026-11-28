#!/bin/bash
python3 - <<'PY'
from pathlib import Path
vals={}
for line in Path('/etc/halaldl-fetch-api.env').read_text().splitlines():
    if '=' in line and not line.startswith('#'):
        k,v=line.split('=',1); vals[k]=v
print('turnstile_secret_len', len(vals.get('TURNSTILE_SECRET_KEY','')))
print('turnstile_site_len', len(vals.get('NEXT_PUBLIC_TURNSTILE_SITE_KEY','')))
PY
curl -sS -m 10 -o /tmp/ts-body -w 'siteverify:%{http_code} time:%{time_total}\n' -X POST https://challenges.cloudflare.com/turnstile/v0/siteverify -d 'secret=x&response=x' || echo siteverify_failed
head -c 120 /tmp/ts-body; echo
journalctl -u halaldl-fetch-api --since "10 min ago" --no-pager | tail -30
