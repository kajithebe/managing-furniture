# Managing Furniture

A web app for tracking furniture across Metropolia campuses. Every item has a QR code: students scan it with their phone to borrow furniture for another room, moderators approve requests and follow up on items that are not yet returned, and admins manage locations, categories, users and settings.

Built by a four-person student team for Metropolia University of Applied Sciences (Multidisciplinary Innovation Project, autumn 2026).

## Main features

- Login with an **@metropolia.fi** email and a one-time code (no passwords)
- Borrow several items in one request, with one until-time
- Automatic approval by category (e.g. chairs and stools); other items are approved by a moderator
- Return by scanning the home room's QR code, then each item
- Reminder emails before the due time, and "not yet returned" emails after it
- Item management with bulk add, asset codes and printable QR labels
- Moderator dashboard and reports with CSV export

## Tech stack

| Part      | Choice                                     |
| --------- | ------------------------------------------ |
| Frontend  | React 18, Vite, Tailwind CSS, React Router |
| Backend   | Node.js 24, Express, Prisma ORM            |
| Database  | PostgreSQL 16                              |
| Local dev | Docker Compose: PostgreSQL + Mailpit       |
| Delivery  | Docker image + `docker-compose.prod.yml`   |

## Repository layout

```
managing-furniture/
├── client/   React frontend
├── server/   Express API, Prisma schema, background jobs
└── docs/     Install guide and user guides (docs/guides/)
```

## User guides

How to use the app, per role:

- [Student guide](docs/guides/STUDENT.md): borrowing and returning furniture
- [Moderator guide](docs/guides/MODERATOR.md): dashboard, requests, not yet returned, items, labels, reports
- [Admin guide](docs/guides/ADMIN.md): settings, asset codes, users

Start from the [guides index](docs/guides/README.md), which also explains logging in.

## Run it locally

Requirements: Node.js 24 (see `.nvmrc`), Docker Desktop, Git.

1. Clone the repository and switch to `dev`:

   ```bash
   git clone https://github.com/kajithebe/managing-furniture.git
   cd managing-furniture
   git switch dev
   ```

2. Copy `.env.example` to `.env` in the repository root. The example values work for local development.
   Set `INITIAL_ADMIN_EMAIL` to your own @metropolia.fi address, so you become the first admin.

   ```bash
   cp .env.example .env
   ```

3. Start PostgreSQL and Mailpit (Docker Desktop must be running):

   ```bash
   docker compose up -d
   ```

4. Start the server (http://localhost:3000). The first time, create the tables and add the seed data;
   `db:seed:demo` also adds demo rooms and items:

   ```bash
   cd server
   npm install
   npm run db:migrate
   npm run db:seed:demo
   npm run dev
   ```

5. In a second terminal, start the client:

   ```bash
   cd client
   npm install
   npm run dev
   ```

6. Open http://localhost:5173 and log in with your @metropolia.fi address. No real email is sent locally:
   the login code arrives in Mailpit at http://localhost:8025.

After pulling new code, run `npm install` and `npm run db:migrate` in `server/` again, and `npm install` in `client/`.

Server tests: `npm test` in `server/`. Lint: `npm run lint` in `server/` or `client/`.

## Install on a server

To run the app on a server (for example at Metropolia), follow the [install guide](docs/INSTALL.md): requirements, installation with Docker, settings, updates, backups and troubleshooting.

## How we work

Branches, commits, pull requests and the pre-merge checklist are described in [CONTRIBUTING.md](CONTRIBUTING.md).

## Team

- Kaji Thebe
- Miraj Shrestha
- Abhinav Gautam
- Md Allam
