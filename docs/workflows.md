# Campaign and account workflows

## Publication workflow

Creators submit campaigns for review. Only active and completed campaigns appear publicly. Reviewers can publish a pending campaign or request changes with a note. A rejected campaign can be revised and resubmitted by its creator. Decisions are stored with the reviewer ID and time. Existing active records are still public and should be reviewed before migration.

## Creator document review

Open **Creator dashboard → Verification**. Submit one to three fictional PDF, PNG or JPEG files in practice mode. Each file must be at most 3 MiB. PDFs must be readable, non-interactive and at most 12 pages. The server normalizes images to JPEG and removes original filenames. An administrator can review pending submissions in **Admin dashboard → Creator reviews**. Requesting changes requires a note. A new submission gets a new revision ID. Approval is separate from campaign publication and adds a badge only to campaigns matching the reviewed creator ID and display name.

Documents are encrypted with AES-256-GCM before storage in MongoDB. Practice mode derives separate document keys from a local key file that survives restarts. The regular API disables this workflow until VERIFICATION_KEY_HEX is configured with 32 random bytes encoded as 64 hex characters, stored outside Git. Keep the same key across instances and restarts while files are pending. Store keys separately from database backups. No public file URLs are generated. File access checks the administrator session on each download.

The app clears file bytes from the active record after a decision. Undecided records become inaccessible after seven days and MongoDB removes them asynchronously via TTL. Reviewer IDs, timestamps, decisions and feedback remain on decided records. Copies already downloaded by reviewers and database backups are separate. This is a manual document review, not identity proofing by a third party. Before accepting real IDs, add malware scanning, a managed key rotation plan, reviewer access auditing, privacy review and a policy for backups, reviewer downloads and decision history.

### Owner access

Open `/admin` for the owner sign-in form. The practice command `npm run setup-admin` in the backend folder stores the email and bcrypt hash in the ignored file `backend/.env.owner.local`. Use a dedicated email and a unique practice password. The credentials persist across restarts. Only people trusted to administer this installation should have filesystem access.

For a non-demo installation configure `ADMIN_EMAIL` and `ADMIN_PASSWORD_HASH` (bcrypt) through the server secret manager. The practice credentials are ignored. Leave these unset to disable admin login. Existing donor and creator accounts cannot be promoted by signing in here. The dashboard recognizes one owner. Keep the password, authenticator setup key and backup codes private.

## Account security

Open the profile avatar and choose **Account security** or visit `/security`. Sign out a particular device or end every session, including this browser. Password changes, resets and changes to the owner's second factor invalidate existing sessions. New passwords require at least 15 characters and at most 72 UTF-8 bytes. Existing passwords still work.

For owner 2FA, sign in through `/admin`, then choose **Set up authenticator** in Account security. Confirm your password, scan the QR code privately and save the eight single-use recovery codes before verifying a fresh six-digit code. Setup expires in ten minutes. After activation, wait for a new code before signing back in. A recovery code replaces the authenticator code for one operation. If you lose your phone, use one recovery code to sign in and another to disable the factor before enrolling again. Keep at least two available. The owner password stays under server-side management. Email recovery cannot reset it.

Encrypted authenticator secrets depend on a dedicated key derived from VERIFICATION_KEY_HEX or the persistent practice key. Back up the master key securely and migrate enrolled factors before rotating it. A lost key or lost device without backup codes may require operator recovery.

For a personal password account, choose **Password → Forgot password?** on the login page. The reset proof is email-only, expires after five minutes and allows five attempts. Passwordless users keep their existing login method. In practice mode use only fictional data with simulated providers.

Security history includes the most recent 30 events in approximately 30 days. Changes to the browser family, operating system or network since the last login can trigger an alert, including legitimate changes. Three failed password attempts in a fixed 15-minute window also trigger an alert. Alerts appear in the inbox. Direct Brevo or SendGrid email delivery is best effort outside practice mode, capped at five per hour per user. MongoDB counters limit delivery requests across instances to five per destination and fifteen per network per fixed 15-minute window. Local instance limits and provider quotas may apply sooner.

### Creator workspace

Use a creator account at /creator-dashboard. Fundraising shows incoming contributions across the signed-in creator's campaigns. My donations shows personal contributions to other creators. Demo records do not represent payments. Browser drafts store text and reward details on one device and omit photos. Use fictional documents in practice mode. Campaign publication requires manual document approval matching the campaign creator and display name. This does not establish automated identity or campaign evidence verification.

### Campaign assistant and draft recovery

Use the Story step of /create-campaign. The browser runs a small English Naive Bayes topic classifier and ranks sentences from the draft for a short summary. It can miss context or sensitive details. It does not validate claims or send draft text to an AI service. Suggested tags and summaries require a click. The summary can be undone. Use the section buttons to add headings and preview the result.

