# Install guide: Managing Furniture

For administrators who install and run the app on a server. Last verified with v1.0 · Report problems as an [issue in the GitHub repository](https://github.com/kajithebe/managing-furniture/issues).

## Contents

- [Requirements](#requirements)
- [Install the app](#install-the-app)
- [Environment variable reference](#environment-variable-reference)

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

| Variable               | Required | Default | Example                          | What it does                                                                                                                                                                 |
| ---------------------- | -------- | ------- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SESSION_SECRET`       | yes      | –       | output of `openssl rand -hex 32` | Signs the login cookie. At least 32 characters. Changing it logs everyone out.                                                                                               |
| `ALLOWED_EMAIL_DOMAIN` | yes      | –       | `metropolia.fi`                  | Only email addresses ending with `@` and this domain can log in. Without the `@`.                                                                                            |
| `INITIAL_ADMIN_EMAIL`  | yes      | –       | `first.admin@metropolia.fi`      | This user becomes an admin on the first start (or first login). Must end with `@` + `ALLOWED_EMAIL_DOMAIN`. Other admins are added later in the app.                         |
| `OTP_DELIVERY`         | no       | `email` | `email`                          | How the one-time login code is delivered. Keep `email`. `screen` shows the code on the page and is for demos only; the app refuses to start with it on a Metropolia address. |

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
