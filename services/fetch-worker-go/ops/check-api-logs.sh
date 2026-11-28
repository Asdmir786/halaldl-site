#!/bin/bash
journalctl -u halaldl-fetch-api --since "5 min ago" --no-pager | tail -40
echo '===jobs==='
docker exec halaldl-fetch-postgres psql -U halaldl_fetch -d halaldl_fetch -c "SELECT count(*) AS jobs FROM halaldl_fetch.jobs; SELECT count(*) AS sessions FROM halaldl_fetch.sessions;"
