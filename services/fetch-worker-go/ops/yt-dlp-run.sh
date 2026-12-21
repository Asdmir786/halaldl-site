#!/usr/bin/env bash
# Reviewed yt-dlp launcher: Python package + POT plugin path for YouTube.
set -euo pipefail
cd /var/lib/halaldl-fetch/work 2>/dev/null || cd /tmp
export HOME="${HOME:-/home/halaldl-fetch}"
export PYTHONPATH="/opt/halaldl-fetch/yt-dlp-py:/opt/halaldl-fetch/yt-dlp-plugins${PYTHONPATH:+:$PYTHONPATH}"
exec /usr/bin/python3 -m yt_dlp "$@"
