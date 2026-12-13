# HackStage deploy (Hetzner)

| URL | Service |
|---|---|
| https://hackstage.ayalialexandru.com/deck | Presentation (RO; `?lang=en` or the L key for EN) |
| https://hackstage.ayalialexandru.com/ | Crew Engine (join, /stage, /admin) |
| https://bp.hackstage.ayalialexandru.com | Beach, Please! app |
| https://nibiru.hackstage.ayalialexandru.com | Nibiru app |

The same three hosts also answer under `*.hackstage.2-29-170-158.nip.io`. Use these test addresses until the DNS records exist.

On the server, everything lives in `/opt/hackstage`:

- `docker-compose.yml`
- `crew_engine/`, `beach_please_clone/`, `nibiru_clone/`
- `.env` (holds OPENAI_API_KEY and ADMIN_PIN; mode 600; never in an archive)

The Caddy blocks are in `Caddyfile.hackstage`; they were appended to `/opt/caddy/Caddyfile`. The backup taken before that change is `/opt/caddy/Caddyfile.bak-before-hackstage`.

## Redeploy after a change

Run these from `Hackstage/`:

```sh
COPYFILE_DISABLE=1 tar --no-mac-metadata --no-xattrs -czf /tmp/hackstage.tgz \
  --exclude node_modules --exclude dist --exclude data --exclude '*.sqlite' --exclude '*.sqlite-*' \
  --exclude .env --exclude .DS_Store --exclude crew_engine/pitch \
  crew_engine beach_please_clone nibiru_clone -C deploy/hackstage docker-compose.yml
ssh root@2.29.170.158 'cd /opt/hackstage && tar -xzf - && chown -R root:root . && docker compose up -d --build' < /tmp/hackstage.tgz
```

## Useful commands

- Admin PIN: `ssh root@2.29.170.158 'grep ADMIN_PIN /opt/hackstage/.env'`
- Logs: `ssh root@2.29.170.158 'cd /opt/hackstage && docker compose logs --tail 50 crew'`
- Empty the room before the pitch: `docker compose down && docker volume rm hackstage_crew-data hackstage_bp-data hackstage_nb-data && docker compose up -d`. This deletes every account and every vote.
- New OpenAI key or PIN: edit `/opt/hackstage/.env`, then run `docker compose up -d --no-deps --force-recreate crew` (a plain `up -d` keeps the old container).
