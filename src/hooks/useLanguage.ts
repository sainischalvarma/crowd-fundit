import {useSyncExternalStore} from 'react';
const labels=new Map(`Explore|అన్వేషించండి|खोजें
Dashboard|డ్యాష్‌బోర్డ్|डैशबोर्ड
Log in|లాగిన్|लॉग इन
Sign up|నమోదు|पंजीकरण
Analytics|విశ్లేషణ|विश्लेषण
Product tour|పరిచయం|परिचय
How it works|ఎలా పనిచేస్తుంది|यह कैसे काम करता है
Saved campaigns|సేవ్ చేసిన ప్రచారాలు|सहेजे गए अभियान
My profile|నా ప్రొఫైల్|मेरी प्रोफ़ाइल
Sign out|లాగ్ అవుట్|लॉग आउट
Explore campaigns|ప్రచారాలను చూడండి|अभियान देखें
Start fundraising|నిధులు సేకరించండి|धन जुटाएँ
Small acts.|చిన్న సాయం.|छोटी पहल।
Global impact.|గొప్ప మార్పు.|बड़ा बदलाव।
Community crowdfunding|సమాజ సహకారం|सामुदायिक सहयोग
Campaigns reviewed before publication|ప్రచురణకు ముందు ప్రచారాల సమీక్ష|प्रकाशन से पहले अभियान की समीक्षा
Bring a project to life or back a cause you believe in. Every campaign starts with someone who cares.|మీ ఆలోచనను నిజం చేయండి లేదా మీకు నచ్చిన కార్యక్రమానికి సహకరించండి.|अपना विचार साकार करें या किसी ऐसे अभियान का साथ दें जिस पर आपको भरोसा है।
City or region|నగరం లేదా ప్రాంతం|शहर या क्षेत्र
Maximum goal (₹)|గరిష్ఠ లక్ష్యం (₹)|अधिकतम लक्ष्य (₹)
Search causes or creators|ప్రచారాలు లేదా నిర్వాహకులను వెతకండి|अभियान या आयोजक खोजें
All categories|అన్ని వర్గాలు|सभी श्रेणियाँ
Campaign directory|ప్రచారాల జాబితా|अभियान सूची
Reset filters|ఫిల్టర్లను తీసివేయండి|फ़िल्टर हटाएँ
Ends within 7 days|7 రోజుల్లో ముగుస్తాయి|7 दिनों में समाप्ति
Best match|సరైన ఫలితం|सबसे प्रासंगिक
Trending|ప్రాచుర్యంలో|लोकप्रिय
For you|మీ కోసం|आपके लिए
Recently viewed|ఇటీవల చూసినవి|हाल में देखे गए
Most supported|ఎక్కువ మద్దతు|सर्वाधिक समर्थित
Most funded|ఎక్కువ నిధులు|सर्वाधिक राशि
Ending soon|త్వరలో ముగుస్తాయి|जल्द समाप्त
Newest|కొత్తవి|नवीनतम
Help centre|సహాయ కేంద్రం|सहायता केंद्र
Terms|నిబంధనలు|शर्तें
Privacy|గోప్యత|गोपनीयता
View all|అన్నీ చూడండి|सभी देखें`.split('\n').map(row=>{const [en,te,hi]=row.split('|');return [en,{te,hi}];}));
let language='en';
try{language=localStorage.getItem('interface')||'en';}catch{/* Session only */}
const listeners=new Set<()=>void>();
function subscribe(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn);};}
export function changeLanguage(value:string){
  language=value;
  try{localStorage.setItem('interface',value);}catch{/* Session only */}
  listeners.forEach(fn=>fn());
}
export function useLanguage(){
  const lang=useSyncExternalStore(subscribe,()=>language);
  return {lang,t:(key:string)=>lang==='en'?key:labels.get(key)?.[lang==='te'?'te':'hi']||key};
}
