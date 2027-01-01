# Release operations for Phases 10–16

## What runs locally

The interface selector covers main navigation, landing page copy and key directory controls in English, Telugu and Hindi. Account forms, owner tools, policy text and some headings remain in English. A browser preference applies on the current device.

In the story editor, coverage is the fraction of four topics identified by the local classifier. It is neither a fraud rating nor a guarantee of success. For you uses local TF-IDF vectors from viewed and saved campaigns. Financial claims trigger manual review signals. No signal automatically restricts a campaign.

The browser supplies the optional language models. Rewriting falls back to an outline of original sentences if the English model is unavailable. Translation begins only on request. Verify amounts, dates, consent and accuracy before using generated text. The report and first/latest photos contain only approved journal updates. Pending updates expire after seven days. Private attachments are removed on a decision. Expired records may remain briefly until MongoDB processes the TTL index.

## Release checklist

1. Run npm ci in the project root and backend. Run npm run typecheck, npm run lint, and npm test --prefix backend.
2. Run npm run build -- --mode hosted followed by npm run build -- --mode showcase. From the root run node --test backend/tests/offline.test.mjs, node --test backend/tests/passkeys-ui.js and npm run test:verification-ui --prefix backend. Chrome and temporary local MongoDB instances are required.
3. Choose the permanent HTTPS domain before enrolling production passkeys. Put the canonical origin first in FRONTEND_ORIGIN and retain only intended origins. Register the origin in Google OAuth, update the sitemap URL in public/robots.txt and the uptime workflow, and verify the domain with the hosting and email providers. Do not transfer credentials into the client bundle.
4. Verify the public sitemap at /api/sitemap.xml and the link preview at /api/share/{campaign ID} for a published fundraiser. Private campaigns must return 404. Invite links count successful new registrations from the same browser within a day. They grant no privileges or financial benefits.
5. Run an independent security and privacy review before accepting real money. Keep contributions disabled. The release workflow checks that state explicitly.

## Operations

The owner can see API error groups and stale support cases in System health. Server errors are grouped by hour, response status and a predefined area. The dashboard shows up to 40 groups from the last 24 hours. The records expire after 14 days. Request bodies, tokens and contact details are excluded. Database outages can prevent incident records from being written. Check deployment logs and the external availability workflow as well.

After the workflow is published on the default branch, GitHub Actions runs production checks on its schedule and on successful Production deployment events. Enable workflow failure notifications for the responsible operator. A failed probe should trigger checks of the last deployment, service readiness and database connectivity. Roll back a broken release and verify login, campaign discovery and authorization again. The workflow does not automatically change production.

## Encrypted archives

Use a dedicated host outside the web deployment. Store credentials in the host's secret manager. Set BACKUP_SOURCE_URI to a dedicated read-only URI naming the application database, ARCHIVE_KEY_HEX to an independent 32-byte random key encoded as hex, and ARCHIVE_DIRECTORY to an absolute path on restricted persistent storage outside the project. Keep an independent protected copy of the key and any application encryption keys needed for recovery.

Run node backend/src/dailyBackup.js under supervision for an immediate snapshot followed by daily snapshots. Alert on a nonzero exit and on missing or stale archives. Configure storage retention and deletion separately. Treat every archive as sensitive, including historical documents and deleted account data. Never commit, upload to the frontend or attach archives to support tickets.

For a one-time snapshot set ARCHIVE_PATH to a fresh .cfi path and run node backend/src/archive.js backup. A partial file from an interrupted job is unusable. Validate recovery before retiring previous archives.

To rehearse recovery, set DRILL_URI to a separate empty database whose name starts with crowdfundit_restore_ and run node backend/src/archive.js drill with the archive path and same key. The drill reads the archive into memory. Provision adequate memory and test representative sizes. Sessions, temporary challenges, counters and transient monitoring data are excluded. Rebuild indexes from application models, reconcile deletions and expiry, check record counts and media, and test authentication in isolation. Never point production traffic to a drill database. This logical archive is not point-in-time recovery.
