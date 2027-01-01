// node tools/costs.js <cache folder> [wow-classic-items data.json]: rebuilds src/costs.js.
// What a recipe costs from a vendor or trainer, who sells it and what it asks for. Auction prices are live, so they aren't in here.
// Sources: Umbral Market's crafting page data, item tooltips and item pages. The npm package wow-classic-items says which faction a vendor serves.
// Answers are kept in the cache folder, so a run that stops can carry on. A first run takes about 20 minutes, to stay well under the site's limit.
const fs=require('fs'),path=require('path'),[dir,classic]=process.argv.slice(2),U='https://umbralmarket.com',wait=t=>new Promise(r=>setTimeout(r,t));
if(!dir){console.error('Name a cache folder');process.exit(1)}
async function get(name,url,ok=()=>1){const f=path.join(dir,name);if(fs.existsSync(f)){const s=fs.readFileSync(f,'utf8');if(s&&ok(s))return s}
  for(let i=0;i<3;i++){await wait(400);const r=await fetch(U+url);const s=await r.text();if(r.ok&&ok(s)){fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);return s}if(r.status===404)return '';await wait(15000)}
  throw Error('No answer for '+url)}
const json=s=>{try{return JSON.parse(s)}catch{}},esc={'&#x27;':"'",'&#39;':"'",'&amp;':'&','&quot;':'"'};
(async()=>{
  const recipes=JSON.parse(await get('r.json','/api/forever/v1/recipes',json)).recipes,cost={};
  // The feed names only the cheapest way to get a recipe in each house, so look in all of them to find vendor prices that auctions undercut.
  for(const r of['us','eu'])for(const s of['A','B','D','E'])for(const f of['alliance','horde','neutral'])
    for(const x of JSON.parse(await get(`c-${r}-${s}-${f}.json`,`/api/forever/crafting?region=${r}&set=${s}&faction=${f}`,json)).rows)if(x.rc>0&&/^(vendor|trainer|ah|ah-usual)$/.test(x.rk))(cost[x.s]??={})[x.rk]=x.rc;
  const all=classic?JSON.parse(fs.readFileSync(classic)):[],old=all.filter(i=>i.source?.category==='Vendor'),boss=new Set(['Black Dragon Whelp','Bloodsail Raider','Devilsaur','Ice Thistle Yeti','Kurzen Commando',...all.filter(i=>i.source?.category==='Boss Drop').map(i=>i.source.name)]),side=new Map(old.map(i=>[i.itemId,i.source]));
  const out={},need={};
  for(const r of recipes){const c=cost[r.spell];if(!c||!r.product)continue;
    if(c.trainer)out[r.spell]={t:c.trainer};
    if(!r.taught_by.length)continue;
    for(const id of r.taught_by){const j=json(await get('tt/'+id,`/api/forever/v1/item/${id}/tooltip`,json)||'{}'),q=[];
      for(const l of j.lines||[]){if(l.k==='hr')break;const m=/^Requires (.+)$/.exec(l.t||'');if(m&&!/\(\d+\)$|^Level /.test(m[1]))q.push(m[1].replace(/^(.+) - (Friendly|Honored|Revered|Exalted)$/,'$2 with $1'))}
      if(q.length)need[id]=q.join(', ')}
    if(!c.vendor)continue;
    const who=new Set(),sides=new Set();
    for(const id of r.taught_by){const s=(await get('pg/'+id,'/forever/item/'+id)).replace(/\n/g,' ').split('Where to get it')[1]?.split('</dd>')[0]||'';
      for(const m of s.matchAll(/<li>Dropped by (.*?)<\/li>/g)){const n=m[1].replace(/<[^>]+>/g,'').replace(/&[#\w]+;/g,k=>esc[k]||k);if(n!=='a creature'&&!boss.has(n))who.add(n.replace(/^\[.*?\]\s*/,''))}
      sides.add(side.get(id)?.faction||'')}
    const f=sides.size===1?[...sides][0]:'';
    out[r.spell]={...out[r.spell],v:c.vendor,...(who.size&&who.size<4?{w:[...who].join(' or ')}:{}),...(f==='Alliance'||f==='Horde'?{f}:{})}}
  const row=o=>'{\n'+Object.entries(o).map(([k,v])=>k+':'+JSON.stringify(v).replace(/"(\w)":/g,'$1:')).join(',\n')+'}';
  fs.writeFileSync(path.join(__dirname,'..','src','costs.js'),`// Made by tools/costs.js on ${new Date().toISOString().slice(0,10)}.\n// By spell: v vendor price, w who sells it, f the only faction they sell to, t trainer fee (copper).\nconst COSTS=${row(out)};\n// By recipe item: what it asks for besides the skill.\nconst NEEDS=${row(need)};\n`);
  console.log(Object.keys(out).length+' recipes with a vendor or trainer price, '+Object.keys(need).length+' with a requirement')})().catch(e=>{console.error(e.message);process.exit(1)});
