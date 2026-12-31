# CrowdFundIt

[Live website](https://crowd-fundit.vercel.app) · [Workflows](docs/workflows.md) · [Deployment guide](docs/deployment.md)

CrowdFundIt is a crowdfunding application built with React, TypeScript, Express and MongoDB. Creators submit campaigns for review, donors follow causes, and an administrator reviews supporting documents before publication.

**Payments are disabled on the hosted site.** Local practice mode supports simulated contributions. Use fictional documents for testing.

## What you can do

| Role | Features |
| --- | --- |
| Donor | Explore and save campaigns, track contributions, export records and follow updates |
| Creator | Draft campaigns, upload evidence, respond to feedback and support other campaigns |
| Administrator | Review documents, moderate submissions and inspect account activity |

The app supports password sign-in, Google sign-in and one-time codes by email or SMS. Available options depend on the server configuration.

## Explore the app

[Product tour](https://crowd-fundit.vercel.app/product-tour) · [Explore campaigns](https://crowd-fundit.vercel.app/explore) · [Reading room example](https://crowd-fundit.vercel.app/campaign/reading-room) · [Sign in](https://crowd-fundit.vercel.app/login) · [Create an account](https://crowd-fundit.vercel.app/signup)

The product tour and sample campaigns use fictional data. You can view them without an account. Samples are excluded from live totals and cannot receive donations.

### Dashboard previews

Select a screenshot to see the corresponding tour screen. Live dashboards require the appropriate account role.

| [Creator](https://crowd-fundit.vercel.app/creator-dashboard) | [Donor](https://crowd-fundit.vercel.app/donor-dashboard) | [Admin](https://crowd-fundit.vercel.app/admin-dashboard) |
| --- | --- | --- |
| [![Creator overview](public/tour/creator.png)](https://crowd-fundit.vercel.app/product-tour?view=creator) | [![Donor overview](public/tour/donor.png)](https://crowd-fundit.vercel.app/product-tour?view=donor) | [![Admin overview](public/tour/admin.png)](https://crowd-fundit.vercel.app/product-tour?view=admin) |

[Create a campaign](https://crowd-fundit.vercel.app/create-campaign) · [Admin sign-in](https://crowd-fundit.vercel.app/admin) · [Privacy](https://crowd-fundit.vercel.app/privacy) · [Terms](https://crowd-fundit.vercel.app/terms)

## Run a local demo

Use Node.js 22.13 or newer in the Node 22 series and npm. From the repository root, install both sets of dependencies.

```sh
npm ci
npm ci --prefix backend
```

Start the API in the first terminal.

```sh
npm run demo --prefix backend
```

Once the practice database is ready, start the frontend in a second terminal.

```sh
npm run demo
```

Open [the local site](http://localhost:5175). The first run downloads a MongoDB binary. The practice database persists outside the repository and includes a sample campaign. It does not connect to Atlas.

To try the review workflow, run `npm run setup-admin --prefix backend` and open [the admin sign-in page](http://localhost:5175/admin). Use fictional accounts and files. Practice codes appear on screen unless real delivery is explicitly enabled.

## Development checks

Run these commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run lint` | Check frontend code style and React rules |
| `npm run typecheck` | Validate TypeScript |
| `npm test --prefix backend` | Test the API against isolated MongoDB instances |
| `npm run test:verification-ui --prefix backend` | Test creator, admin and donor workflows in Chrome |
| `npm run build -- --mode hosted` | Build the frontend for the same-origin Vercel API |
| `npm run build -- --mode showcase` | Build the public screenshot tour with fictional data |

## Repository layout

| Path | Contents |
| --- | --- |
| `src/` | React pages, components, contexts and API clients |
| `api/server.js` | Vercel entry point and readiness checks |
| `backend/` | Express API, Mongoose models, setup scripts and integration tests |
| `public/tour/` | Screenshots for showcase mode |
| `docs/` | Deployment, storage and review workflows |

Keep credentials in ignored environment files or your hosting provider’s secret settings. Only public values belong in frontend variables.
