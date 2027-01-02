// Works out what really sells on one auction house, by following every auction from hour to hour in Blizzard's own data.
// Run by .github/workflows/sales.yml. Needs BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET in the environment.
//   node tools/sales.js <state folder> <output file>
// Blizzard publishes no sales, so this goes by what happens to each auction:
//   a smaller stack under the same id     sold, for certain
//   gone with hours left to run           sold, unless one of these says otherwise:
//     cheaper ones from before still stand    cancelled, because trade goods always sell cheapest first
//     a same-sized one came back, no dearer   relisted
//   gone within two hours of its end      may have run out, so it isn't counted
//   gone, then back under the same id     a broken scan, so it isn't counted
// What is listed and sold between two looks is never seen, so the count runs low rather than high.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const REGION='us',RULESET=1,HOUSE=110; // US PvP, Alliance
const DAY=86400,KEEP=28,MAXGAP=3*3600;  // Blizzard's terms: no data older than 30 days
// The least time an auction has left, in seconds, for each of Blizzard's words.
const LEAST={SHORT:0,MEDIUM:1800,LONG:7200,VERY_LONG:43200};

// [id, item, units, price of one, time left]
function rows(house,goods){const o=[];
  for(const a of house?.auctions||[])if(a.buyout>0)o.push([a.id,a.item.id,a.quantity||1,Math.round(a.buyout/(a.quantity||1)),a.time_left,0]);
  for(const a of goods?.auctions||[])o.push([a.id,a.item.id,a.quantity,a.unit_price,a.time_left,1]);
  return o}

// Compares two looks. Gives item -> [certain, likely, relisted or cancelled], and what has to wait for the next look.
function compare(was,now,gap,waiting=[]){
  const N=new Map(now.map(r=>[r[0],r])),W=new Map(was.map(r=>[r[0],r])),sum=new Map(),later=[],add=(i,k,n)=>{if(!sum.has(i))sum.set(i,[0,0,0]);sum.get(i)[k]+=n};
  for(const [id,item,n,k] of waiting)if(!N.has(id))add(item,k,n); // still gone, so it counts
  const back=new Set(waiting.map(w=>w[0])),stand=new Map(),fresh=new Map();
  for(const r of now){if(W.has(r[0])){if(r[5])stand.set(r[1],Math.min(stand.get(r[1])??Infinity,r[3]))}
    else if(!back.has(r[0])){if(!fresh.has(r[1]))fresh.set(r[1],[]);fresh.get(r[1]).push(r)}}
  for(const r of was){const q=N.get(r[0]);
    if(q){if(q[2]<r[2])add(r[1],0,r[2]-q[2]);continue}
    if((LEAST[r[4]]??0)<gap)continue;
    const l=fresh.get(r[1]),i=l?l.findIndex(f=>f[2]===r[2]&&f[3]<=r[3]):-1;let k=1;
    if(i>=0){l.splice(i,1);k=2}else if(r[5]&&r[3]>(stand.get(r[1])??Infinity))k=2;
    later.push([r[0],r[1],r[2],k])}
  return {sum,later}}

// state: {t, rows, waiting, days: {day: {h: hours seen, i: {item: [certain, likely, back]}}}}
function step(state,t,now){
  const s={days:{},...state},gap=s.t?t-s.t:0;if(s.t&&gap<=0)return null;
  const units=a=>a.reduce((n,r)=>n+r[2],0);
  // A look that lost a good part of the house says nothing about sales. Keep the last good one, unless it is too old to compare anyway.
  if(s.t&&gap<=MAXGAP&&units(now)<units(s.rows)*.6)return {...s,broken:(s.broken||0)+1};
  if(s.t&&gap<=MAXGAP){const {sum,later}=compare(s.rows,now,gap,s.waiting),d=Math.floor((t-1)/DAY)*DAY,o=s.days[d]??={h:0,i:{}};o.h+=gap/3600;
    for(const [i,v] of sum){const w=o.i[i]??=[0,0,0];v.forEach((n,k)=>w[k]+=n)}s.waiting=later}
  else s.waiting=[];
  for(const d of Object.keys(s.days))if(+d<t-KEEP*DAY)delete s.days[d];
  s.t=t;s.rows=now;return s}

// What the app reads: for each item, units a day [certain, certain and likely], and the same by weekday once two weeks are in.
function summary(s){const ds=Object.entries(s.days).map(([d,o])=>[+d,o]),h=ds.reduce((n,[,o])=>n+o.h,0),i={},wd=Array.from({length:7},()=>0);
  for(const [d,o] of ds)wd[new Date(d*1000).getUTCDay()]+=o.h;
  const ids=new Set(ds.flatMap(([,o])=>Object.keys(o.i))),r=v=>+v.toPrecision(3),full=wd.every(v=>v>=36);
  for(const id of ids){let a=0,b=0;const w=Array(7).fill(0);for(const [d,o] of ds){const v=o.i[id];if(!v)continue;a+=v[0];b+=v[0]+v[1];w[new Date(d*1000).getUTCDay()]+=v[0]+v[1]}
    if(b)i[id]=[r(a/h*24),r(b/h*24),...(full?[w.map((n,k)=>r(n/wd[k]*24))]:[])]}
  return {region:REGION,house:HOUSE,t:s.t,hours:+h.toFixed(1),fields:['certain','likely','weekdays'],items:i}}

async function main([dir,out]){
  const {BLIZZARD_CLIENT_ID:id,BLIZZARD_CLIENT_SECRET:key}=process.env;if(!id||!key){console.log('::warning::No sales counted: the secrets BLIZZARD_CLIENT_ID and BLIZZARD_CLIENT_SECRET are missing');return}
  const tk=await fetch('https://oauth.battle.net/token',{method:'POST',headers:{authorization:'Basic '+Buffer.from(id.trim()+':'+key.trim()).toString('base64'),'content-type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});
  if(!tk.ok)throw Error(`Blizzard refused the key (${tk.status})`);const token=(await tk.json()).access_token;
  const get=async p=>{for(let n=0;;n++){const r=await fetch(`https://${REGION}.api.blizzard.com/data/wow/ruleset/${RULESET}/auctions/${HOUSE}${p}?namespace=dynamic-forever-${REGION}`,{headers:{authorization:'Bearer '+token}});
    if(r.ok)return {at:Math.floor(Date.parse(r.headers.get('last-modified')||new Date())/1000),body:await r.json()};if(n>=3||r.status<429&&r.status!==408)throw Error(`Blizzard answered ${r.status} for ${p||'the house'}`);await new Promise(f=>setTimeout(f,5000*(n+1)))}};
  const [a,b]=await Promise.all([get(''),get('/commodities')]),now=rows(a.body,b.body),t=Math.max(a.at,b.at),file=path.join(dir,'state.json.gz');
  if(!now.length)throw Error('Blizzard sent no auctions');
  let s={};try{s=JSON.parse(zlib.gunzipSync(fs.readFileSync(file)))}catch{console.log('Starting a new count')}
  const n=step(s,t,now);console.log(`${now.length} auctions, as of ${new Date(t*1000).toISOString()}`);if(!n){console.log('Nothing new since the last look');return}
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,zlib.gzipSync(JSON.stringify(n)));const o=summary(n);fs.writeFileSync(out,JSON.stringify(o));
  console.log(`${o.hours} hours counted, ${Object.keys(o.items).length} items sold${n.broken?`, ${n.broken} broken looks left out`:''}`)}
module.exports={rows,compare,step,summary};
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exit(1)});
