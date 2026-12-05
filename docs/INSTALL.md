# Install guide: Managing Furniture

For administrators who install and run the app on a server. Last verified with v1.0 · Report problems as an [issue in the GitHub repository](https://github.com/kajithebe/managing-furniture/issues).

## Contents

- [Requirements](#requirements)
- [Install the app](#install-the-app)
- [Environment variable reference](#environment-variable-reference)
- [Update to a new version](#update-to-a-new-version)
- [Back up the database](#back-up-the-database)
- [Restore the database from a backup](#restore-the-database-from-a-backup)
- [Change the database password](#change-the-database-password)
- [If something goes wrong](#if-something-goes-wrong)
- [Known limitations](#known-limitations)

## Requirements

### Server

These are estimates for a small installation: the app was tested on a laptop, not measured under load.

| Part   | Recommended minimum (estimate)                       |
| ------ | ---------------------------------------------------- |
| CPU    | 2 cores                                              |
| Memory | 2 GB RAM                                             |
| Disk   | 10 GB free (Docker images, the database and backups) |
| System | Linux server that can run Docker                     |

### Software on the server

- Docker Engine with the Docker Compose plugin (the `docker compose` command)
- Internet access while building: the build downloads Node.js packages and Docker images
- `openssl`, to create random secrets (any other way to make a long random string works too)
- Git, only if you clone the code instead of downloading the zip

### From your organisation

- **A final web address** for the app, for example `https://furniture.example.metropolia.fi`
- **An HTTPS reverse proxy** in front of the app. The phone camera works only over HTTPS, and the login cookie is sent only over HTTPS.
- **An SMTP server** that the app can use to send email: host, port, and a user name and password if needed
- **The email address of the first admin**: the person who will manage the app's settings and users. Agree on this with the customer.

### Users

- Phones: a current browser with camera access (Safari on iPhone, Chrome on Android)
- Desktop: a current Chrome, Edge, Firefox or Safari

## Install the app

**Purpose:** run the app and its database on the server, and let the first admin log in.

**Before you start:** check everything under [Requirements](#requirements). Have the web address, the SMTP details and the first admin's email ready.

> **Important: set the final `BASE_URL` before you print any labels.**
> Every QR label contains `BASE_URL`. If the address changes later, every item and room label has to be printed again.

1. Get the code of version 1.0. Either download it from the [Releases page](https://github.com/kajithebe/managing-furniture/releases) (v1.0 → Source code (zip)) and unzip it, or clone it:

   ```sh
   git clone --branch v1.0 https://github.com/kajithebe/managing-furniture.git
   ```

2. Open a terminal in the folder of the code. All the following commands run there.

3. Create the settings file from the example:

   ```sh
   cp .env.example .env
   ```

4. Create two random secrets and copy them into `.env` as `SESSION_SECRET` and `POSTGRES_PASSWORD`:

   ```sh
   openssl rand -hex 32
   openssl rand -hex 24
   ```

5. Edit `.env` and set these values (all variables are explained in the [environment variable reference](#environment-variable-reference)):

   | Variable                                           | Set to                                                                                   |
   | -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
   | `BASE_URL`                                         | the final web address, starting with `https://`, no `/` at the end                       |
   | `SESSION_SECRET`                                   | the first random string from step 4                                                      |
   | `POSTGRES_PASSWORD`                                | the second random string from step 4                                                     |
   | `ALLOWED_EMAIL_DOMAIN`                             | `metropolia.fi`                                                                          |
   | `INITIAL_ADMIN_EMAIL`                              | the first admin's email address                                                          |
   | `OTP_DELIVERY`                                     | `email`                                                                                  |
   | `MAIL_TRANSPORT`                                   | `smtp`                                                                                   |
   | `MAIL_FROM`                                        | the sender shown in emails, e.g. `Metropolia Furniture <no-reply@example.metropolia.fi>` |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | your SMTP server's details                                                               |

   Leave `NODE_ENV`, `PORT` and `DATABASE_URL` as they are: `docker-compose.prod.yml` sets them for the production setup.

6. Build and start the app and the database:

   ```sh
   docker compose -f docker-compose.prod.yml up -d --build
   ```

   The first build takes a few minutes. On every start, the app updates the database structure and adds the basic data it needs (categories, brands, colours, settings, the Karaportti campus and the first admin). It never changes data that an admin has edited.

7. Wait one minute, then check that both containers are running:

   ```sh
   docker compose -f docker-compose.prod.yml ps
   ```

   Both `app` and `db` must show `Up … (healthy)`.

8. Point the HTTPS reverse proxy to the app at `http://<server>:3000`. The proxy must send the `X-Forwarded-For` and `X-Forwarded-Proto` headers.

   Only the proxy should reach port 3000: block it from other machines, for example with the server's firewall. The app trusts the client address that the proxy sends, and it uses that address to limit login attempts.

9. Open `BASE_URL` in a browser and log in with the first admin's email. The one-time code arrives by email.

**Expected result:** the first admin is logged in and sees the Dashboard, with Settings and Users in the side menu. The admin can now add buildings, rooms and items, and add moderators under Users.

**If it fails:**

| What you see                                                                | What to do                                                                                                                                            |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docker compose` stops with `set POSTGRES_PASSWORD in .env`                 | Add `POSTGRES_PASSWORD` to `.env` (step 4).                                                                                                           |
| `app` keeps restarting                                                      | Run `docker compose -f docker-compose.prod.yml logs app`. `Invalid environment variables` is followed by a list of what to fix in `.env`.             |
| `port is already allocated`                                                 | Another program uses port 3000. In `docker-compose.prod.yml`, change the left number in `'3000:3000'`, e.g. `'8080:3000'`, and point the proxy there. |
| The login code email does not arrive                                        | Check the `SMTP_…` values and `MAIL_FROM`, then the app's logs. Restart after changing `.env`: `docker compose -f docker-compose.prod.yml up -d`.     |
| The page shows "Request origin is not allowed." or the login does not stick | `BASE_URL` must be exactly the address in the browser, including `https://`. Change it in `.env` and restart.                                         |

## Environment variable reference

All settings are environment variables in the `.env` file next to `docker-compose.prod.yml`. After changing `.env`, restart the app: `docker compose -f docker-compose.prod.yml up -d`.

### App

| Variable   | Required | Default           | Example                                   | What it does                                                                                                                                                                      |
| ---------- | -------- | ----------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BASE_URL` | yes      | –                 | `https://furniture.example.metropolia.fi` | The public address of the app. QR labels point here, emails link here, and the app accepts form submissions only from this address. Set the final address before printing labels. |
| `TZ`       | no       | `Europe/Helsinki` | `Europe/Helsinki`                         | Time zone for the times in emails, "today" in lists, dates in CSV reports and the year in asset codes.                                                                            |
| `NODE_ENV` | no       | `development`     | `production`                              | Set to `production` by `docker-compose.prod.yml`; the value in `.env` is not used there.                                                                                          |
| `PORT`     | no       | `3000`            | `3000`                                    | Set to `3000` inside the container by `docker-compose.prod.yml`. To use another port on the server, change `ports` in that file instead.                                          |

### Database

| Variable            | Required | Default | Example                                        | What it does                                                                                                                                                                                        |
| ------------------- | -------- | ------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD` | yes      | –       | output of `openssl rand -hex 24`               | Password of the database. Read only by `docker-compose.prod.yml`, which also builds `DATABASE_URL` from it. Use letters and digits only. The database keeps the password it got on its first start. |
| `DATABASE_URL`      | no       | –       | `postgresql://mf:…@db:5432/managing_furniture` | Set by `docker-compose.prod.yml` from `POSTGRES_PASSWORD`; the value in `.env` is not used there.                                                                                                   |

### Login

| Variable               | Required | Default | Example                          | What it does                                                                                                                                                                                                     |
| ---------------------- | -------- | ------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SESSION_SECRET`       | yes      | –       | output of `openssl rand -hex 32` | Signs the login cookie. At least 32 characters. Changing it logs everyone out.                                                                                                                                   |
| `ALLOWED_EMAIL_DOMAIN` | yes      | –       | `metropolia.fi`                  | Only email addresses ending with `@` and this domain can log in. Without the `@`.                                                                                                                                |
| `INITIAL_ADMIN_EMAIL`  | yes      | –       | `first.admin@metropolia.fi`      | Becomes an admin on start or first login, but only while the app has no admin. Once an admin exists, changing it has no effect: admins add other admins under Users. Must end with `@` + `ALLOWED_EMAIL_DOMAIN`. |
| `OTP_DELIVERY`         | no       | `email` | `email`                          | How the one-time login code is delivered. Keep `email`. `screen` shows the code on the page and is for demos only; the app refuses to start with it on a Metropolia address.                                     |

### Email

| Variable                            | Required                    | Default   | Example                                                 | What it does                                                                                         |
| ----------------------------------- | --------------------------- | --------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `MAIL_TRANSPORT`                    | yes for a real installation | `mailpit` | `smtp`                                                  | How email is sent. Use `smtp`. `mailpit` is a local test inbox and `mailgun` is for the demo server. |
| `MAIL_FROM`                         | yes                         | –         | `Metropolia Furniture <no-reply@example.metropolia.fi>` | Sender of all emails. Use quotes in `.env` if the value has spaces.                                  |
| `SMTP_HOST`                         | yes with `smtp`             | –         | `smtp.example.metropolia.fi`                            | The SMTP server.                                                                                     |
| `SMTP_PORT`                         | no                          | `587`     | `587`                                                   | `465` uses TLS from the start; other ports switch to TLS if the server offers it.                    |
| `SMTP_USER`                         | no                          | –         | `furniture-app`                                         | User name, if the SMTP server needs a login. Leave empty if not.                                     |
| `SMTP_PASS`                         | no                          | –         | –                                                       | Password for `SMTP_USER`.                                                                            |
| `MAILGUN_API_KEY`, `MAILGUN_DOMAIN` | no                          | –         | –                                                       | Only for `MAIL_TRANSPORT=mailgun` (the demo server). Leave empty.                                    |

If a required value is missing or wrong, the app does not start. `docker compose -f docker-compose.prod.yml logs app` shows `Invalid environment variables` with the names to fix (never their values).

## Update to a new version

**Purpose:** install a newer version of the app and keep all data.

**Before you start:** [back up the database](#back-up-the-database). Read the new version's release notes and its `.env.example`: a new version can add environment variables.

1. Get the code of the new version, the same way as in [Install the app](#install-the-app), step 1:
   - **Downloaded zip:** unzip the new version into a new folder and copy your `.env` into it.
   - **Cloned with Git:** in the existing folder, run `git fetch --tags` and then `git checkout <new version>`, e.g. `git checkout v1.1`.
2. Add any new variables from the new `.env.example` to your `.env`.
3. In the folder of the new version, build and restart:

   ```sh
   docker compose -f docker-compose.prod.yml up -d --build
   ```

   The app updates the database structure by itself when it starts. The data stays in the same database volume, also when the new version is in a new folder.

4. After one minute, check that both containers are `healthy`:

   ```sh
   docker compose -f docker-compose.prod.yml ps
   ```

**Expected result:** the new version is running, and all items, loans, users and settings are as before.

**If it fails:** run `docker compose -f docker-compose.prod.yml logs app` and look for the error. To go back, get the code of the previous version, [restore the backup](#restore-the-database-from-a-backup) you made before the update, and start the app again.

## Back up the database

**Purpose:** save a copy of all data (items, loans, users, settings) to a file.

**Before you start:** the app and the database are running. The app does not make backups by itself. To make them regularly, schedule these commands with your server's usual tools.

1. Write the backup to a file inside the database container:

   ```sh
   docker compose -f docker-compose.prod.yml exec db pg_dump -U mf -d managing_furniture --format=custom --file=/tmp/backup.dump
   ```

2. Copy it out of the container. Put today's date in the file name:

   ```sh
   docker compose -f docker-compose.prod.yml cp db:/tmp/backup.dump ./managing-furniture-YYYY-MM-DD.dump
   ```

3. Delete the copy inside the container:

   ```sh
   docker compose -f docker-compose.prod.yml exec db rm /tmp/backup.dump
   ```

4. Store the file somewhere safe, away from this server. It contains personal data (names and email addresses of users).

**Expected result:** a `.dump` file larger than 0 bytes. The app keeps running during the backup.

**If it fails:** check that `docker compose -f docker-compose.prod.yml ps` shows `db` as `healthy`, then try again.

## Restore the database from a backup

**Purpose:** replace the current data with the data from a backup file.

**Before you start:** everything saved after the backup is lost, including loans and items added since then. If unsure, [back up the current database](#back-up-the-database) first.

1. Stop the app, so nobody changes data during the restore:

   ```sh
   docker compose -f docker-compose.prod.yml stop app
   ```

2. Copy the backup file into the database container:

   ```sh
   docker compose -f docker-compose.prod.yml cp ./managing-furniture-YYYY-MM-DD.dump db:/tmp/restore.dump
   ```

3. Restore it. This replaces the current tables with the ones in the backup:

   ```sh
   docker compose -f docker-compose.prod.yml exec db pg_restore -U mf -d managing_furniture --clean --if-exists --no-owner /tmp/restore.dump
   ```

4. Delete the copy inside the container and start the app again:

   ```sh
   docker compose -f docker-compose.prod.yml exec db rm /tmp/restore.dump
   docker compose -f docker-compose.prod.yml up -d
   ```

**Expected result:** after one minute both containers are `healthy`, and the app shows the data from the backup. If the backup is from an older version, the app updates the database structure when it starts.

**If it fails:** if `pg_restore` prints errors, run `docker compose -f docker-compose.prod.yml logs db` and check that the file is a backup made with the commands above (`--format=custom`).

## Change the database password

**Purpose:** give the database a new password.

**Before you start:** the database keeps the password it got on its first start. Changing only `POSTGRES_PASSWORD` in `.env` does not change it: the app then cannot connect and keeps restarting. Change it in the database first, then in `.env`.

1. Create a new password (letters and digits only):

   ```sh
   openssl rand -hex 24
   ```

2. Set it in the database. Replace `NEW_PASSWORD` with the new password:

   ```sh
   docker compose -f docker-compose.prod.yml exec db psql -U mf -d managing_furniture -c "ALTER USER mf PASSWORD 'NEW_PASSWORD';"
   ```

3. Put the same password in `.env` as `POSTGRES_PASSWORD`.
4. Restart the app with the new value:

   ```sh
   docker compose -f docker-compose.prod.yml up -d
   ```

**Expected result:** after one minute both containers are `healthy`.

**If it fails:** if the app keeps restarting, the two passwords differ. Put the old password back in `.env`, run step 4, and start again from step 1.

## If something goes wrong

First, look at the state and the logs:

```sh
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs app
docker compose -f docker-compose.prod.yml logs db
```

The logs never show login codes, passwords or email contents.

| What you see                                                              | What to do                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app` is `unhealthy` or keeps restarting                                  | Read `logs app`. `Invalid environment variables` lists what to fix in `.env`. A database error after changing `POSTGRES_PASSWORD` means the database still has the old password: see [Change the database password](#change-the-database-password).                                                                                                                                                                                                                            |
| Nobody gets login codes or other emails                                   | Check `MAIL_TRANSPORT=smtp` and the `SMTP_…` values. Look for mail errors in `logs app`. Restart after changing `.env`.                                                                                                                                                                                                                                                                                                                                                        |
| "Use your @metropolia.fi address" for a correct address                   | Check `ALLOWED_EMAIL_DOMAIN` in `.env`.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| The first admin was set to a wrong address                                | Changing `INITIAL_ADMIN_EMAIL` has no effect once an admin exists. Make the right person an admin in the database (replace the address), then that person deactivates the wrong user under Users: `docker compose -f docker-compose.prod.yml exec db psql -U mf -d managing_furniture -c "UPDATE \"User\" SET role = 'ADMIN', active = true WHERE email = 'right.person@metropolia.fi';"` If the right person has never logged in, they log in once first, so the user exists. |
| The camera does not open on a phone                                       | The app must be opened over `https://`. In the phone's browser settings, allow camera access for the site.                                                                                                                                                                                                                                                                                                                                                                     |
| A scanned label opens a wrong or old address                              | `BASE_URL` was changed after the labels were printed. Print the item and room labels again.                                                                                                                                                                                                                                                                                                                                                                                    |
| Reminder or "not yet returned" emails come twice, or the app works slowly | Run only one `app` container. The email job runs inside the app, every 5 minutes.                                                                                                                                                                                                                                                                                                                                                                                              |
| Everything else                                                           | Restart both containers: `docker compose -f docker-compose.prod.yml restart`. If the problem stays, report it as an [issue in the GitHub repository](https://github.com/kajithebe/managing-furniture/issues) with the steps and the error from the logs (remove any personal data).                                                                                                                                                                                            |

## Known limitations

- **One app container only.** The reminder and "not yet returned" emails are sent by a job inside the app. Do not run more than one `app` container.
- **One HTTPS proxy.** The app trusts exactly one proxy in front of it for the client address. With more proxies in a row, login attempts are limited per proxy address instead of per user.
- **`BASE_URL` is printed on the labels.** Changing the address later means printing every label again.
- **No automatic backups.** Back up with the commands in [Back up the database](#back-up-the-database), scheduled with your server's own tools if needed.
- **The healthcheck checks only the app.** `healthy` means the app answers; the database has its own healthcheck in `docker compose ps`.
- **Login needs working email.** Users log in only with a one-time code sent by email; there are no passwords and no Metropolia single sign-on.
- **The build needs internet access** to download Node.js packages and Docker images.
- **The server size is an estimate.** The app has not been measured under load.
