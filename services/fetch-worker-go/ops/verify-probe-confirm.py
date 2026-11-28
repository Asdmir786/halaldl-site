#!/usr/bin/env python3
"""Exercise probe/confirm against the loopback API using a signed gate cookie."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request
from pathlib import Path


def load_env(path: str) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        values[name] = value
    return values


def sign(secret: str, value: str) -> str:
    digest = hmac.new(secret.encode(), value.encode(), hashlib.sha256).digest()
    mac = base64.urlsafe_b64encode(digest).decode().rstrip("=")
    return f"{value}.{mac}"


def request(url: str, method: str, headers: dict[str, str], body: bytes | None = None, timeout: int = 30):
    req = urllib.request.Request(url, data=body, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return response.status, dict(response.headers), response.read().decode()
    except urllib.error.HTTPError as error:
        return error.code, dict(error.headers), error.read().decode()


def main() -> None:
    env = load_env("/etc/halaldl-fetch-api.env")
    secret = env["AUTH_SECRET"]
    gate = sign(secret, str(int(time.time() * 1000) + 60 * 60 * 1000))
    headers = {
        "content-type": "application/json",
        "cookie": f"hdl_fetch_gate={gate}",
        "x-forwarded-for": "203.0.113.50",
    }
    source = "https://vimeo.com/148751763"
    payload = json.dumps({"url": source, "rights": True}).encode()
    print("source", source)
    status, response_headers, body = request("http://127.0.0.1:3010/api/fetch/probe", "POST", headers, payload)
    print("probe", status, body[:240].replace("\n", " "))
    if status != 200:
        raise SystemExit("probe_failed")
    job = json.loads(body)
    job_id = job.get("id")
    cookie = response_headers.get("Set-Cookie") or response_headers.get("set-cookie") or ""
    session = ""
    for part in cookie.split(","):
        if "hdl_fetch_session=" in part:
            session = part.split("hdl_fetch_session=", 1)[1].split(";", 1)[0]
            break
    headers["cookie"] = f"hdl_fetch_gate={gate}" + (f"; hdl_fetch_session={session}" if session else "")

    deadline = time.time() + 90
    current = job
    while time.time() < deadline:
        if current.get("status") == "waiting_choice" and current.get("formats"):
            break
        if current.get("status") in {"failed", "expired"}:
            print("probe_terminal", current.get("status"), current.get("error"))
            raise SystemExit("probe_terminal")
        time.sleep(3)
        status, _, body = request(f"http://127.0.0.1:3010/api/fetch/jobs/{job_id}", "GET", headers)
        if status != 200:
            print("job_poll", status, body[:180].replace("\n", " "))
            raise SystemExit("job_poll_failed")
        current = json.loads(body)
        print("job_status", current.get("status"), "formats", len(current.get("formats") or []))

    formats = current.get("formats") or []
    if not formats:
        raise SystemExit("no_formats")
    format_id = formats[0]["formatId"]
    confirm = json.dumps({"jobId": job_id, "formatId": format_id}).encode()
    status, _, body = request("http://127.0.0.1:3010/api/fetch/confirm", "POST", headers, confirm)
    print("confirm", status, body[:240].replace("\n", " "))
    if status != 200:
        raise SystemExit("confirm_failed")
    print("probe_confirm_ok")


if __name__ == "__main__":
    main()