Text drafts autosave on this device after a short pause. Load a previous draft or explicitly save over it before starting another. Photos, verification files and private evidence must be attached again. The gallery accepts eight images up to 2 MB combined. Uploaded photos are re-encoded to JPEG. Optional YouTube watch and short links open externally.

### After publication

From My campaigns, choose Manage updates & questions. Use a progress update for general news, a milestone for dated plans, a spending report for costs, or a beneficiary story after funding ends. An active campaign can request a replacement story or a later UTC deadline. The public version remains unchanged until approval. The creator can see private feedback, post decisions and the last ten pre-publication versions.

In the owner Review queue, Campaign changes lists the oldest 25 pending items. Review public content and any private evidence before approving. Reject with a reason to return feedback. Private proof accepts JPEG, PNG or non-interactive PDF up to 1.5 MB and is encrypted until a decision removes the bytes from the active record. Never use real identification files for these tests. Spending reports require evidence and cannot exceed the remaining recorded contributions, including concurrent approvals. This is a reporting feature, not a payout or bank integration.

The server marks overdue active campaigns expired on the next relevant campaign, profile or admin request. The contribution write separately checks the deadline. Expired campaigns keep their public timeline. Followers receive approved updates in their inbox, and the donor Campaign updates tab lists followed campaigns. Refresh signals reach up to 100 followers immediately, with periodic inbox refresh for larger audiences. Questions and single replies are visible to the sender and creator. QR codes are generated in the browser.

### Donor workspace

At /donor-dashboard, use My donations or My impact to search and export records by UTC year and month. Notifications show thank-you notes, completed campaigns and saved campaigns ending within seven days. Saved campaigns stay in this browser. The anonymous donation default follows your account across devices and can be changed at checkout. Settings also lets a donor sign out other devices or explicitly switch to creator access, keeping the account ID and donor workspace. Practice downloads are simulated records only.

### Campaign evidence

The last creation step collects a public city and region, private address and beneficiary information, a supporting photo and one or two supporting documents. Public cover images and story text remain public after approval. Use only fictional material in practice mode. Never put private IDs into campaign content.

Evidence is uploaded separately after the campaign is saved. If the upload fails or expires, open My campaigns and submit fresh evidence. Campaigns without current evidence stay private and outside the review queue. The admin reviews the current evidence revision and creator approval before publication. A decision removes the private evidence in the same database transaction. Undecided evidence becomes inaccessible after seven days and MongoDB removes expired records asynchronously. Reviewer downloads are outside this lifecycle.

Normal deployments need a MongoDB replica set with access to the campaignevidence collection and a persistent VERIFICATION_KEY_HEX. This is manual review of submitted information, without external location validation, automatic KYC or malware scanning.

### Campaign screening

Use Check location on the last campaign step to preview the offline directory and postal-format checks. The API repeats the checks on upload. The country-state-city directory and validator rules do not establish street address validity, postal coverage or residency. Directory gaps, alternate spellings and unsupported countries require human review.

Open Review queue and select Review private evidence. The reviewer sees matching normalized titles, matching longer stories (60 normalized characters or more), duplicate files within the submission, and matching files across unexpired pending evidence. Text comparison covers submissions indexed by this version of the API. File comparison uses keyed fingerprints of normalized uploads, deleted alongside the evidence. It does not identify visually similar edits. Each matching query returns up to ten candidate campaigns.

Flags need explicit acknowledgement before approval, and a changed screening result requires a fresh review. A match alone does not reject a campaign. No street addresses are sent to an external service.

### In-app notifications

Open the bell after signing in. The inbox shows up to 50 recent updates from the account's current activity and refreshes every 30 seconds while the app is open. The admin inbox lists outstanding review requests. These disappear after review or expiry. The donor and creator inboxes include giving updates, and creators also see fundraising and verification events. Marking messages as read or unread updates the signed-in account. Saved campaign reminders are device-local and separate from the unread count. Authenticated event streams refresh the inbox on changes. Connections renew every 25 seconds. Each process checks MongoDB for cross-instance signals every four seconds when connected. The 30-second refresh also covers offline gaps. Streams carry no message contents.

## Profiles and email updates

At /profile, users can add or verify missing contacts with codes. Admin verification is limited to the configured owner email and cannot start an admin session. Google linking requires a matching Gmail or Workspace address outside practice mode. Existing contacts cannot be overwritten. Photos are converted to square JPEGs with metadata removed. Only opted-in creators have a public /creator/:id page. A separate location switch controls city, region and country.

