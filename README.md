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

## Run locally

Prerequisites: Node.js with npm (Node 20 or newer recommended) and a running local MongoDB service.

### 1. Configure the environment

The repository intentionally excludes real environment files. In PowerShell from the project root:

```powershell
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
```

On macOS/Linux, use `cp .env.example .env` and `cp backend/.env.example backend/.env`.

The sample configuration points to a local database named `crowdfundit_dev` and API port 5000. Do not put API keys or private credentials in Vite frontend environment variables, documentation or source files.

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
