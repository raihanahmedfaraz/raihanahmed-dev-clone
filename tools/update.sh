#!/bin/bash
# Cron job on Hostinger: publish whatever is on main (e.g. Decap CMS edits)
# to the temporary site. Runs every few minutes.
cd /home/u737823270/domains/capable-olive-cassowary-35.hostingersite.com/public_html || exit 1
rm -rf _sync-log.txt _d.txt _sync
git fetch -q --depth 1 origin main && git reset -q --hard FETCH_HEAD
