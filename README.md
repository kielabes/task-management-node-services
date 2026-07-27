# Task Management — Node.js Services

Supplementary services for the Task Management & Analytics Platform: real-time
notifications, analytics/reporting, data export, and scheduled jobs. Works alongside
the companion [`task-management-laravel-api`](../task-management-laravel-api) repo,
which owns the database and core business logic.

## Stack

- Node.js 18+ / Express
- `jsonwebtoken` (validates JWTs issued by Laravel)
- `node-cron` for scheduled jobs
- `nodemailer` for email
- `fast-csv` / `xlsx` for exports
- `socket.io` (optional real-time layer)
- `winston` for logging

## How it fits together

- **Node validates, it doesn't issue, tokens.** Laravel issues JWTs at login;
  this service verifies them using the *same* `JWT_SECRET`, so both services trust
  the same token without talking to each other on every request.
- **User-scoped calls** (analytics, export) forward the caller's own bearer token to
  Laravel, so Laravel's authorization rules apply as the source of truth.
- **Background jobs** (cron) run without a logged-in user, so they log in as a
  seeded service account to call Laravel endpoints that require auth.
- **Laravel → Node calls** (e.g. queuing a notification) and **Node → Laravel internal
  calls** (e.g. archiving a task) are protected by a shared `X-Internal-Key` header —
  a separate secret from the JWT, since these aren't real user sessions.

## Local Setup

### 1. Prerequisites

- Node.js 18+
- The Laravel API running locally (see the companion repo)

### 2. Install & configure

```bash
npm install
cp .env.example .env
```

Edit `.env`:

```
PORT=3000
JWT_SECRET=<same value as Laravel's JWT_SECRET>
LARAVEL_API_URL=http://localhost:8000/api
LARAVEL_INTERNAL_KEY=<same value as Laravel's NODE_SERVICE_INTERNAL_KEY>
LARAVEL_SERVICE_EMAIL=admin@test.com
LARAVEL_SERVICE_PASSWORD=password123
FRONTEND_URL=http://localhost:5173
```

For local email testing, use a free [Mailtrap](https://mailtrap.io) inbox and put its
SMTP credentials in `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS`. Failed sends
are logged, not thrown, so the app works fine even without SMTP configured — you'll
just see "Failed to send email" in the logs.

### 3. Run it

```bash
npm run dev     # nodemon, auto-restarts on change
# or
npm start
```

The service is now available at `http://localhost:3000`. Cron jobs start
automatically with the server (see logs for confirmation).

## Running Tests

```bash
npm test
```

Covers the analytics calculation logic and the auth/internal-key middleware
(no network calls required — these are pure unit tests).

## Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/notifications/send` | `X-Internal-Key` | Called by Laravel to queue a notification email |
| GET | `/api/analytics/task-summary?team_id=` | JWT, admin/manager | Task totals + avg completion time |
| GET | `/api/analytics/team-productivity?team_id=` | JWT, admin/manager | Per-user task stats |
| GET | `/api/analytics/upcoming-deadlines?team_id=` | JWT, admin/manager | Tasks due in next 7 days, grouped |
| POST | `/api/export/tasks` | JWT | Export team tasks as CSV / JSON / XLSX |
| GET | `/health` | Public | Health check |

Analytics results are cached in-memory for 1 hour per team (see
`src/services/cache.js` — the interface is designed to be swapped for a real Redis
client without touching the routes).

## Scheduled Jobs

Defined in `src/jobs/`, registered in `src/jobs/index.js`:

| Job | Schedule | Purpose |
|---|---|---|
| Daily Digest | `0 8 * * *` (8 AM daily) | Emails each user their incomplete tasks |
| Deadline Reminder | `0 */2 * * *` (every 2h) | Emails assignees of tasks due within 24h |
| Task Cleanup | `0 0 * * *` (midnight daily) | Archives cancelled tasks older than 30 days |

The process handles `SIGTERM`/`SIGINT` for graceful shutdown (stops cron jobs, closes
the HTTP server, force-exits after a 10s timeout if something hangs).

## Deployment (Render)

1. Create a new **Web Service** on Render, connect this repo.
2. Build command: `npm install`
3. Start command: `npm start`
4. Set environment variables in the Render dashboard (mirror `.env.example`),
   pointing `LARAVEL_API_URL` at your deployed Laravel API's URL, and making sure
   `JWT_SECRET` / `LARAVEL_INTERNAL_KEY` match the Laravel service's values exactly.
5. Deploy. Live URL: `https://<your-app>.onrender.com/api/...`

## Live Deployment

- **Node.js Services:** _add your Render URL here after deploying_
- **Laravel API:** _add the companion repo's Render URL here_
