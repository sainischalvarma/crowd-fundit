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
      <h2>What others can see</h2>
      <p>Published campaigns show the creator’s display name, description, media, goal and funding progress. Reviewers can see submitted campaigns before publication.</p>
      <h2>On this device</h2>
      <p>Saved campaign IDs, comments and appearance preferences are stored in this browser. These may remain after signing out. Practice accounts, campaigns and simulated contributions remain on this computer after the server stops. Use fictional information only.</p>
    </>:<>
      <h2>Practice only</h2>
      <p>This version does not accept real payments or issue payouts. Practice contributions do not transfer money, reserve rewards or generate tax receipts. Use fictional account details for testing. Practice codes are shown on screen and do not establish ownership.</p>
      <h2>Submitting a campaign</h2>
      <p>Only submit content you have permission to share. Leave out sensitive details. Reviewers can request changes before publication. Review does not guarantee that a project will reach its goal.</p>
    </>}
    <Link className="btn-outline-hero" to="/signup">Back to sign up</Link>
  </section>;
}
