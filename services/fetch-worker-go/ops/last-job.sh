#!/bin/bash
docker exec halaldl-fetch-postgres psql -U halaldl_fetch -d halaldl_fetch -c "SELECT id, status, platform, error_code, kind FROM halaldl_fetch.jobs ORDER BY created_at DESC LIMIT 5;"
journalctl -u halaldl-fetch --since "3 min ago" --no-pager | tail -30
