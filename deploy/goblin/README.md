# My Trails on goblin

Live at **http://goblin:3107/** (Tailscale only, like everything on goblin). It deploys itself: the `mytrails-updater` container checks GitHub every 3 minutes and rebuilds when the branch moves.

## How it runs

- `mytrails-updater` (image `docker:cli`, restarts with Docker): clones the repo into the `mytrails-src` volume and runs `deploy/goblin/updater.sh`. No sudo, nothing in goblin's encrypted home folder.
- `mytrails-app` (image `mytrails:latest`, built from the root `Dockerfile`): `next start` on port 3107, bound to goblin's Tailscale address.
- Organiser submissions and uploads persist in the `mytrails-data` and `mytrails-uploads` volumes.
- Accounts live in a SQLite file in the `mytrails-db` volume, with the session secret the app makes on first start. `/review` and the other superadmin tools need sign-in; add `-e SUPERADMIN_EMAILS=you@example.com` to the updater's start command to choose who that is. Email sign-in on goblin waits for a mail sender (Resend or SMTP), so until then nobody can sign in there.

## Branch

`BRANCH` is the branch it follows. Until the stacked PRs are merged it is `feat/serbian`; switch to `main` after merging (re-run the start command below with `BRANCH=main`).

## Start or change it (from the Mac)

```bash
ssh goblin 'docker rm -f mytrails-updater; docker run -d --name mytrails-updater --restart unless-stopped \
  -v /var/run/docker.sock:/var/run/docker.sock -v mytrails-src:/src \
  -e BRANCH=feat/serbian -e BIND=$(tailscale ip -4) \
  docker:cli sh -c "apk add --no-cache git >/dev/null && git config --global --add safe.directory \"*\" && \
    ( [ -d /src/mytrails/.git ] || git clone -q --branch \$BRANCH https://github.com/luminousdot/mytrails.git /src/mytrails ) && \
    exec sh /src/mytrails/deploy/goblin/updater.sh"'
```

When the branch changes, also reset the checkout: `ssh goblin 'docker run --rm -v mytrails-src:/src alpine rm -rf /src/mytrails'` before starting.

## Check on it

```bash
ssh goblin 'docker logs --tail 20 mytrails-updater; docker ps --filter name=mytrails'
```

Stop it: `ssh goblin 'docker rm -f mytrails-updater mytrails-app'`.
