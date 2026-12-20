<p align="center">
  <img src="docs/design/brand/wordmark-plate.svg" alt="MosaicOne" height="84">
</p>

<div align="center">

**A personal AI hub you host yourself.**

It keeps your notes, tasks, reminders and calendar, and an AI assistant helps you with all of it.
You talk to it in the browser or in Telegram.

[![CI](https://github.com/Seeroy/MosaicOne/actions/workflows/ci.yml/badge.svg)](https://github.com/Seeroy/MosaicOne/actions/workflows/ci.yml)
[![Images](https://github.com/Seeroy/MosaicOne/actions/workflows/images.yml/badge.svg)](https://github.com/Seeroy/MosaicOne/actions/workflows/images.yml)
[![Release](https://img.shields.io/github/v/release/Seeroy/MosaicOne?logo=github)](https://github.com/Seeroy/MosaicOne/releases)
[![GHCR](https://img.shields.io/badge/ghcr.io-seeroy%2Fmosaicone-blue?logo=docker)](https://github.com/Seeroy?tab=packages&repo_name=MosaicOne)

**English** · [Русский](README.ru.md)

[Features](#features) · [Quick start](#quick-start) · [First login](#first-login) · [Configuration](#configuration) · [Updating](#updating) · [Backup and reset](#backup-and-reset) · [Development](#development) · [Docs](#documentation)

</div>

## Features

### One conversation

- Write "remind me to call the dentist on Friday" or "what do I have left this week", and the assistant sorts it out.
- Besides the main conversation you can start other chats. In a chat you choose what the assistant can use: everything,
  only your memory and web search, or nothing at all.
- It asks before it changes something, or leaves an Undo button. In Auto mode it asks only about deletions and risky things,
  in Auto+ it doesn't ask at all.
- It can plan a long task and show the result as a list, a table, a chart or a board.
- It reads pictures, PDF, Word, Excel and CSV files, listens to voice messages and makes images.
- You see what it is doing and how much every answer cost. You can ask another model to answer again.

### Telegram

- The same conversation in a bot, with voice messages, photos and files.
- Quick commands that work without AI: `/note`, `/task`, `/remind` and `/cal`.
- Reminders you can snooze, quiet hours and a focus mode.
- A Mini App with the screens of the hub.

### Modules

- Notes, tasks and reminders come with the hub.
- Install and update additional modules from the [catalog](https://github.com/Seeroy/mosaicone-modules) in Settings.
- You can [write your own module](docs/module-sdk.md).
- Before a module is installed, you see what it wants access to. Modules, skills and local MCP servers are not sandboxed
  yet, so only add ones you trust.

### Calendar, memory and files

- A calendar with repeating events, time zones and views from a day to a year. It also shows the deadlines of your tasks and
  your reminders.
- What the assistant knows about you is kept in Markdown files. You can read them, edit them and go back to an older version.
- Everything you upload and everything the assistant makes is in one library, with versions and a trash bin. There are no
  public links.

### Scheduled jobs and the web

- "Every morning check the news about Bun and send me a summary". A job only reads: if it wants to change something, it asks
  you. You can set a limit on what jobs spend.
- Web search works out of the box, no keys needed. It can also look into Wikipedia, arXiv, GitHub, Reddit, Hacker News and
  RSS feeds.

### AI on your terms

- You bring your own key: OpenAI, Anthropic, Google Gemini, DeepSeek, OpenRouter, Polza.ai, AITunnel, ProxyAPI, VseGPT,
  GPTunnel, Cloud.ru, Yandex AI Studio, Yandex SpeechKit, or anything compatible with the OpenAI or Anthropic API. Local
  models in Ollama work too. This is not advertising, just popular services.
- You can use different models for chat, pictures and voice, and spare ones in case a model is down.
- Without AI the hub still works: everything has ordinary screens.

### Your data

- You sign in through Telegram, and you can add a second factor.
- You can invite family or friends. Everyone sees only their own data unless they share something.
- The journal shows every change, and API tokens open only what you choose.
- You can export all your data or delete it.
- Themes, including ones the assistant makes for you. The interface is in English and Russian.
- The hub asks once whether it may send anonymous statistics. If you say no, it sends nothing.

## Quick start

You need Docker with Compose, a Telegram account and a bot made in [@BotFather](https://t.me/BotFather).

```bash
git clone https://github.com/Seeroy/MosaicOne.git
cd MosaicOne/docker
cp .env.example .env
```

Open `.env` and fill in two lines:

- `OWNER_TELEGRAM_ID` is your Telegram id, a number. [@userinfobot](https://t.me/userinfobot) will tell you yours.
- `TELEGRAM_BOT_TOKEN` is the token BotFather gave you.

Then generate the passwords and start the hub:

```bash
for key in POSTGRES_PASSWORD REDIS_PASSWORD SEARXNG_SECRET RUSTFS_SECRET_KEY; do
  sed -i.bak "s|^$key=.*|$key=$(openssl rand -hex 24)|" .env
done
sed -i.bak "s|^SECRETS_ENCRYPTION_KEY=.*|SECRETS_ENCRYPTION_KEY=$(openssl rand -base64 32)|" .env

docker compose up -d
```

In a minute the hub opens at http://localhost:3000. Keep a copy of `SECRETS_ENCRYPTION_KEY` somewhere safe: without it the
saved AI keys can't be read.

What gets started:

| Service | What it does |
| --- | --- |
| `web` | the site and the Mini App |
| `api` | the server and the Telegram bot |
| `worker` | the assistant, jobs and notifications |
| `postgres` | the database |
| `redis` | queues |
| `s3` | file storage |
| `searxng` | web search |
| `migrate` | updates the database, then stops |

The images are made for `linux/amd64` and `linux/arm64`. To build them yourself, run `docker compose up -d --build`.

All commands below, up to [Development](#development), are run in the `docker` folder.

### HTTPS and a domain

Out of the box the hub can only be opened on the machine it runs on. To reach it from anywhere, put a web server with HTTPS
in front of it (Caddy, nginx, Traefik) and write your address into `.env`:

```bash
PUBLIC_URL=https://hub.acme.test
```

The proxy should pass requests to `127.0.0.1:3000`. With Caddy the whole config is this:

```
hub.acme.test {
  reverse_proxy 127.0.0.1:3000
}
```

With nginx add this line, so the hub knows who is asking. Use `$remote_addr` here: `$proxy_add_x_forwarded_for` would let a
visitor fake their address.

```
proxy_set_header X-Forwarded-For $remote_addr;
```

Traefik and Dokploy set the header themselves. Just leave `forwardedHeaders.insecure` off.

If there is also a CDN such as Cloudflare in front of your proxy, set `TRUSTED_PROXIES=2`. The number is how many proxies
stand between the internet and the hub. Too big a number lets visitors fake their address, too small a number makes everyone
share one address and one sign-in limit. A list of addresses works as well.

Once HTTPS works, you can turn on the Mini App in Settings > Telegram and set `TELEGRAM_MODE=webhook`. The default `polling`
needs no HTTPS and is fine for a home server.

To open the hub only in your home network, you don't need a proxy:

```bash
WEB_BIND=0.0.0.0
PUBLIC_URL=http://192.168.1.10:3000
```

After any change in `.env` run `docker compose up -d`.

## First login

There are no passwords, you sign in through Telegram:

1. Open the hub and press the sign-in button. The page shows six digits and a link to your bot.
2. Open the bot by that link.
3. Send it the six digits.
4. The page signs you in, and a short setup starts.

### If you can't sign in

Start with `docker compose ps` and `docker compose logs api`.

If `api` keeps restarting, some required setting is missing or wrong. The log names it.

If the page says the bot is unavailable, or the bot doesn't reply, check `TELEGRAM_BOT_TOKEN`. Also check that
`TELEGRAM_MODE` isn't `webhook` without an https address in `PUBLIC_URL`.

If you see "The request came from another site", `PUBLIC_URL` doesn't match the address in the browser.

If the bot can't be fixed right now, press the sign-in button and confirm that request in the database:

```bash
docker compose exec postgres psql -U mosaic -d mosaic -c "UPDATE login_challenge SET status = 'confirmed' \
  , user_id = (SELECT id FROM \"user\" WHERE role = 'administrator') \
  WHERE id = (SELECT id FROM login_challenge WHERE status = 'pending' AND expires_at > now() ORDER BY created_at DESC LIMIT 1)"
```

If you lost the Telegram account of the administrator, changing `OWNER_TELEGRAM_ID` won't help: it is only read while the
hub has no administrator. Put the new id into the database and sign out every device:

```bash
docker compose exec postgres psql -U mosaic -d mosaic -c "UPDATE \"user\" SET telegram_id = 123456789 WHERE role = 'administrator'" \
  -c "UPDATE session SET revoked_at = now() WHERE revoked_at IS NULL"
```

### Inviting people

Nobody can register on their own. Send an invitation from Settings > People. On the same screen you choose which modules and
AI models a person may use, and how much money and disk space they may spend.

## Configuration

They are all in `docker/.env`. After sign-in you set up AI providers, modules, themes and the bot in the interface.

You have to fill these in:

| Setting | What it is |
| --- | --- |
| `OWNER_TELEGRAM_ID` | Telegram id of the first administrator |
| `TELEGRAM_BOT_TOKEN` | token of the bot; without it nobody can sign in |
| `SECRETS_ENCRYPTION_KEY` | encrypts the saved AI keys and the bot token, 32 bytes in base64 |
| `POSTGRES_PASSWORD` | database password, letters and digits only |
| `REDIS_PASSWORD` | Redis password, letters and digits only |
| `SEARXNG_SECRET` | secret of the bundled search engine |
| `RUSTFS_SECRET_KEY` | password of the bundled file storage |

The rest can be left alone:

| Setting | Default | What it is |
| --- | --- | --- |
| `MOSAIC_VERSION` | `edge` | `edge` is the newest code, `latest` is the last release, or name an exact version |
| `PUBLIC_URL` | `http://localhost:3000` | the address you open the hub at; changes sent from another address are refused |
| `WEB_PORT`, `WEB_BIND` | `3000`, `127.0.0.1` | port and address the hub listens on |
| `API_PORT` | `4000` | port of the API, for a proxy that sends `/api` straight to it |
| `TRUSTED_PROXIES` | `1` | how many proxies are in front of the hub |
| `TELEGRAM_MODE` | `polling` | `polling`, `webhook` or `off`; Settings > Telegram overrides it |
| `ARTIFACT_QUOTA_GB` | `10` | how much space files may take, together with the trash |
| `BUNDLED_S3` | `1` | `0` turns the bundled file storage off |
| `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | empty | [your own S3](#file-storage) |
| `S3_BUCKET`, `S3_REGION` | `mosaic-artifacts`, empty | bucket and region of the S3 |
| `UPDATE_CHECKS` | `on` | `off` stops checking for new versions |
| `MODULE_CATALOG_URL` | empty | address of another module catalog, or `off` to hide the catalog |
| `MOSAIC_TELEMETRY` | empty | `off` disables the anonymous statistics completely |
| `MOSAIC_TELEMETRY_URL` | empty | where to send the statistics instead of the author's `statscol.seeeroy.ru` |

### Data

In four Docker volumes:

| Volume | What's in it |
| --- | --- |
| `postgres` | the database |
| `s3` | your files and exports |
| `data` | installed modules and skills |
| `redis` | queues |

### File storage

Files go to the bundled storage, and there is nothing to set up. To use AWS, Yandex Object Storage, MinIO or another S3, add
this to `.env`:

```bash
S3_ENDPOINT=https://s3.acme.test
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
S3_BUCKET=mosaic-artifacts
S3_REGION=
BUNDLED_S3=0
```

The region is only needed if your storage asks for it. The keys must be able to read, write, delete and list files. If the
bucket doesn't exist, the hub tries to create it.

Check the settings and restart:

```bash
docker compose run --rm -w /app/packages/artifacts api bun src/cli.ts check
docker compose up -d
```

Old files are not moved. Copy them yourself, for example with `rclone sync`, and keep their names.

## Updating

When a new version is out, an arrow appears next to Settings. What's new is in Settings > About the hub.

Make a [backup](#backup-and-reset) first: you can't go back to an older version without one.

```bash
git pull
docker compose pull
docker compose up -d
```

The database and the built-in modules are updated automatically.

## Backup and reset

You need four things: the database, the `s3` and `data` volumes, and the `.env` file.

```bash
umask 077
docker compose exec -T postgres pg_dumpall -U mosaic --clean --if-exists > mosaic.sql
docker compose stop api worker s3
docker run --rm -v mosaic_data:/data -v "$PWD":/backup alpine tar czf /backup/mosaic-data.tgz -C /data .
docker run --rm -v mosaic_s3:/data -v "$PWD":/backup alpine tar czf /backup/mosaic-s3.tgz -C /data .
docker compose up -d
```

Keep `.env` apart from the rest, in a password manager for example. The encryption key is in it, and anyone with both the key
and the database can read your AI keys and the bot token.

If you use your own S3, there is no `mosaic_s3` volume. Back up the bucket instead.

To restore on an empty server, put your `.env` back and run:

```bash
docker compose up -d --wait postgres
docker compose exec -T postgres psql -U mosaic -d postgres -q < mosaic.sql
docker run --rm -v mosaic_data:/data -v "$PWD":/backup alpine tar xzf /backup/mosaic-data.tgz -C /data
docker run --rm -v mosaic_s3:/data -v "$PWD":/backup alpine tar xzf /backup/mosaic-s3.tgz -C /data
docker compose up -d
```

The message "current user cannot be dropped" is fine.

### Changing the encryption key

Make a backup. In `.env` move the old key to `SECRETS_ENCRYPTION_KEY_PREVIOUS` and put a new one, made with
`openssl rand -base64 32`, into `SECRETS_ENCRYPTION_KEY`. Then:

```bash
docker compose stop api worker
docker compose run --rm api bun /app/packages/instance/scripts/rotate-secrets.ts
docker compose up -d
```

Don't skip the second command, modules won't start without it. If it can't decrypt something, it will say what. When it
finishes without errors, clear `SECRETS_ENCRYPTION_KEY_PREVIOUS` and run `docker compose up -d` once more.

For a development copy, stop `bun run dev`, change `.env` the same way and run `bun run secrets:rotate`.

### Reset

You can delete your data in Settings > My data. To wipe the whole hub with its database and files:

```bash
docker compose down -v
docker compose up -d
```

This can't be undone. `.env` and your own S3 bucket are not touched.

## Development

You need [Bun](https://bun.sh) 1.4 and Docker. If you use MCP servers or skills written in Python, also install
[uv](https://docs.astral.sh/uv/) and Python 3.

```bash
bun install
bun run setup          # makes .env, then set OWNER_TELEGRAM_ID in it
bun run infra:up       # Postgres, Redis and S3
bun run db:deploy
bun run dev            # opens on http://localhost:3000
bun run auth:confirm   # signs you in without a bot
```

Checks before a pull request:

```bash
bun run typecheck
bun run lint
bun run knip
bun run format:check
bun run test           # test:changed tests only what you changed
```

Tests start their own containers and don't touch your database. To reset the database:

```bash
docker compose -f docker/compose.dev.yml down -v
rm -rf .data
bun run infra:up && bun run db:deploy
```

To build the images:

```bash
docker build -f docker/Dockerfile --target api -t mosaicone-api .
docker build -f docker/Dockerfile --target worker -t mosaicone-worker .
docker build -f docker/Dockerfile --target web -t mosaicone-web .
```

## Documentation

- [Documentation index](docs/README.md)
- [Module SDK](docs/module-sdk.md) — build a module
- [Built-in tools](docs/tools.md) — assistant capabilities
- [Design guidelines](docs/design/GUIDELINES.md)
- [Architecture decisions](docs/adr/)
- [AGENTS.md](AGENTS.md) — development conventions
- [Contributing](CONTRIBUTING.md)
- [Security](SECURITY.md)

## License

[MIT](LICENSE)
