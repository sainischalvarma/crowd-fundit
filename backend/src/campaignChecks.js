const {Country,State,City}=require('country-state-city');
const {default:isPostalCode,locales}=require('validator/lib/isPostalCode');
const {createHash,createHmac}=require('node:crypto');
const Campaign=require('../models/Campaign');
const Evidence=require('../models/CampaignEvidence');

const normalize=value=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const digest=value=>createHash('sha256').update(value).digest('hex');
const countries=new Map();
for(const country of Country.getAllCountries()){
  countries.set(normalize(country.name),country.isoCode);
  countries.set(country.isoCode.toLowerCase(),country.isoCode);
}
for(const [alias,code] of Object.entries({usa:'US',uk:'GB',india:'IN',bharat:'IN',uae:'AE'})){
  countries.set(alias,code);
}

function checkLocation({country,region,city,postal}){
  const code=countries.get(normalize(country));
  const result={place:'Country not found',postal:'Format unavailable'};
  if(!code) return result;
  if(locales.includes(code)){
    result.postal=isPostalCode(postal.trim().toUpperCase(),code)?'Format matches':'Format mismatch';
  }
  const state=State.getStatesOfCountry(code).find(s=>
    [normalize(s.name),normalize(s.isoCode)].includes(normalize(region)));
  if(!state) return {...result,place:'Region not found in country'};
  const found=City.getCitiesOfState(code,state.isoCode).some(c=>normalize(c.name)===normalize(city));
  return {...result,place:found?'City and region match':'City not found in region'};
}

function textKeys({title,description}){
  const result={};
  if(typeof title==='string') result.titleKey=digest(normalize(title));
  if(typeof description==='string') result.storyKey=digest(normalize(description));
  return result;
}

function evidenceKey(key,bytes){
  return createHmac('sha256',key).update('campaign-evidence-match-v1:').update(bytes).digest('hex');
}

async function screen(row,session=null){
  const campaign=await Campaign.findById(row.campaign).select('title description creator goal +photoKeys').session(session).lean();
  if(!campaign) throw new Error('Campaign unavailable');
  const keys=textKeys(campaign);
  const signals=[];
  if(campaign.photoKeys?.length){
    const reused=await Campaign.find({_id:{$ne:row.campaign},status:{$in:['active','pending','paused','completed','expired']},
      photoKeys:{$in:campaign.photoKeys}}).select('creator title').sort({_id:1}).limit(10).session(session).lean();
    for(const match of reused)signals.push({reason:'Same campaign photo or image URL',reference:String(match._id),
      title:match.title,relation:match.creator===campaign.creator?'Same creator':'Different creator'});
  }
  const similar=await Campaign.find({_id:{$ne:row.campaign},status:{$in:['pending','active','paused','completed','expired']},
    $or:[{titleKey:keys.titleKey},{storyKey:keys.storyKey}]})
    .select('title creator goal +titleKey +storyKey').sort({_id:1}).limit(10).session(session).lean();
  for(const other of similar){
    const title=other.titleKey===keys.titleKey;
    const story=other.storyKey===keys.storyKey && (title || normalize(campaign.description).length>=60);
    if(!title&&!story) continue;
    const match=title&&story?'Title and story match':title?'Same title':'Same story';
    signals.push({reason:match,reference:String(other._id),title:other.title,
      relation:other.creator===campaign.creator?'Same creator':'Different creator'});
  }
  const fingerprints=row.fingerprints||[];
  if(new Set(fingerprints).size<fingerprints.length) signals.push({reason:'One file fills multiple evidence slots'});
  if(fingerprints.length){
    const reused=await Evidence.find({campaign:{$ne:row.campaign},expiresAt:{$gt:new Date()},
      fingerprints:{$in:fingerprints}}).select('campaign creator').sort({campaign:1}).limit(10).session(session).lean();
    for(const item of reused) signals.push({reason:'File reused in another pending submission',
      reference:String(item.campaign),relation:String(item.creator)===campaign.creator?'Same creator':'Different creator'});
  }
  const location=row.checks || {place:'Not checked',postal:'Not checked'};
  for(const reason of location.quality||[])signals.push({reason});
  const attention=signals.length>0 || location.place!=='City and region match' || location.postal!=='Format matches';
  const snapshot=digest(JSON.stringify([row.revision,keys,location.place,location.postal,signals]));
  return {location,signals,attention,snapshot};
}
module.exports={checkLocation,textKeys,evidenceKey,screen};
