# CrowdFundIt

CrowdFundIt is a full-stack crowdfunding prototype for discovering and creating campaigns, recording contributions, and exploring creator, donor, and administrator workflows.

## Features

- Campaign discovery, filtering, creation, and progress tracking
- User registration and login with role-specific frontend dashboards
- Donor, creator, and admin views
- Campaign analytics, comments, and demonstration payment workflows
- MongoDB-backed campaign and user data through an Express API

The payment workflow is a simulation, not a live payment gateway. This is a portfolio/development project, not a production-ready financial service. Server-side authorization, payment verification, input validation and production security controls require further work before any real deployment.

## Technology

| Layer | Stack |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router |
| Backend | Node.js, Express, Mongoose, bcryptjs |
| Database | MongoDB |
| Tooling | npm, ESLint |

## Practice mode and tests

Run `npm ci` once in the project root and once in `backend`. Then open two terminals.

1. In `backend`, run `npm run demo`. Wait for the persistent practice database ready message.
2. In the project root, run `npm run demo` and open http://127.0.0.1:5175.

Practice mode starts a disk-backed local MongoDB replica set and an API on loopback port 5012. It ignores the configured Atlas database and includes one sample campaign. The first run downloads the MongoDB test binary, about 600 MB on Windows. Stopping the demo backend preserves practice records. Use fictitious accounts only. Run npm run setup-admin from backend to set your private practice login. Open /admin. Running setup again requires the current password and invalidates prior admin sessions.

### Publication workflow

Creators submit campaigns for review. Only active and completed campaigns appear publicly. Reviewers can publish a pending campaign or request changes with a note. A rejected campaign can be revised and resubmitted by its creator. Decisions are stored with the reviewer ID and time. Existing active records are still public and should be reviewed before migration.

### Deployment checks

The normal API disables all payments. Only the isolated practice backend accepts simulated amounts. No live provider, webhook verification or payouts are configured. In production set NODE_ENV=production and FRONTEND_ORIGIN to the exact HTTPS frontend origin. The API checks collection reads and model initialization before listening. GET /health/live reports process liveness and GET /health/ready checks collection access. Readiness does not guarantee write privileges. Verify writes in staging before release.

The login and registration limiter is per process. Use a shared limiter for multiple instances. Configure a trusted reverse proxy explicitly before relying on per-client addresses behind a proxy. No public admin signup is provided.

Run `npm test` in `backend` for isolated integration tests. Run `npm run lint`, `npx tsc --noEmit -p tsconfig.app.json` and `npm run build` in the root.

## Sign-in configuration

Practice mode shows a six-digit test code on the requesting screen. It does not send email or SMS, and possession of the address or phone is not checked. Use fictional data only. Never point this mode at a shared or live database. The regular API has no practice-code fallback.

- Choose **Email OTP** or **Phone OTP** on either account page. Select the country for local numbers or paste an international number with +. India is selected initially. Coverage depends on the provider and destination. After verification, new users choose Donor or Creator. Existing users retain their role.
- If you already have an email account, sign in first and open **Profile settings → Link a phone for OTP login**. Registering a phone separately creates a separate profile. Existing accounts cannot be merged through this screen.
- Admins must use **Password**. Password login remains an independent sign-in method. These options do not implement mandatory two-factor authentication.

### Live deployment prerequisites

