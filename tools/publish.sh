#!/bin/bash
# Hostinger cron (every 2 minutes): publish main to the temporary site.
# _sync is a clone of this repo inside the web root (hidden by .htaccess);
# its tracked files are written into public_html. Log: ~/publish-log.txt
SITE=$HOME/domains/capable-olive-cassowary-35.hostingersite.com/public_html
exec >> "$HOME/publish-log.txt" 2>&1
tail -n 200 "$HOME/publish-log.txt" > "$HOME/publish-log.tmp" 2>/dev/null && mv "$HOME/publish-log.tmp" "$HOME/publish-log.txt"
cd "$SITE/_sync" || exit 1
git fetch -q origin main || exit 1
new=$(git rev-parse FETCH_HEAD)
[ -f "$HOME/published.sha" ] && [ "$(cat "$HOME/published.sha")" = "$new" ] && exit 0
git reset -q --hard "$new"
git --work-tree="$SITE" checkout -f "$new" -- . && echo "$new" > "$HOME/published.sha"
echo "$(date -u +%FT%TZ) published $(git log -1 --format='%h %s')"
