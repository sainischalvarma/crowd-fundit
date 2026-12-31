const { OAuth2Client } = require('google-auth-library');
const { randomInt } = require('node:crypto');
const bcrypt = require('bcryptjs');

function identityProviders(demo, env = process.env) {
  const clientId = env.GOOGLE_CLIENT_ID || '';
  const google = new OAuth2Client(clientId);
  const sid = env.TWILIO_VERIFY_SERVICE_SID;
  const ready = Boolean(sid && env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN);
  const liveSms = demo && env.LOCAL_LIVE_SMS === 'true';
  const brevo = env.EMAIL_OTP_PROVIDER === 'brevo';
  const direct = brevo || env.EMAIL_OTP_PROVIDER === 'sendgrid';
  const liveEmail = demo && env.LOCAL_LIVE_EMAIL === 'true';
  const simulate = channel => demo && !(channel === 'sms' ? liveSms : liveEmail);
  const channels = ['email', 'sms'].filter(channel => {
    if (simulate(channel)) return true;
    if (env['ENABLE_' + channel.toUpperCase() + '_OTP'] !== 'true') return false;
    if (channel === 'email' && brevo) return Boolean(env.BREVO_API_KEY && env.BREVO_FROM);
    if (channel === 'email' && direct) return Boolean(env.SENDGRID_API_KEY && env.SENDGRID_FROM);
    if (channel === 'email' && env.EMAIL_OTP_PROVIDER && env.EMAIL_OTP_PROVIDER !== 'twilio') return false;
    return ready;
  });

  async function verifyRequest(endpoint, params) {
    const auth = Buffer.from(env.TWILIO_ACCOUNT_SID + ':' + env.TWILIO_AUTH_TOKEN).toString('base64');
    const response = await fetch('https://verify.twilio.com/v2/Services/' + encodeURIComponent(sid) + '/' + endpoint, {
      method: 'POST', headers: { Authorization: 'Basic ' + auth },
      body: new URLSearchParams(params), signal: AbortSignal.timeout(10000), redirect: 'error'
    });
    if (endpoint === 'VerificationCheck' && [400,404].includes(response.status)) return {};
    if (!response.ok) throw new Error('Verification provider unavailable');
    return response.json();
  }

  async function deliver(target,subject,text) {
    const url=brevo?'https://api.brevo.com/v3/smtp/email':'https://api.sendgrid.com/v3/mail/send';
    const auth=brevo?{'api-key':env.BREVO_API_KEY}:{Authorization:'Bearer '+env.SENDGRID_API_KEY};
    const response = await fetch(url,{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{...auth,'Content-Type':'application/json'},
      body:JSON.stringify(brevo?{
        sender:{email:env.BREVO_FROM,name:'CrowdFundIt'},to:[{email:target}],subject,textContent:text
      }:{
        personalizations:[{to:[{email:target}]}],
        from:{email:env.SENDGRID_FROM,name:'CrowdFundIt'},
        subject,content:[{type:'text/plain',value:text}]
      })
    });
    if(response.status!==(brevo?201:202)) throw new Error('Email delivery unavailable');
  }

  return {
    updates: direct && channels.includes('email') && !demo ? deliver : undefined,
    notify: direct && channels.includes('email') && !demo ? (target,action) =>
      deliver(target,'CrowdFundIt security alert',action+' at '+new Date().toUTCString()+
        '. If this was not you, open CrowdFundIt directly, review Security and sign out everywhere.') : undefined,
    clientId, channels, liveSms, liveEmail,
    async send(channel, target, purpose='sign-in',footer='') {
      if (!channels.includes(channel)) throw new Error('Unavailable');
      if (simulate(channel)) {
        const code = String(randomInt(100000,1000000));
        return { proof: await bcrypt.hash(code, 10), preview: code };
      }
      if (channel === 'email' && direct) {
        const code = String(randomInt(100000,1000000));
        const proof = 'email:' + await bcrypt.hash(code,10);
        const subject='Your CrowdFundIt '+purpose+' code';
        const text='Your '+purpose+' code is '+code+'. It expires in 5 minutes. Never share this code. If you did not request it, ignore this email.';
        await deliver(target,subject,text+(footer?'\n\n'+footer:''));
        return {proof};
      }
      if (!ready || env['ENABLE_' + channel.toUpperCase() + '_OTP'] !== 'true') throw new Error('Unavailable');
      const result = await verifyRequest('Verifications', { To: target, Channel: channel });
      if (!result.sid || result.status !== 'pending') throw new Error('Delivery failed');
      return { proof: result.sid };
    },
    async check(challenge, code) {
      if (challenge.channel && !channels.includes(challenge.channel)) return false;
      if (simulate(challenge.channel)) return bcrypt.compare(code, challenge.proof);
      if (challenge.channel==='email' && direct) {
        return challenge.proof.startsWith('email:') && bcrypt.compare(code,challenge.proof.slice(6));
      }
      if (!challenge.proof.startsWith('VE')) return false;
      const result = await verifyRequest('VerificationCheck', { VerificationSid: challenge.proof, Code: code });
      return result.status === 'approved' && result.sid === challenge.proof;
    },
    async googleUser(credential) {
      const ticket = await google.verifyIdToken({ idToken: credential, audience: clientId });
      return ticket.getPayload();
    }
  };
}

module.exports = { identityProviders };
