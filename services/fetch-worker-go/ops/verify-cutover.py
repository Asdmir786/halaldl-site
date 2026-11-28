#!/usr/bin/env python3
"""Cutover checks. Prints statuses only, never secrets."""
from __future__ import annotations

import json
import ssl
import subprocess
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


def request(url: str, method: str = "GET", headers: dict[str, str] | None = None, body: bytes | None = None, timeout: int = 20):
    req = urllib.request.Request(url, data=body, method=method, headers=headers or {})
    ctx = ssl.create_default_context()
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as response:
            raw = response.read().decode("utf-8", "replace")
            return response.status, raw
    except urllib.error.HTTPError as error:
        return error.code, error.read().decode("utf-8", "replace")


def main() -> None:
    api = load_env("/etc/halaldl-fetch-api.env")
    worker = load_env("/etc/halaldl-fetch.env")
    token = worker["WORKER_TOKEN"]
    wake = worker["FETCH_WAKE_TOKEN"]

    status, body = request("http://127.0.0.1:3010/api/worker", headers={"Authorization": f"Bearer {token}"})
    print("local_worker", status, body.strip())
    if status != 200 or "3" not in body:
        raise SystemExit("local worker protocol failed")

    status, body = request("http://127.0.0.1:3010/api/fetch/status")
    local = json.loads(body)
    print("local_status", {k: local.get(k) for k in ["available", "workerConnected", "reason"]})
    if local.get("reason") != "ok" or not local.get("workerConnected"):
        raise SystemExit("local status not ok")

    status, body = request("https://halaldl.vercel.app/api/fetch/status")
    public = json.loads(body)
    print("public_status", {k: public.get(k) for k in ["available", "workerConnected", "reason"]})
    if public.get("reason") != "ok" or not public.get("workerConnected"):
        raise SystemExit("public status not ok")

    probe_body = json.dumps({"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "rights": True, "token": ""}).encode()
    status, body = request(
        "https://halaldl.vercel.app/api/fetch/probe",
        method="POST",
        headers={"content-type": "application/json"},
        body=probe_body,
    )
    print("public_probe", status, body[:180].replace("\n", " "))
    if status != 400 or "turnstile" not in body:
        raise SystemExit("probe path did not reach fetch API")

    status, body = request(
        "https://halaldl.vercel.app/api/fetch/confirm",
        method="POST",
        headers={"content-type": "application/json"},
        body=json.dumps({"jobId": "00000000-0000-0000-0000-000000000000", "formatId": "x", "token": ""}).encode(),
    )
    print("public_confirm", status, body[:180].replace("\n", " "))
    if status not in {400, 401}:
        raise SystemExit("confirm path unexpected")

    wake_req = urllib.request.Request(
        "http://127.0.0.1:18657/wake",
        method="POST",
        headers={"Authorization": f"Bearer {wake}"},
    )
    try:
        with urllib.request.urlopen(wake_req, timeout=3) as response:
            wake_status = response.status
    except urllib.error.HTTPError as error:
        wake_status = error.code
    print("local_wake", wake_status)
    if wake_status not in {204, 200}:
        raise SystemExit("local wake failed")

    reported = subprocess.check_output(
        [
            "docker",
            "exec",
            "halaldl-fetch-postgres",
            "psql",
            "-U",
            "halaldl_fetch",
            "-d",
            "halaldl_fetch",
            "-Atc",
            "SELECT EXTRACT(EPOCH FROM (now() - reported_at))::int FROM halaldl_fetch.worker_status WHERE id = 1",
        ],
        text=True,
    ).strip()
    print("heartbeat_age_s", reported)
    if int(reported) > 30:
        raise SystemExit("heartbeat is stale")

    print("cutover_ok")


if __name__ == "__main__":
    main()
