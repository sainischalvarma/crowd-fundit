# Campaign and account workflows

## Publication workflow

Creators submit campaigns for review. Only active and completed campaigns appear publicly. Reviewers can publish a pending campaign or request changes with a note. A rejected campaign can be revised and resubmitted by its creator. Decisions are stored with the reviewer ID and time. Existing active records are still public and should be reviewed before migration.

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