Optional review, support and giving emails require opt-in and a verified address. Brevo or SendGrid uses the existing direct email configuration. Practice mode never sends these updates. English, Telugu and Hindi apply to optional email copy. Delivery is best effort, with a rolling volume check and no retry worker. Inbox records remain available if delivery fails. Security alerts are independent.

Profile export omits credentials and uploaded evidence. Closing a non-admin account requires a session under five minutes old and the password if one exists. Pending, active or paused campaigns block closure. Deactivation ends sessions and hides the page until sign-in. Permanent deletion keeps anonymized donation history, completed campaigns and administrative audit records.

## Owner dashboard

Sign in at /admin. Only the configured owner can access the management endpoints. Open /admin-dashboard to review the operational queues. Analytics use UTC calendar days. The date selector changes the contributions and signup periods. Active campaigns, published locations, queue counts and all-time values are separate totals. Donor and creator counts represent account roles. Creators may also donate.

### Review and moderation

- Choose Accounts → Inspect to see recent sessions, activity, projects, contributions and document decisions. Verification dates appear after a supported live proof. Older records can lack timestamps. Owner notes are private. Revoking sessions also invalidates outstanding login proofs tied to the old session version.
- Use Campaigns → Inspect to add a private note, change homepage priority or pause and resume an active campaign. Pausing removes the public listing and blocks new contributions. A pause does not extend the deadline. Resume requires an unexpired campaign. Public lists prioritize featured projects, and the homepage displays at most three. Suspension of a user is separate from campaign moderation.
- The creator review queue compares normalized documents in pending submissions using keyed fingerprints. A match is a prompt for human review. The check does not prove identity. Decisions clear stored files and creator file fingerprints. Audit events for document access record the reference, time and reviewer. Never put document numbers, payment credentials or copies of documents in a ticket, reason or note.
- Risk alerts combine donation thresholds with a browser and network signal for four or more accounts in one UTC hour. Shared Wi-Fi and standard devices can generate legitimate matches. Review related records before intervening. No automatic suspensions occur.
- Admin activity combines moderation, document access, investigation notes, support decisions and settings changes. Table filtering and CSV export cover up to 500 recent entries. This is application history and cannot substitute for a separate tamper-resistant audit archive.

### Help centre

Signed-in users can open /support or report a published campaign from its detail page. Each requester sees only their own conversations. Owners review general questions in Support inbox and campaign concerns in Reported campaigns. Every reply is visible to the requester. Use private investigation notes for internal commentary. Owner replies set priority and status. A follow-up from the requester reopens the case. Threads allow up to 100 messages. Notifications appear in the application.

### Platform controls

Changes require confirmation and use a revision check to prevent overwriting newer settings. An empty banner hides the announcement. The footer applies to direct verification emails. Code text and expiry instructions remain fixed. Disabling registration retains existing sign-in access. Maintenance pauses registration, campaign submissions, revisions, evidence uploads and practice contributions. Reading, owner administration and support remain available. The emergency donation switch cannot enable real payments.

System health checks database access and reports configured authentication services. It does not send messages or validate delivery. Run npm test from the backend directory for API checks. Run npm run test:verification-ui there with Chrome installed to exercise the owner dashboard using fictional data.

### Discovery and community

Explore matches titles, summaries, creators, categories, tags and locations. Search terms are saved on Enter or on opening a result. Clear history removes the six most recent searches and visits stored under the current account or guest browser key. Saved campaigns remain separate. For you uses saved and viewed campaigns. Trending ranks by average daily backers. Sample campaign totals are fictional.

On published campaigns a signed-in member can cheer once, remove their cheer or submit a message. The owner moderates messages under Review queue. One pending message is allowed per member per campaign. The latest 30 approved messages are public without account details. Private questions and local notes remain separate. Account export and deletion include community entries.

### Risk and reporting

Risk alerts lists campaigns with open reports (30 points each up to 60), cross-creator story or title matches (40 or 10), or spending above recorded funding (50). The total is capped at 100. This ranking is a review aid. It never suspends accounts or campaigns. Owner decisions require a private note and create an audit record. Changed report timestamps or signal lists bring the case back for review.

Creator and owner Analytics compare 7, 30 or 90 UTC calendar days including today against the preceding equal window. The current day is partial. The CSV includes per-campaign contributions, previous totals, and current cheers and approved messages created in the window. Creators only see their campaigns. Practice donations are excluded in hosted mode.

### Mobile access

Production builds include an install option above the footer. Browser support varies. Only the offline information page is pre-cached. Sign-in, messaging and data access require connectivity. After building showcase mode, run node --test backend/tests/offline.test.mjs from the project root with Chrome installed to check mobile search, cache contents and reconnection.
