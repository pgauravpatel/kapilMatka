# Kapil-Matka Backend

Node.js, Express, MongoDB and Mongoose backend for Kapil-Matka.

## Setup

Use Node.js 20 or newer.

```bash
cd server
npm install
cp .env.example .env
npm run dev
```

MongoDB must be available at `MONGODB_URI`. The API runs at `http://localhost:5000` by default. The live result watcher fetches the `.lv-mc` section from `https://dpbossresults.net/` on startup and then at `LIVE_RESULT_POLL_INTERVAL_MS` (default `60000`). It persists the most recent snapshot in MongoDB and serves it from `GET /api/results/live`.

Set `LIVE_RESULT_POLL_INTERVAL_MS` in the server `.env` file to configure the fetch interval in milliseconds, for example `30000` for every 30 seconds. The homepage polls the local API at the same configured interval and renders all source entries; chart links are provided when a source market matches a configured market.

## Scripts

- `npm run build` — sync market charts; deployment builds must provide `MONGODB_URI`
- `npm run seed` — sync market/chart history, then fetch the current DPBoss weekly charts
- `npm run seed:weekly-charts` — fetch the current DPBoss weekly charts without running the full market/chart history sync
- `npm run dev` — development server with Nodemon
- `npm start` — production-style server
- `npm test` — Vitest and Supertest tests
- `npm run test:watch` — watch tests
- `npm run lint` — ESLint
- `npm run seed` — sync the 14 configured markets and their DPBoss chart history without deleting existing chart records, then fetch the current weekly DPBoss charts
- `npm run seed:weekly-charts` — fetch only the current weekly DPBoss charts for initial verification
- `npm run seed:free-game-sections` — import the existing hardcoded Free Open Close cards once; skips seeding if any cards already exist

The market-chart importer preserves existing market IDs, owner assignments,
and chart records. It updates or inserts fetched records and reports a failed
sync if any configured market cannot be parsed or saved. The importer validates
that DPBoss exposes all 14 configured market chart links before syncing.

The running server also launches `scripts/fetchMarketChart.js` every day at
8:00 AM `Asia/Kolkata`. Keep a single active server instance to avoid duplicate
scheduled imports.

Configure deployments to run `npm run build` from the `server` directory before
starting the server. This runs `scripts/fetchMarketChart.js` on each deployment
build and requires a reachable MongoDB instance during that build.

## Email setup

Set `EMAIL_PROVIDER` to `nodemailer` (the default) for Gmail SMTP or `resend`
for the Resend API. With Resend, set `RESEND_API_KEY` in the server environment.
The sender email saved in the Superadmin Email Configuration page is used as
`RESEND_FROM_EMAIL`; if that environment variable is also set, its value must
match the saved sender email. The API key is never stored in the database or
returned to the browser.

For Gmail SMTP, set `EMAIL_CREDENTIAL_ENCRYPTION_KEY` to a persistent 32-byte
key encoded as 64 hexadecimal characters before saving SMTP credentials.
Generate one with:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

In the Superadmin dashboard, open **Email Configuration**. For Gmail, use a
Google App Password and make the sender email match the SMTP username. Verify
the Gmail SMTP connection and sender mailbox, then enable the service. For
Resend, verify the API key and sender domain, send a test email, and verify
sender mailbox ownership before enabling the service. Keep the Gmail encryption
key stable across deploys; changing it makes the stored App Password unreadable.

### Email and password APIs

- `POST /api/auth/register` — request a registration code
- `POST /api/auth/register/verify` — verify the code and create the account
- `POST /api/auth/register/resend` — resend after the 60-second cooldown
- `POST /api/auth/password/forgot` — request a reset code (generic response)
- `POST /api/auth/password/forgot/verify` — verify code and receive a one-use reset token
- `POST /api/auth/password/forgot/resend` — resend a reset code
- `POST /api/auth/password/reset` — set a password using the reset token
- `GET /api/admin/email-configuration` and `PUT /api/admin/email-configuration` — Superadmin-only settings
- `POST /api/admin/email-configuration/test`
- `POST /api/admin/email-configuration/verify-smtp` — verifies Gmail SMTP or,
  when `EMAIL_PROVIDER=resend`, the Resend API key and sender-domain status
- `POST /api/admin/email-configuration/verify-sender` and `/verify-sender/confirm`

## Health

`GET /api/health`

```json
{"success":true,"message":"Kapil-Matka API is running","data":{"status":"healthy","database":"disconnected"}}
```

## Structure

The server is modularized with `config`, `models`, `routes`, `controllers`, `services`, `middleware`, `validators`, `integrations`, `workers`, `utils`, and `tests` directories.

## Roles and initial Superadmin

The supported roles are `user`, `expert`, `admin`, `superadmin`, and `marketOwner`. Public registration always creates a Normal User; role changes are available only through authenticated management APIs. Admin accounts can only be created by a Superadmin. Market Owner accounts are created alongside a market and are bound to that market.

Create the initial Superadmin explicitly after configuring the server `.env`. Set `SUPERADMIN_USERNAME`, `SUPERADMIN_EMAIL`, `SUPERADMIN_MOBILE`, and `SUPERADMIN_PASSWORD` in the process environment, then run:

```bash
npm run create:superadmin
```

The command refuses to create another Superadmin if one already exists and never stores or prints the password in plaintext. Do not put initial credentials in source control.

Admins and Superadmins manage users and markets at `/admin`. The Superadmin can create, edit, activate/deactivate, and delete Admin accounts. New markets are created together with a linked Market Owner login. Market Owners use `/market-owner` to publish validated open/close results; their market assignment is enforced for market, chart, and result APIs.
