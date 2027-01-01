import { Link } from 'react-router-dom';
export default function Information({privacy=false}:{privacy?:boolean}) {
  if(import.meta.env.MODE==='showcase') return <section className="wrap info-page">
    <h1>{privacy?'Preview privacy':'About this preview'}</h1>
    <p>The campaigns and dashboard screenshots use fictional data. Accounts, uploads and payments are disabled. Saved campaigns and theme preferences stay in this browser.</p>
    <Link to="/product-tour">View the product tour →</Link>
  </section>;
  return <section className="wrap info-page">
    <div className="eyebrow">About this version</div>
    <h1>{privacy?'Privacy overview':'Using CrowdFundIt'}</h1>
    {privacy ? <>
      <h2>Account information</h2>
      <p>The server stores your display name, role and sign-in details. Depending on your method, these include your email, phone number, Google account identifier or password hash. In live mode, delivery providers receive the email or number you verify. A session cookie keeps you signed in. Sign out on shared devices.</p>
      <h2>Account security</h2>
      <p>We keep recent sign-in activity for about 30 days. We record a browser and device label and a hashed network and browser identifier to help flag unfamiliar sign-ins. We may send security alerts by email. Review your sessions in <Link to="/security">Account security</Link>.</p>
      <h2>What others can see</h2>
      <p>Published campaigns show the creator’s display name, description, media, goal and funding progress. Reviewers can see submitted campaigns before publication.</p>
      <p>A creator can publish a profile with a photo, story, social links and campaign totals. Location has a separate privacy switch. Unpublishing hides the page. Public campaigns remain visible.</p>
      <h2>Your choices</h2>
      <p>Use <Link to="/profile">Profile</Link> to choose donation visibility and optional email updates, download a copy of your data or close your account. Your email provider receives your verified address and the message when an update is sent. Inbox refresh signals expire after about a day.</p>
      <p>Signing in restores a deactivated account. Deletion removes your profile, uploaded verification files and support tickets. Published campaign records and updates, anonymized contributions, audit records and existing backup copies may remain.</p>
      <h2>Writing assistance</h2>
      <p>On-device suggestions run in your browser. If cloud assistance is enabled, you can choose to send your story text to OpenAI for one request. Remove personal details first. Check the result before applying it.</p>
      <h2>Messages and notifications</h2>
      <p>Campaign questions and follow-ups are visible to the two participants. Blocking stops new private messages from that account. Reporting an approved public message shares the text with support. You can turn off optional weekly email summaries and session-based device alerts in your profile.</p>
      <h2>Campaign updates</h2>
      <p>Following a campaign saves it to your account. Questions and replies are private between you and the creator. Approved updates, photos and spending totals are public. Evidence for an update is available to the owner for review and removed from the active record after a decision.</p>
      <h2>On this device</h2>
      <p>Campaign text drafts, saved campaign IDs, private device notes and appearance preferences are stored in this browser. These may remain after signing out. Practice accounts, campaigns and simulated contributions remain on this computer after the server stops. Use fictional information only.</p>
    </>:<>
      <h2>Accounts and contributions</h2>
      <p>This version does not accept real payments or issue payouts. Use your own contact information for sign-in. Keep verification codes private.</p>
      <h2>Submitting a campaign</h2>
      <p>Only submit content you have permission to share. Leave out sensitive details. Reviewers can request changes before publication. Review does not guarantee that a project will reach its goal.</p>
    </>}
    <Link className="btn-outline-hero" to="/signup">Back to sign up</Link>
  </section>;
}
