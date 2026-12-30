# Running on a server

Use this guide when the app should be on the internet. On your own computer, follow the
[README](../README.md) instead.

## What the server needs

- Linux with Git, Node.js 26, pnpm and [Caddy](https://caddyserver.com/) 2
- PostgreSQL 18, on the server or from a hosting company
- A domain name that points to the server, such as `stock.example.com`
- An email service that accepts mail through SMTP

Caddy gets the HTTPS certificate by itself. Only its ports 80 and 443 may be open to the internet,
not PostgreSQL (5432) or the API (3000).

## Settings

Set these as environment variables of the API, for example in a file that only its service can read.
Do not copy the passwords of `.env.example`, and do not install the test inbox on a server.

| Variable              | Value on a server                                                        |
| --------------------- | ------------------------------------------------------------------------ |
| `NODE_ENV`            | `production`                                                             |
| `DATABASE_URL`        | Address of the database, with a long random password                     |
| `WEB_ORIGIN`          | Address of the app, such as `https://stock.example.com`                  |
| `COOKIE_SECURE`       | `true`. The API does not start with `false` on an HTTPS address.         |
| `TRUSTED_PROXY_COUNT` | `1` behind Caddy. Another proxy in front of it, such as a CDN, adds one. |
| `SMTP_URL`            | Address of the email service, such as `smtps://user:password@host:465`   |
| `MAIL_FROM`           | Sender of the emails, at an address that the email service allows        |
| `LOG_FORMAT`          | `json`                                                                   |
| `ANTHROPIC_API_KEY`   | Optional, for [AI suggestions](../README.md#ai-suggestions-optional)     |

A wrong `TRUSTED_PROXY_COUNT` weakens the limit on password guesses, because the API then counts the
wrong address.

## Install or update

Back up the database first when you update.

```sh
git pull --ff-only
pnpm install --frozen-lockfile
pnpm build
pnpm db:migrate
```

Then restart the API, `node apps/api/dist/main.js`. Run it as a service that starts again by itself,
such as a systemd unit, with a user that is not root. Run only one copy, because the limits on
password guesses are kept in its memory.

Caddy serves the web app and passes `/api` on to the API. Start it with [this
Caddyfile](../deploy/Caddyfile) and two variables: `SITE_ADDRESS`, the domain name, and
`WEB_FOLDER`, the full path of `apps/web/dist`.

Migrations only go forward. To return to an older version, restore the backup that you made before
the update.

## Check it

- `https://<your domain>/api/health` answers `"status":"ok"`.
- A new account gets its email, and signing in works.
- The log of the API has no lines with `"level":50`. Each error on the screen has a request ID, which
  finds its line in the log. The log contains no passwords, cookies or links from emails.

## Backups

`pnpm db:backup` works with the database of `compose.yaml`. For another database, use the tools of
PostgreSQL 18, or the backups of the hosting company:

```sh
pg_dump --format=custom --file=e-stock.dump "$DATABASE_URL"
pg_restore --no-owner --exit-on-error --dbname="<address of a new, empty database>" e-stock.dump
```

Make one every day, keep copies away from the server for at least two weeks, and restore one into an
empty database every month. A backup that was never restored may not work.
