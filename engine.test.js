const fs=require('fs');const src=fs.readFileSync(process.argv[2]||'index.html','utf8').match(/\/\*ENGINE-START\*\/[\s\S]*\/\*ENGINE-END\*\//)[0];
const Voice=new Function(src+';return Voice')();
const T=s=>s.replace(/\[[^\]]*\]/g,' ').split(/\s+/).map(Voice.token).filter(Boolean);
function run(script,spoken,at=0){const w=T(script),h=T(spoken);const log=[];for(let i=1;i<=h.length;i++){at=Voice.locate(w,at,h.slice(0,i));log.push(at)}return{at,log,n:w.length}}
let bad=0;const ok=(name,c,r)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',name,r?r.log.join(' ')+' /'+r.n:'')};
const s="Our app helps farmers find the right price. Most of them lose money because the data is late. We fix that in one of the simplest ways possible, and the farmers trust it.";
let r=run(s,s);ok('perfect read',r.at===r.n&&r.log.every((x,i)=>Math.abs(x-i-1)<=2),r);
r=run(s,"Our app helps one of the");ok('ad-lib does not jump',r.at<=4,r);
r=run(s,"Our app helps the farmers find the right price");ok('extra word then recovers',r.at===8&&Math.max(...r.log)<=8,r);
r=run(s,"Our app basically you know helps the small farmers in India find the right price most of them");ok('heavy ad-lib',r.at===11&&Math.max(...r.log)<=11,r);
r=run(s,"Our app helps farmers we fix that in one of the simplest ways");ok('skips a sentence on purpose',r.at===27,r);
r=run("We grew 50% in 2026 to ₹5 lakh in sales","We grew fifty percent in twenty twenty six to five lakh in sales");ok('numbers as words',r.at===r.n,r);
r=run("We grew fifty percent in twenty twenty six to five lakh","We grew 50% in 2026 to 5 lakh");ok('numbers as digits',r.at===r.n,r);
r=run("Thank you all for coming today. We will talk about growth.","Thank you all for coming today. Thank you all for coming today. We will");ok('restart a sentence',Math.min(...r.log.slice(7))<=6&&r.at===8,r);
const hi="हमारा ऐप किसानों की मदद करता है। किसान को सही दाम मिलता है और उनके खेत का पूरा हिसाब रहता है।";
r=run(hi,hi);ok('Hindi perfect',r.at===r.n,r);
ok('ka/ki/ke/ko stay different',new Set(['का','की','के','को'].map(Voice.norm)).size===4);
const hg="Hamara app kisano ki madad karta hai. Kisan ko sahi daam milta hai aur unke khet ka poora hisaab rehta hai.";
r=run(hg,hi);ok('Hinglish script, Hindi speech',r.at>=r.n-1,r);
r=run("Namaste doston, aaj main aapko ek naya product dikhane wala hoon jo business ko badal dega","नमस्ते दोस्तों आज मैं आपको एक नया प्रोडक्ट दिखाने वाला हूँ जो बिजनेस को बदल देगा");ok('Hinglish with English words',r.at===r.n,r);
r=run("Market mein data bahut hai lekin farmers ko price nahi pata","मार्केट में डेटा बहुत है लेकिन फार्मर्स को प्राइस नहीं पता");ok('mixed 2',r.at===r.n,r);
r=run(s,"what should we have for dinner tonight I think the one with the cheese is of them all");ok('unrelated talk stays put',r.at<=2,r);
r=run(s,"Our app helps farmer find the write price most of em lose money cause the date is late");ok('misheard words',r.at>=17&&r.at<=18,r);
r=run("Maine iske liye ek teleprompter banaya hai. Aap apni script paste karo","many scalia teleprompter banaya hai app apni script");ok('one rare word catches up',r.log[2]===5&&r.at===10,r);
// fuzz: drop/replace 15% words; final position should be near
let miss=0,N=400;const long=(s+' '+"Every season they guess and every season they pay for it. With our tool they open one screen, check the market, and decide in a minute. That is why growers in three districts already use it every morning before they leave home.");
const w=long.split(/\s+/);let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
for(let k=0;k<N;k++){const sp=w.map(x=>{const q=rnd();return q<.07?'':q<.15?'banana':x}).filter(Boolean);let wr=T(long),h=sp.map(Voice.token),at=0;let worst=0;let pos=0;
 for(let i=1;i<=h.length;i++){at=Voice.locate(wr,at,h.slice(0,i));}
 if(at<wr.length-4)miss++}
ok('fuzz 15% errors, lost runs '+miss+'/'+N,miss<=4);
process.exit(bad?1:0);
