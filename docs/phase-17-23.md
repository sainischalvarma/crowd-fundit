# CrowdFundIt release notes for phases 17–23

Keep contributions in practice mode. Use the existing Vercel origin. Set service credentials only on the server or scheduled worker. Never prefix secrets with VITE_ or put them into a client build.

## Application checks

- Visit /start as a first-time supporter and creator. Check /about, /help and /status on a narrow screen, with dark mode and keyboard navigation. Status checks are point-in-time observations of the API and directory.
- Switch between English, Hindi and Telugu. Authentication and dashboard navigation have additional translations. Some forms, moderation tools and policies remain in English.
- Review suspicious copy, image matches, image detail warnings, verification history and location evidence manually. A match can have a legitimate explanation. These checks cannot establish document authenticity.
- Use two fictional users to check private follow-ups, blocking, reports and moderation. Review active devices in Security. Open /inbox after reconnecting.

## Optional services

| Service | Configuration and operating limits |
| --- | --- |
| Creator assistant | Set ASSISTANT_ENABLED=true, OPENAI_API_KEY and OPENAI_MODEL for a model supporting the Responses API. The creator must consent before submitting 20–6,000 characters. Use public story copy only. The request sets store=false. Review all amounts, dates and translations before applying. Disable the flag and restart to stop cloud requests. |
| Push | Set PUSH_PUBLIC_KEY and PUSH_PRIVATE_KEY to a VAPID pair and PUSH_CONTACT to a valid contact URI. Test permission, opt-out and logout on HTTPS. Supported endpoints are Google FCM, Mozilla and Apple. Messages contain a generic update signal. |
| Weekly summaries | Run node backend/src/weekly.js once a week from a trusted scheduler with WEEKLY_ENABLED=true and the regular database and direct email configuration. Only verified, opted-in accounts with relevant activity qualify. The worker reserves a dispatch per account per UTC week before sending. Inspect failed reservations against provider logs before any manual retry. A rerun skips reserved entries. |
| Thumbnails | THUMBNAIL_REDIS_URL uses rediss:// with a 300-second entry lifetime. THUMBNAIL_BUCKET and AWS_REGION enable S3. Grant the runtime read and write access only to campaign-cards/v1/ in a private bucket. Configure lifecycle expiry for stale images. The app checks visibility before serving a thumbnail. Private evidence stays in encrypted database storage. |

Remove optional settings and restart to return to local rendering and in-app updates. Verify backup scheduling and restore procedures in [release operations](release-operations.md). Test providers separately in staging before enabling production traffic. Arrange an independent security assessment before handling real funds.

## Regression checks

Follow the [release checklist](release-operations.md#release-checklist) for builds and browser tests. Run npm run test:load --prefix backend for 1,000 local visits at concurrency 40. Each visit requests configuration and one campaign page against a temporary database. This measures the local read path only. It excludes hosted cold starts, authentication, document uploads and provider latency.
