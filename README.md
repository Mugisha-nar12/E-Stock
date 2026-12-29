# E-Stock

E-Stock helps a business manage products, stock, locations, purchases and sales from one place.
It is built for several companies, each with its own locations and users.

**Status:** Stage 1 of 9, the foundation. The web app shows whether the server and database are
working. Sign-in and stock features arrive in later stages.

## What you need

- [Git](https://git-scm.com/)
- [Node.js 26](https://nodejs.org/)
- [pnpm](https://pnpm.io/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), for the local database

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

Press `Ctrl+C` to stop the app. `docker compose down` stops the database and keeps its data.

If port 5432 is already in use, change `POSTGRES_PORT` in `.env`, and use the same port in
`DATABASE_URL` and `TEST_DATABASE_URL`.

## Check the code

| Command             | What it does                                           |
| ------------------- | ------------------------------------------------------ |
| `pnpm format`       | Formats every file                                     |
| `pnpm format:check` | Reports files that are not formatted                   |
| `pnpm lint`         | Looks for likely mistakes                              |
| `pnpm typecheck`    | Checks TypeScript types                                |
| `pnpm test`         | Runs unit and API tests. The database must be running. |
| `pnpm build`        | Builds the API and the web app for production          |
| `pnpm test:e2e`     | Tests the built app in a browser at four widths        |

Before the first `pnpm test:e2e`, run `pnpm --filter @e-stock/web exec playwright install chromium`.
Stop `pnpm dev`, and run `pnpm build` first.

GitHub runs all of these on every pull request.

## Where things are

| Folder               | Contents                                                                         |
| -------------------- | -------------------------------------------------------------------------------- |
| `apps/api`           | NestJS API, Prisma schema and migrations                                         |
| `apps/web`           | React web app                                                                    |
| `packages/contracts` | Request and response rules shared by the API and the web app                     |
| `docs`               | [Architecture](docs/architecture.md), [interface guide](docs/interface-guide.md) |
