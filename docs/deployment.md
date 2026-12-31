# Deployment and configuration

## Hosted API

The Vercel function in `api/server.js` serves the same-origin `/api` routes. Set the exact HTTPS site origin in `FRONTEND_ORIGIN`, a dedicated production MongoDB replica set connection in `MONGODB_URI`, and a stable independent 32-byte hexadecimal `VERIFICATION_KEY_HEX` in production settings. Use a database user with readWrite scoped to the application database. Configure the owner and identity provider variables described in backend/.env.example. Keep server credentials out of VITE variables and source control.

Deploy without `CROWDFUNDIT_LIVE` first. Check `/api/health/live` for function availability and `/api/health/ready` for database and index initialization. When ready, set `CROWDFUNDIT_LIVE=true` and redeploy. This activates both hosted mode and API access. Verify sign-in, session cookies, dashboard access, provider delivery and document handling. The hosted frontend caps combined attachments at 4 MB. Contributions remain disabled.

For a rollback, remove the live flag and redeploy. Do not replace the document encryption key while pending files depend on it.

## Public Vercel preview

With the live flag unset, Vercel builds the frontend with `npm run build -- --mode showcase`. This public version uses a fictional campaign and a screenshot tour under `/product-tour`. Sign-in, uploads and payments are disabled. The local demo remains separate. Keep all credentials, practice data and private submissions out of Git and Vercel uploads.

## Standalone API checks

The normal API disables all payments. Only the isolated practice backend accepts simulated amounts. No live provider, webhook verification or payouts are configured. In production set NODE_ENV=production and FRONTEND_ORIGIN to the exact HTTPS frontend origin. The API checks collection reads and model initialization before listening. GET /health/live reports process liveness and GET /health/ready checks collection access. Readiness does not guarantee write privileges. Verify writes in staging before release.

The login and registration limiter is per process. Use a shared limiter for multiple instances. Configure a trusted reverse proxy explicitly before relying on per-client addresses behind a proxy. No public admin signup is provided.

## Sign-in configuration

Practice mode displays simulated codes by default. LOCAL_LIVE_EMAIL and LOCAL_LIVE_SMS enable real messages for the corresponding configured channel when set to true. Real sends consume provider allowances. The regular API never returns simulated codes.

- Choose **Email OTP** or **Phone OTP** on either account page. Select the country for local numbers or paste an international number with +. India is selected initially. Coverage depends on the provider and destination. After verification, new users choose Donor or Creator. Existing users retain their role.
- If you already have an email account, sign in first and open **Profile settings → Link a phone for OTP login**. Registering a phone separately creates a separate profile. Existing accounts cannot be merged through this screen.
- Admins must use **Password**. Password login remains an independent sign-in method. These options do not implement mandatory two-factor authentication.

### Live deployment prerequisites

1. Configure a working MongoDB database and test in staging. User email and phone fields each use a unique sparse index. Older deployments with a non-sparse email_1 index need a reviewed index migration before starting this version. Check duplicates and nulls, take a backup and replace the old index under a maintenance plan. The app does not drop indexes. Challenges use an expiry index and sessions require write access.
2. Use a web client from [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). Register the exact frontend origin. Put GOOGLE_CLIENT_ID in backend/.env. The browser uses the public client ID, never a client secret. The backend checks the ID token and single-use nonce. Gmail and Workspace accounts with a verified address are supported. Other Google addresses should use email OTP.
3. Enable SMS with ENABLE_SMS_OTP=true and configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID for a six-digit Twilio Verify service. Set geographic permissions and spending controls before use.
4. For Brevo, set ENABLE_EMAIL_OTP=true, EMAIL_OTP_PROVIDER=brevo, BREVO_FROM and BREVO_API_KEY. Use a verified sender. The backend also supports SendGrid and the Twilio Verify email integration.
5. Run the normal API and frontend, using same-site HTTPS in production. Verify each enabled method with authorized test contacts before launch. Test codes expire after five minutes, with five attempts and a 60-second resend interval. Provider limits can be stricter. The normal API exposes enabled methods at GET /api/identity/options without returning secrets.

## Run locally

Prerequisites: Node.js with npm (use Node 22.13 or later in the Node 22 series) and MongoDB with replica set support for contribution transactions. A standalone MongoDB server cannot process these transactions.

### 1. Configure the environment

The repository intentionally excludes real environment files. For a fresh checkout, copy the templates from the root. Skip any file you already configured.

```powershell
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
```

On macOS/Linux, use `cp .env.example .env` and `cp backend/.env.example backend/.env`.

The API checks browser origins. Set FRONTEND_ORIGIN to a comma-separated list of exact origins if using different ports. Serve the deployed frontend and API on the same site with HTTPS for session cookies. The sample configuration points to a local database named `crowdfundit_dev` and API port 5000. Do not put API keys or private credentials in Vite frontend environment variables, documentation or source files.

### 2. Start the backend

In a terminal:

```bash
cd backend
npm ci
npm start
```

The API is available at http://localhost:5000.

Optional MongoDB diagnostic: from the backend directory, run `npm run test-db`.

### 3. Start the frontend

In a separate terminal, from the project root:

```bash
npm ci
npm run dev
```

Open the URL printed by Vite (normally http://localhost:5173).

## Local practice storage

The practice server uses a single MongoDB member on 127.0.0.1 port 27157. Start the backend with npm run demo and use the same command after a restart. MongoDB data lives in the .crowdfundit-practice/mongo directory beside the repository. The sibling .env.practice-key file is needed to read pending documents. Keep it private. If the key goes missing, restore it from a protected backup. The server refuses to generate a replacement over existing data.

Use only fictional records. The local database runs without MongoDB authentication and is intended for a private development computer. It has no cloud backup. For an offline backup, stop the backend cleanly before copying the database folder and protect the key separately. The seven-day evidence expiry and normal session expiry still apply. Previous temporary sessions are not imported. Automated tests use separate temporary folders.
