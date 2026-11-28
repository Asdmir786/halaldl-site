#!/usr/bin/env python3
"""Replace TURNSTILE_SECRET_KEY in the API env. Never prints values."""
from __future__ import annotations

import os
import stat
from pathlib import Path

API_ENV = Path("/etc/halaldl-fetch-api.env")
SECRET_FILE = Path("/root/halaldl-turnstile.secret")


def load(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        if value[:1] == value[-1:] and value[:1] in {'"', "'"}:
            value = value[1:-1]
        values[name] = value
    return values


def main() -> None:
    secret = load(SECRET_FILE).get("TURNSTILE_SECRET_KEY", "").strip()
    if len(secret) < 20 or secret in {"[SENSITIVE]", "Hidden"}:
        raise SystemExit("secret_unusable")
    current = load(API_ENV)
    current["TURNSTILE_SECRET_KEY"] = secret
    body = "".join(f"{k}={v}\n" for k, v in current.items())
    fd = os.open(API_ENV, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o640)
    with os.fdopen(fd, "w", encoding="utf-8") as handle:
        handle.write(body)
    os.chmod(API_ENV, stat.S_IRUSR | stat.S_IWUSR | stat.S_IRGRP)
    try:
        import pwd
        import grp

        os.chown(API_ENV, pwd.getpwnam("root").pw_uid, grp.getgrnam("halaldl-fetch-api").gr_gid)
    except KeyError:
        pass
    print("turnstile_secret_installed len=%s" % len(secret))


if __name__ == "__main__":
    main()