1. Configure a working MongoDB database and test in staging. User email and phone fields each use a unique sparse index. Older deployments with a non-sparse email_1 index need a reviewed index migration before starting this version. Check duplicates and nulls, take a backup and replace the old index under a maintenance plan. The app does not drop indexes. Challenges use an expiry index and sessions require write access.
2. Use a web client from [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). Register the exact frontend origin. Put GOOGLE_CLIENT_ID in backend/.env. The browser uses the public client ID, never a client secret. The backend checks the ID token and single-use nonce. Gmail and Workspace accounts with a verified address are supported. Other Google addresses should use email OTP.
3. Configure a six-digit [Twilio Verify service](https://www.twilio.com/docs/verify/api/verification). Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID in backend/.env or a secret manager. Enable individual channels with ENABLE_SMS_OTP=true and ENABLE_EMAIL_OTP=true only after setup. Email needs the [SendGrid integration](https://www.twilio.com/docs/verify/email). For SMS, configure geographic permissions, spending controls and any required sender registration. Do not put tokens in VITE_ variables or in Git.
4. Run the normal API and frontend, using same-site HTTPS in production. Verify each enabled method with authorized test contacts before launch. Test codes expire after five minutes, with five attempts and a 60-second resend interval. Provider limits can be stricter. The normal API exposes enabled methods at GET /api/identity/options without returning secrets.

## Run locally

Prerequisites: Node.js with npm (Node 20 or newer recommended) and MongoDB with replica set support for contribution transactions. A standalone MongoDB server cannot process these transactions.

### 1. Configure the environment

The repository intentionally excludes real environment files. In PowerShell from the project root:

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

### 4. Optional sample data

Only for a **fresh, disposable local development database**, run `npm run seed` from the backend folder. The existing seeder clears collections before inserting sample data. Never run it against a database that contains real or important information. Demo credentials must not be used in an Internet-facing installation.

## Build

```bash
npm run build
npm run preview
```

The frontend build is written to `dist/`. The API must be running separately for backend-connected features to work. Configure `VITE_API_URL` before building for any deployed environment. SPA routing configuration is retained for Vercel and Netlify, but neither frontend host automatically runs the Express backend.

## Project structure

```text
backend/              Express routes, MongoDB models, development seed/test scripts
public/               Static files and SPA routing fallback
src/
  components/         Application UI and minimal shared toast/tooltip primitives
  contexts/           Authentication and campaign state
  data/               Demonstration data
  hooks/              React hooks
  pages/              Campaign, account, analytics and dashboard pages
  services/           API and application service modules
  utils/              Shared application helpers
.env.example          Frontend configuration template
backend/.env.example  Local backend configuration template
```

The project uses npm and separate frontend/backend lockfiles. Keep the original environment values only in local ignored files or a deployment provider's private environment settings.

## Creator document review

Open **Creator dashboard → Verification**. Submit one to three fictional PDF, PNG or JPEG files in practice mode. Each file must be at most 3 MiB. PDFs must be readable, non-interactive and at most 12 pages. The server normalizes images to JPEG and removes original filenames. An administrator can review pending submissions in **Admin dashboard → Creator reviews**. Requesting changes requires a note. A new submission gets a new revision ID. Approval is separate from campaign publication and adds a badge only to campaigns matching the reviewed creator ID and display name.

Documents are encrypted with AES-256-GCM before storage in MongoDB. Practice mode derives separate document keys from a local key file that survives restarts. The regular API disables this workflow until VERIFICATION_KEY_HEX is configured with 32 random bytes encoded as 64 hex characters, stored outside Git. Keep the same key across instances and restarts while files are pending. Store keys separately from database backups. No public file URLs are generated. File access checks the administrator session on each download.

The app clears file bytes from the active record after a decision. Undecided records become inaccessible after seven days and MongoDB removes them asynchronously via TTL. Reviewer IDs, timestamps, decisions and feedback remain on decided records. Copies already downloaded by reviewers and database backups are separate. This is a manual document review, not identity proofing by a third party. Before accepting real IDs, add malware scanning, a managed key rotation plan, reviewer access auditing, privacy review and a policy for backups, reviewer downloads and decision history.

### Owner access

Open `/admin` for the owner sign-in form. The practice command `npm run setup-admin` in the backend folder stores the email and bcrypt hash in the ignored file `backend/.env.owner.local`. Use a dedicated email and a unique practice password. The credentials persist across restarts. Only people trusted to administer this installation should have filesystem access.

For a non-demo installation configure `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` (bcrypt) through the server secret manager. The practice credentials are ignored. Leave these unset to disable admin login. Existing donor and creator accounts cannot be promoted by signing in here. The dashboard recognizes one owner, so sharing the password gives the recipient full control and records their decisions under the same identity.

### Creator workspace

Use a creator account at /creator-dashboard. Fundraising shows incoming contributions across the signed-in creator's campaigns. My donations shows personal contributions to other creators. Demo records do not represent payments. Browser drafts store text and reward details on one device and omit photos. Use fictional documents in practice mode. Campaign publication requires manual document approval matching the campaign creator and display name. This does not establish automated identity or campaign evidence verification.

### Donor workspace

At /donor-dashboard, use My donations or My impact to search and export records by UTC year and month. Notifications show thank-you notes, completed campaigns and saved campaigns ending within seven days. Saved campaigns and the default name visibility setting are browser-local. Settings also lets a donor sign out other devices or explicitly switch to creator access, keeping the account ID and donor workspace. Practice downloads are simulated records only.

### Campaign evidence

The last creation step collects a public city and region, private address and beneficiary information, a supporting photo and one or two supporting documents. Public cover images and story text remain public after approval. Use only fictional material in practice mode. Never put private IDs into campaign content.

Evidence is uploaded separately after the campaign is saved. If the upload fails or expires, open My campaigns and submit fresh evidence. Campaigns without current evidence stay private and outside the review queue. The admin reviews the current evidence revision and creator approval before publication. A decision removes the private evidence in the same database transaction. Undecided evidence becomes inaccessible after seven days and MongoDB removes expired records asynchronously. Reviewer downloads are outside this lifecycle.

Normal deployments need a MongoDB replica set with access to the campaignevidence collection and a persistent VERIFICATION_KEY_HEX. This is manual review of submitted information, without external location validation, automatic KYC or malware scanning.

### Campaign screening

Use Check location on the last campaign step to preview the offline directory and postal-format checks. The API repeats the checks on upload. The country-state-city directory and validator rules do not establish street address validity, postal coverage or residency. Directory gaps, alternate spellings and unsupported countries require human review.

Open Review queue and select Review private evidence. The reviewer sees matching normalized titles, matching longer stories (60 normalized characters or more), duplicate files within the submission, and matching files across unexpired pending evidence. Text comparison covers submissions indexed by this version of the API. File comparison uses keyed fingerprints of normalized uploads, deleted alongside the evidence. It does not identify visually similar edits. Each matching query returns up to ten candidate campaigns.

Flags need explicit acknowledgement before approval, and a changed screening result requires a fresh review. A match alone does not reject a campaign. No street addresses are sent to an external service.

### In-app notifications

Open the bell after signing in. The inbox shows up to 50 recent updates from the account's current activity and refreshes every 30 seconds while the app is open. The admin inbox lists outstanding review requests. These disappear after review or expiry. The donor and creator inboxes include giving updates, and creators also see fundraising and verification events. Marking messages as read or unread updates the signed-in account. Saved campaign reminders are device-local and separate from the unread count. This feature does not send email, SMS or browser push messages.

### Local practice storage

The practice server uses a single MongoDB member on 127.0.0.1 port 27157. Start the backend with npm run demo and use the same command after a restart. MongoDB data lives in the .crowdfundit-practice/mongo directory beside the repository. The sibling .env.practice-key file is needed to read pending documents. Keep it private. If the key goes missing, restore it from a protected backup. The server refuses to generate a replacement over existing data.

Use only fictional records. The local database runs without MongoDB authentication and is intended for a private development computer. It has no cloud backup. For an offline backup, stop the backend cleanly before copying the database folder and protect the key separately. The seven-day evidence expiry and normal session expiry still apply. Previous temporary sessions are not imported. Automated tests use separate temporary folders.

## Public Vercel preview

Vercel builds the frontend with `npm run build -- --mode showcase`. This public version uses a fictional campaign and a screenshot tour under `/product-tour`. Sign-in, uploads and payments are disabled. The local demo remains separate. Keep all credentials, practice data and private submissions out of Git and Vercel uploads.

## Hosted API

The Vercel function in `api/server.js` serves the same-origin `/api` routes. Set the exact HTTPS site origin in `FRONTEND_ORIGIN`, a dedicated production MongoDB replica set connection in `MONGODB_URI`, and a stable independent 32-byte hexadecimal `VERIFICATION_KEY_HEX` in production settings. Use a database user with readWrite scoped to the application database. Configure the owner and identity provider variables described in backend/.env.example. Keep server credentials out of VITE variables and source control.

Deploy without `CROWDFUNDIT_LIVE` first. Check `/api/health/live` for function availability and `/api/health/ready` for database and index initialization. When ready, set `CROWDFUNDIT_LIVE=true` and redeploy. This activates both hosted mode and API access. Verify sign-in, session cookies, dashboard access, provider delivery and document handling. The hosted frontend caps combined attachments at 4 MB. Contributions remain disabled.

For a rollback, remove the live flag and redeploy. Do not replace the document encryption key while pending files depend on it.
