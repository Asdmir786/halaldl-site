#!/usr/bin/env python3
from pathlib import Path

env = Path("/etc/halaldl-fetch.env")
values = {}
for line in env.read_text(encoding="utf-8").splitlines():
    if "=" in line and not line.startswith("#"):
        name, value = line.split("=", 1)
        values[name] = value
url = values.get("FETCH_API_URL", "")
print("fetch_api_url", url)
print("bypass_present", "VERCEL_AUTOMATION_BYPASS_SECRET" in values)
print("wake_bind", values.get("FETCH_WAKE_BIND", ""))
print("intake_paused", values.get("FETCH_INTAKE_PAUSED", ""))
if url != "http://127.0.0.1:3010":
    raise SystemExit("unexpected FETCH_API_URL")
if "VERCEL_AUTOMATION_BYPASS_SECRET" in values:
    raise SystemExit("bypass still present")
