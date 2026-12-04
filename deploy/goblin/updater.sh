#!/bin/sh
# Keeps My Trails live on goblin. Runs inside the "mytrails-updater" container
# (docker:cli image, with the host's Docker socket), so it needs no sudo and
# nothing in goblin's encrypted home folder: the code lives in the
# "mytrails-src" volume, the organiser data in "mytrails-data" and
# "mytrails-uploads", and the accounts database in "mytrails-db".
#
# Every 3 minutes: fetch $BRANCH; when it moved (or the app isn't running),
# build a new image and swap the app container. A failed build leaves the
# running version alone.
set -u

SRC=/src/mytrails
REPO=${REPO:-https://github.com/luminousdot/mytrails.git}
BRANCH=${BRANCH:-main}
BIND=${BIND:?set BIND to goblin\'s Tailscale address}
PORT=${PORT:-3107}

log() { echo "$(date -Iseconds) $*"; }

deploy() {
  log "building $(git -C "$SRC" log -1 --format='%h %s')"
  if ! docker build --quiet -t mytrails:latest "$SRC"; then
    log "build failed; keeping the running version"
    return 1
  fi
  docker rm -f mytrails-app >/dev/null 2>&1
  docker run -d --name mytrails-app --restart unless-stopped \
    -p "$BIND:$PORT:3107" \
    -v mytrails-data:/app/data/organizer \
    -v mytrails-uploads:/app/public/uploads \
    -v mytrails-db:/app/data/db \
    -e SUPERADMIN_EMAILS="${SUPERADMIN_EMAILS:-}" \
    mytrails:latest >/dev/null && log "live on http://$BIND:$PORT"
  docker image prune -f >/dev/null 2>&1
}

[ -d "$SRC/.git" ] || git clone --quiet --branch "$BRANCH" "$REPO" "$SRC"

while true; do
  git -C "$SRC" fetch --quiet origin "$BRANCH" 2>/dev/null || log "fetch failed"
  local_rev=$(git -C "$SRC" rev-parse HEAD)
  remote_rev=$(git -C "$SRC" rev-parse "origin/$BRANCH" 2>/dev/null || echo "$local_rev")
  running=$(docker ps -q -f name=^mytrails-app$)
  if [ "$local_rev" != "$remote_rev" ]; then
    git -C "$SRC" checkout --quiet -B "$BRANCH" "origin/$BRANCH" && deploy
  elif [ -z "$running" ]; then
    deploy
  fi
  sleep 180
done
