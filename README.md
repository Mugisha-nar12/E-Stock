# E-Stock

E-Stock helps a business manage products, stock, locations, purchases and sales from one place.
It is built for several companies, each with its own locations and users.

**Status:** Stage 8 of 9. People can create an account, set up companies, invite users, record their
locations, categories and products, keep stock at each location, transfer it between locations,
record purchases and sales, see what is low or out of stock, and print or download reports. The app is
ready for a first try with a real business: follow [these steps](docs/pilot-checklist.md). Stage 9
improves it with what you find.

## What you need

- [Git](https://git-scm.com/)
- [Node.js 26](https://nodejs.org/)
- [pnpm](https://pnpm.io/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), for the local database and test inbox

On Windows, open PowerShell and run:

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install Docker.DockerDesktop
```

Restart the computer and open Docker Desktop. When it is running, open a new PowerShell window:

```powershell
node -v
npm install -g pnpm
```

`node -v` should start with `v26`. If PowerShell says that running scripts is disabled, run
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` and try again.

## Start the app

```powershell
git clone https://github.com/Mugisha-nar12/E-Stock.git
cd E-Stock
Copy-Item .env.example .env
pnpm install
docker compose up -d --wait
pnpm db:migrate
pnpm dev
```

On macOS and Linux, use `cp` in place of `Copy-Item`.

| Address                          | What it is       |
| -------------------------------- | ---------------- |
| http://localhost:5173            | Web app          |
| http://localhost:3000/api/health | API health check |
| http://localhost:8025            | Test inbox       |

The app sends no real email on your computer. Every message, such as the link that confirms a new
account, arrives in the test inbox.

Press `Ctrl+C` to stop the app. `docker compose down` stops the database and the inbox. The
database keeps its data.

After you update the code, run `pnpm install`, `docker compose up -d --wait` and `pnpm db:migrate`
again. If the API reports a missing setting, copy it from `.env.example` to `.env`.

If port 5432 is already in use, change `POSTGRES_PORT` in `.env`, and use the same port in
`DATABASE_URL` and `TEST_DATABASE_URL`.

If Docker says that port 1025 is not available, change `MAIL_PORT` in `.env`, for example to 21025,
and use the same port in `SMTP_URL`. Apple's iPhone software for Windows often uses 1025.

## Show a demo

While the app runs, open a second window and run `pnpm demo`. It adds an example shop with products,
stock, purchases and sales. [This guide](docs/demo.md) has the accounts and a tour of ten minutes.

## Back up your data

The database is only on your computer, so make a backup every day that you use the app:

```powershell
pnpm db:backup
```

This saves a file in the `backups` folder. Copy it to a USB drive or another computer too. It
contains all business data, so keep it private.

To test a backup, restore it. This makes a separate copy, and the app keeps using its own database:

```powershell
pnpm db:restore backups/<name of the file>
```

To go back to a backup, stop the app and run the same command with `--replace` at the end. What you
entered after the backup is then no longer in the app. The database from before stays on the
computer under another name, and the command shows that name.

## AI suggestions (optional)

After creating a company, its Owner gets suggestions for categories and locations. They come from
built-in lists, which are free and need no setup.

To let Claude read descriptions of less common businesses, create a key at
https://platform.claude.com, set a monthly spending limit there, and put the key in `.env` as
`ANTHROPIC_API_KEY`. Then restart the app. Each suggestion costs a small amount, and the description
is sent to Anthropic. Never commit the key. `ANTHROPIC_MODEL` chooses the model.

## Check the code

| Command             | What it does                                           |
| ------------------- | ------------------------------------------------------ |
| `pnpm format`       | Formats every file                                     |
| `pnpm format:check` | Reports files that are not formatted                   |
| `pnpm lint`         | Looks for likely mistakes                              |
| `pnpm typecheck`    | Checks TypeScript types                                |
| `pnpm test`         | Runs unit and API tests. The database must be running. |
| `pnpm build`        | Builds the API and the web app for production          |
| `pnpm test:e2e`     | Tests the built app in a browser at five widths        |

Before the first `pnpm test:e2e`, run `pnpm --filter @e-stock/web exec playwright install chromium`.
Stop `pnpm dev`, and run `pnpm build` and `pnpm db:migrate` first. The database and the test inbox
must be running.

GitHub runs all of these on every pull request.

## Where things are

| Folder               | Contents                                                                                                                                                                                            |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`           | NestJS API, Prisma schema and migrations                                                                                                                                                            |
| `apps/web`           | React web app                                                                                                                                                                                       |
| `packages/contracts` | Request and response rules shared by the API and the web app                                                                                                                                        |
| `deploy`             | Setup for a server                                                                                                                                                                                  |
| `docs`               | [Architecture](docs/architecture.md), [interface guide](docs/interface-guide.md), [demo](docs/demo.md), [running on a server](docs/running-on-a-server.md), [steps to try](docs/pilot-checklist.md) |
