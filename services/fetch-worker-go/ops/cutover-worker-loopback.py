#!/usr/bin/env python3
"""Point the worker at the loopback fetch API. Never prints secrets."""
from __future__ import annotations

import os
from pathlib import Path

ENV = Path("/etc/halaldl-fetch.env")
BACKUP = Path("/var/backups/halaldl-fetch/halaldl-fetch.env.pre-loopback")


def main() -> None:
    if not BACKUP.exists():
        BACKUP.write_bytes(ENV.read_bytes())
        os.chmod(BACKUP, 0o600)
    lines: list[str] = []
    seen_url = False
    for raw in ENV.read_text(encoding="utf-8").splitlines(True):
        if raw.startswith("FETCH_API_URL="):
            lines.append("FETCH_API_URL=http://127.0.0.1:3010\n")
            seen_url = True
            continue
        if raw.startswith("VERCEL_AUTOMATION_BYPASS_SECRET="):
            continue
        lines.append(raw)
    if not seen_url:
        lines.append("FETCH_API_URL=http://127.0.0.1:3010\n")
    ENV.write_text("".join(lines), encoding="utf-8")
    os.chmod(ENV, 0o600)
    print("worker_env_loopback")


if __name__ == "__main__":
    main()
