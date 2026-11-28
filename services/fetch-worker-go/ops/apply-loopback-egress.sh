#!/bin/bash
set -euo pipefail
install -m 644 /opt/halaldl-fetch/ops-staging/apply-egress.py /opt/halaldl-fetch/ops/apply-egress.py
python3 /opt/halaldl-fetch/ops/apply-egress.py --apply
nft list chain inet halaldl_fetch_egress output | grep -E '18656|3010'
systemctl reset-failed halaldl-fetch.service
systemctl restart halaldl-fetch.service
sleep 2
systemctl is-active halaldl-fetch.service
journalctl -u halaldl-fetch -n 15 --no-pager
