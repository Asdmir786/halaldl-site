#!/usr/bin/env python3
"""Build /etc/halaldl-fetch-api.env from local secret files. Never prints values."""
from __future__ import annotations

import os
import re
import stat
import sys
import urllib.parse
from pathlib import Path

KEY = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


def load_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        raise SystemExit(f"missing {path}")
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        if line.startswith("export "):
            line = line[7:]
        name, value = line.split("=", 1)
        name = name.strip()
        if not KEY.match(name):
            continue
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in {'"', "'"}:
            value = value[1:-1]
        values[name] = value
    return values


def require(values: dict[str, str], name: str) -> str:
    value = values.get(name, "").strip()
    if not value or value in {"[SENSITIVE]", "Hidden"}:
        raise SystemExit(f"missing {name}")
    return value


def main() -> None:
    postgres = load_env(Path("/etc/halaldl-fetch-postgres.env"))
    worker = load_env(Path("/etc/halaldl-fetch.env"))
    vercel = load_env(Path("/root/halaldl-fetch-vercel.env"))
    user = require(postgres, "POSTGRES_USER")
    db = require(postgres, "POSTGRES_DB")
    password = require(postgres, "POSTGRES_PASSWORD")
    database_url = "postgresql://{user}:{password}@127.0.0.1:5436/{db}".format(
        user=urllib.parse.quote(user, safe=""),
        password=urllib.parse.quote(password, safe=""),
        db=urllib.parse.quote(db, safe=""),
    )
    out = {
        "NODE_ENV": "production",
        "SITE_URL": "https://halaldl.vercel.app",
        "NEXT_PUBLIC_SITE_URL": "https://halaldl.vercel.app",
        "DATABASE_URL": database_url,
        "WORKER_TOKEN": require(worker, "WORKER_TOKEN"),
        "FETCH_WAKE_TOKEN": require(worker, "FETCH_WAKE_TOKEN"),
        "FETCH_LOCAL_WAKE_URL": "http://127.0.0.1:18657/wake",
        "FETCH_TRUSTED_IP_HEADER": "x-forwarded-for",
        "R2_ACCOUNT_ID": require(worker, "R2_ACCOUNT_ID"),
        "R2_ACCESS_KEY_ID": require(worker, "R2_ACCESS_KEY_ID"),
        "R2_SECRET_ACCESS_KEY": require(worker, "R2_SECRET_ACCESS_KEY"),
        "R2_BUCKET": require(worker, "R2_BUCKET"),
        "AUTH_SECRET": require(vercel, "AUTH_SECRET"),
        "AUTH_GOOGLE_ID": require(vercel, "AUTH_GOOGLE_ID"),
        "AUTH_GOOGLE_SECRET": require(vercel, "AUTH_GOOGLE_SECRET"),
        "TURNSTILE_SECRET_KEY": require(vercel, "TURNSTILE_SECRET_KEY"),
    }
    optional = [
        "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
        "NEXT_PUBLIC_GA_MEASUREMENT_ID",
        "FETCH_MAX_RUNNING",
        "FETCH_MAX_DOWNLOADS",
        "FETCH_BLOCKED_ADDRESSES",
    ]
    for name in optional:
        value = (vercel.get(name) or worker.get(name) or "").strip()
        if value:
            out[name] = value
    dest = Path("/etc/halaldl-fetch-api.env")
    body = "".join(f"{k}={v}\n" for k, v in out.items())
    flags = os.O_WRONLY | os.O_CREAT | os.O_TRUNC
    fd = os.open(dest, flags, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(body)
    os.chmod(dest, stat.S_IRUSR | stat.S_IWUSR)
    print("api_env_written keys=%s" % len(out))


if __name__ == "__main__":
    sys.exit(main())
