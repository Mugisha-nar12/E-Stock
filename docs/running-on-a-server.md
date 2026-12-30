# Running on a server

These steps put E-Stock on the internet, so that people can use it on their phones. On your own
computer, follow the [README](../README.md) instead.

The setup in [`deploy`](../deploy) runs four parts in Docker: the database, a step that updates the
database, the API, and the web server Caddy. Caddy gets the HTTPS certificate by itself. Only Caddy
can be reached from the internet.

## Before you start

**Personal data.** E-Stock stores names, email addresses and phone numbers. In Rwanda,
[the law](https://dpo.gov.rw/dpp-law/sharing-transferstorage-and-retention-of-personal-data) requires
that personal data is stored in the country, unless the supervisory authority has permitted storage
abroad. Businesses that keep personal data must also
[register](https://dpo.gov.rw/fileadmin/DPO/ComplianceTools/registration-guide-for-data-controller-and-processor.pdf).
Until that is settled, test with invented names and phone numbers. Confirm the rules with the
authority, also for the email service, which receives the email addresses of your users.

You need:

1. **A server** with Ubuntu 24.04, 2 GB of memory or more, 40 GB of disk and a public IPv4 address.
   Allow connections from the internet to ports 22, 80 and 443 only.
2. **A domain name.** At the company where you bought it, add an `A` record, such as
   `stock.example.com`, that points to the IPv4 address of the server.
3. **An email service** with SMTP. Add your domain there, and create the DNS records that it asks
   for. Otherwise many emails arrive as spam, or never.

## Install

Open PowerShell on your computer and sign in to the server. The hosting company shows the user name:

```powershell
ssh root@<IP address of the server>
```

Everything below runs on the server. Install Docker, and add 2 GB of swap, which building the app
needs on a small server:

```sh
curl -fsSL https://get.docker.com | sh
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

Get the app, and make its settings file:

```sh
git clone https://github.com/Mugisha-nar12/E-Stock.git /opt/e-stock
cd /opt/e-stock/deploy
install -m 600 .env.example .env
openssl rand -hex 24
nano .env
```

Put the long random text in `POSTGRES_PASSWORD`, and fill in the other values. The comments in the
file explain each one. Keep a copy of this file in a safe place, not in the repository.

Build and start the app. The first time takes several minutes:

```sh
docker compose up -d --build --wait
```

## Check it

- `https://<your domain>/api/health` answers `"status":"ok"`.
- Create an account. The email arrives, and not as spam.
- Restart the server with `reboot`. The app comes back by itself after a minute or two.

If something is wrong, `docker compose ps -a` shows which part does not run, and
`docker compose logs api` or `docker compose logs web` shows why. Each error on the screen has a
request ID, which finds its line in the log of the API. The logs contain no passwords, cookies or
links from emails.

Anyone who knows the address can create an account and a company of their own. They cannot see your
company.

## Backups

Save the database every night at 01:00. The time is that of the server, which is usually UTC:

```sh
echo '0 1 * * * root /opt/e-stock/deploy/backup.sh' > /etc/cron.d/e-stock-backup
/opt/e-stock/deploy/backup.sh
/opt/e-stock/deploy/restore.sh /opt/e-stock/deploy/backups/<name of the file>
```

The last command tests a backup and changes nothing. Do that every month. Backups older than 14 days
are deleted.

If the server is lost, the backups on it are lost too. Copy them to your computer every week, from
PowerShell there:

```powershell
scp "root@<IP address of the server>:/opt/e-stock/deploy/backups/*.dump" .
```

To go back to a backup, add `--replace`. What was entered after the backup is then no longer in the
app. The database from before is kept under another name.

## Update

```sh
/opt/e-stock/deploy/update.sh
```

This saves a backup, gets the newest version of `main`, updates the database and restarts the app.
People cannot use the app for about a minute. Migrations only go forward: to return to an older
version, check out that version, build it, and restore the backup from before the update.

Ubuntu installs its security updates by itself. Restart the server once a month, so that they all
take effect.

## Good to know

- Run only one copy of the API. The limits on password guesses are kept in its memory.
- `TRUSTED_PROXY_COUNT` is 1 for Caddy. Another proxy in front of it, such as a CDN, adds one. With a
  wrong number the limit on password guesses counts the wrong address.
- `deploy/Caddyfile` repeats the headers of `apps/web/security-headers.ts`. Change both together.
