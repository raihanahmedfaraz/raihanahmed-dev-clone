#!/bin/bash
# One-off runner for a Hostinger cron job. Copies raihanahmed.dev into the repo
# (via tools/sync.sh), then checks the repo out as the TEMPORARY site's web root.
# It never writes to the raihanahmed.dev website folder.
export HOME=/home/u737823270
SITE=$HOME/domains/capable-olive-cassowary-35.hostingersite.com/public_html
LOG=$SITE/_sync-log.txt
[ -e $HOME/site-sync5.done ] && exit 0
touch $HOME/site-sync5.done
exec > "$LOG" 2>&1
set -x
date -u; id; command -v wget python3 git ssh; python3 -V
ls -la $HOME/.ssh; ssh-keygen -lf $HOME/.ssh/id_rsa.pub; ssh-keygen -y -f $HOME/.ssh/id_rsa | ssh-keygen -lf -
KEYS=""
for k in $HOME/.ssh/*; do
  case "$k" in *.pub|*known_hosts*|*config*|*authorized_keys*) continue;; esac
  head -c 40 "$k" 2>/dev/null | grep -q "PRIVATE KEY" && KEYS="$KEYS -i $k"
done
echo "keys:$KEYS"
export GIT_SSH_COMMAND="ssh -o StrictHostKeyChecking=accept-new -o IdentitiesOnly=yes$KEYS"
ssh -o StrictHostKeyChecking=accept-new -o IdentitiesOnly=yes $KEYS -T git@github.com
rm -rf $HOME/site-sync-work
git clone --depth 1 git@github.com:raihanahmedfaraz/raihanahmed-dev-clone.git $HOME/site-sync-work || exit 1
bash $HOME/site-sync-work/tools/sync.sh || exit 1
cd "$SITE" || exit 1
rm -f default.php _d.txt _e.txt
rm -rf _sync
[ -d .git ] || { git init -q && git remote add origin https://github.com/raihanahmedfaraz/raihanahmed-dev-clone.git; }
git fetch -q --depth 1 origin main && git checkout -q -B main FETCH_HEAD && git reset -q --hard FETCH_HEAD
git log -1 --oneline
rm -rf $HOME/site-sync-work
date -u; echo DONE
