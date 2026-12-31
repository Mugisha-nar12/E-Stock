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

1. **A server** with Ubuntu 24.04, 2 GB of memory or more, 40 GB of disk and a public IPv4 address. The
   next part shows how to make one at Gewape Cloud, in Kigali.
2. **A domain name.** At the company where you bought it, add an `A` record, such as
   `stock.example.com`, that points to the IPv4 address of the server.
3. **An email service** with SMTP. Add your domain there, and create the DNS records that it asks
   for. Otherwise many emails arrive as spam, or never.

## Make a server at Gewape Cloud

These steps follow [its guides](https://docs.gewape.cloud) of December 2026. The service is paid from
a balance that you add first. When the balance is zero, the servers stop until you add more, and the
data is kept. You also pay for a server that is stopped, until you delete it.

1. Sign in at [platform.gewape.cloud](https://platform.gewape.cloud), and add credit to the wallet.
2. Under **Networking**, open **Security Rules**. Make a group named `e-stock`, with three rules for
   incoming TCP traffic from the whole internet: ports **2200**, **80** and **443**.
3. Open **Cloud Servers**, and choose **Create Instance**.
   - Availability zone: **Kigali**. Do not leave it on _Any_: that can put your data in Kenya.
   - Operating system: **Ubuntu 24.04 LTS**, with a new system disk of 40 GiB.
   - Flavor: **g1.small**, with 2 GB of memory.
   - Security group: `e-stock`.
   - Login type: **Keypair**. Create a key, and save its file on your computer, for example as
     `.ssh\e-stock.pem` in your user folder. Whoever has this file can enter the server.
4. Check the estimated cost, and choose **Create**.
5. Open the server, choose **Associate Floating IP**, then **Allocate IP**. This is the address for
   the `A` record.

## Install

Open PowerShell on your computer and sign in to the server. Gewape Cloud uses port 2200. Most other
companies use port 22, and some use the name `root`:

```powershell
ssh -p 2200 -i $HOME\.ssh\e-stock.pem ubuntu@<IP address of the server>
```

Everything below runs on the server. Install Docker, and add 2 GB of swap, which building the app
needs on a small server:

```sh
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
sudo swapon -a
exit
```

Sign in again, so that you may use Docker. Get the app, and make its settings file:

```sh
sudo install -d -o "$USER" /opt/e-stock
git clone https://github.com/Mugisha-nar12/E-Stock.git /opt/e-stock
cd /opt/e-stock/deploy
install -m 600 .env.example .env
openssl rand -hex 24
nano .env
```

Put the long random text in `POSTGRES_PASSWORD`, and fill in the other values. The comments in the
file explain each one. Keep a copy of this file in a safe place, not in the repository.

Check that the server can reach the email service, because some hosting companies block email. Use the
host and port from `SMTP_URL`:

```sh
nc -zvw 5 smtp-relay.brevo.com 465
```

It should say `succeeded`. Build and start the app. The first time takes several minutes:

```sh
docker compose up -d --build --wait
```

## Check it

- `https://<your domain>/api/health` answers `"status":"ok"`.
- Create an account. The email arrives, and not as spam.
- Restart the server with `sudo reboot`. The app comes back by itself after a minute or two.

If something is wrong, `docker compose ps -a` shows which part does not run, and
`docker compose logs api` or `docker compose logs web` shows why. Each error on the screen has a
request ID, which finds its line in the log of the API. The logs contain no passwords, cookies or
links from emails.

Anyone who knows the address can create an account and a company of their own. They cannot see your
company.

## Backups

Save the database every night at 01:00. The time is that of the server, which is usually UTC:

```sh
echo "0 1 * * * $USER /opt/e-stock/deploy/backup.sh" | sudo tee /etc/cron.d/e-stock-backup
/opt/e-stock/deploy/backup.sh
/opt/e-stock/deploy/restore.sh /opt/e-stock/deploy/backups/<name of the file>
```

The last command tests a backup and changes nothing. Do that every month. Backups older than 14 days
are deleted.

If the server is lost, the backups on it are lost too. Copy them to your computer every week, from
PowerShell there:

```powershell
scp -P 2200 -i $HOME\.ssh\e-stock.pem "ubuntu@<IP address of the server>:/opt/e-stock/deploy/backups/*.dump" .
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
