// node tools/costs.js <cache folder> [data/json folder of the npm package wow-classic-items]: rebuilds src/costs.js.
// What a recipe costs from a vendor or trainer, who sells it, what it asks for, and where it drops. Auction prices are live, so they aren't in here.
// Sources: Umbral Market's crafting page data, item tooltips and item pages. wow-classic-items adds drop chances, zones, quest names and which faction a vendor serves, all from Classic.
// Answers are kept in the cache folder, so a run that stops can carry on. A first run takes about 40 minutes, to stay well under the site's limit.
const fs=require('fs'),path=require('path'),FAVOR=require('./favor.js'),[dir,classic]=process.argv.slice(2),U='https://umbralmarket.com',wait=t=>new Promise(r=>setTimeout(r,t));
if(!dir){console.error('Name a cache folder');process.exit(1)}
async function get(name,url,ok=()=>1){const f=path.join(dir,name);if(fs.existsSync(f)){const s=fs.readFileSync(f,'utf8');if(s&&ok(s))return s}
  for(let i=0;i<3;i++){await wait(400);const r=await fetch(U+url);const s=await r.text();if(r.ok&&ok(s)){fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);return s}if(r.status===404)return '';await wait(15000)}
  throw Error('No answer for '+url)}
const json=s=>{try{return JSON.parse(s)}catch{}},esc={'&#x27;':"'",'&#39;':"'",'&amp;':'&','&quot;':'"'};
(async()=>{
  const recipes=JSON.parse(await get('r.json','/api/forever/v1/recipes',json)).recipes,cost={},kind={};
  // The feed names only the cheapest way to get a recipe in each house, so look in all of them to find vendor prices that auctions undercut.
  for(const r of['us','eu'])for(const s of['A','B','D','E'])for(const f of['alliance','horde','neutral'])
    for(const x of JSON.parse(await get(`c-${r}-${s}-${f}.json`,`/api/forever/crafting?region=${r}&set=${s}&faction=${f}`,json)).rows){(kind[x.s]??=new Set()).add(x.rk);if(x.rc>0&&/^(vendor|trainer|ah|ah-usual)$/.test(x.rk))(cost[x.s]??={})[x.rk]=x.rc}
  const all=classic?JSON.parse(fs.readFileSync(path.join(classic,'data.json'))):[],zone=new Map((classic?JSON.parse(fs.readFileSync(path.join(classic,'zones.json'))):[]).map(z=>[z.id,z.name])),item=new Map(all.map(i=>[i.itemId,i.source])),old=all.filter(i=>i.source?.category==='Vendor'),boss=new Set(['Black Dragon Whelp','Bloodsail Raider','Devilsaur','Ice Thistle Yeti','Kurzen Commando',...all.filter(i=>i.source?.category==='Boss Drop').map(i=>i.source.name)]),side=new Map(old.map(i=>[i.itemId,i.source]));
  const sold=new Map();for(const r of['us','eu'])for(const f of['alliance','horde']){const q=JSON.parse(await get(`i-${r}-${f}.json`,`/api/forever/v1/items?region=${r}&set=A&faction=${f}`,json)),n=q.fields.indexOf('sold_per_day');for(const x of q.rows)sold.set(x[0],Math.max(sold.get(x[0])||0,x[n]||0))}
  const favor=r=>{for(const [m,l] of Object.entries(FAVOR[r.profession]||{}))if(l.some(n=>n===r.name||n.endsWith('*')&&r.name.startsWith(n.slice(0,-1))))return +m};
  const out={},need={},found={},sellers=new Set(old.map(i=>i.source.name)),later=[];
  // Names on an item page, without tags. The page says "Dropped by" for vendors too.
  const page=async id=>{const s=(await get('pg/'+id,'/forever/item/'+id)).replace(/\n/g,' ').split('Where to get it')[1]?.split('</dd>')[0]||'';
    return [...s.matchAll(/<li>(.*?)<\/li>/g)].map(m=>m[1].replace(/<[^>]+>/g,'').replace(/&[#\w]+;/g,k=>esc[k]||k).trim())},clean=n=>n.replace(/^\[.*?\]\s*/,'');
  for(const r of recipes){const c=cost[r.spell]||{},k=kind[r.spell]||new Set();if(!r.product)continue;
    if((sold.get(r.product)||0)<2)continue; // too rarely sold for the page to suggest it
    const m=favor(r);if(m)out[r.spell]={m};if((m||k.has('favor'))&&!c.ah&&!c['ah-usual'])continue;
    if(c.trainer)out[r.spell]={...out[r.spell],t:c.trainer};
    if(!r.taught_by.length)continue;
    for(const id of r.taught_by){const j=json(await get('tt/'+id,`/api/forever/v1/item/${id}/tooltip`,json)||'{}'),q=[];
      for(const l of j.lines||[]){if(l.k==='hr')break;const m=/^Requires (.+)$/.exec(l.t||'');if(m&&!/\(\d+\)$|^Level /.test(m[1]))q.push(m[1].replace(/^(.+) - (Friendly|Honored|Revered|Exalted)$/,'$2 with $1'))}
      if(q.length)need[id]=q.join(', ')}
    if(!c.vendor){if(!c.trainer)later.push(r);continue}
    const who=new Set(),sides=new Set();
    for(const id of r.taught_by){for(const t of await page(id)){const n=/^Dropped by (.*)/.exec(t)?.[1];if(n&&n!=='a creature'&&!boss.has(n))who.add(clean(n))}
      sides.add(side.get(id)?.faction||'')}
    for(const n of who)sellers.add(n);
    const f=sides.size===1?[...sides][0]:'';
    out[r.spell]={...out[r.spell],v:c.vendor,...(who.size&&who.size<4?{w:[...who].join(' or ')}:{}),...(f==='Alliance'||f==='Horde'?{f}:{})}}
  // Everything else: a Classic vendor price where the feed has none, otherwise where it drops.
  for(const r of later){const sold=r.taught_by.map(id=>side.get(id)).find(s=>s?.cost>0);
    if(sold&&!out[r.spell]?.v){out[r.spell]={...out[r.spell],v:sold.cost,w:sold.name,old:1,...(sold.faction==='Both'?{}:{f:sold.faction})};continue}
    for(const id of r.taught_by){const s=item.get(id),b=/"Binds when picked up"/.test((await get('tt/'+id,`/api/forever/v1/item/${id}/tooltip`,json)||'').split('"k":"hr"')[0])?{b:1}:{},p=s?.dropChance>0?{p:s.dropChance}:{},z=zone.get(s?.zone);
      if(s?.category==='Boss Drop'){found[id]={k:'mob',w:s.name,...(z?{z}:{}),...p,...b};continue}
      if(s?.category==='Zone Drop'&&z||s?.category==='Rare Drop'&&s.dropChance>=.002){const n=(await page(id)).map(t=>/^Dropped by (.*)/.exec(t)?.[1]).filter(t=>t&&t!=='a creature'&&!sellers.has(t)).map(clean);
        if(n.length===1){found[id]={k:'mob',w:n[0],...(z?{z}:{}),...p,...b};continue}}
      if(s?.category==='Zone Drop'&&z){found[id]={k:'zone',z,...p,...b};continue}
      if(s?.category==='Rare Drop'){found[id]={k:'world',...p,...b};continue}
      if(s?.category==='Quest'&&s.quests?.length){const q=s.quests[0];found[id]={k:'quest',w:q.name,...(/^(Alliance|Horde)$/.test(q.faction)?{f:q.faction}:{}),...b};continue}
      const l=await page(id),n=l.map(t=>/^Dropped by (.*)/.exec(t)?.[1]).filter(Boolean).filter(t=>t!=='a creature').map(clean),q=l.map(t=>/^Quest reward (.+)/.exec(t)?.[1]).find(Boolean),box=l.find(t=>/^(Treasure|Contained in|Found in) /.test(t));
      if(n.length&&(n.every(t=>sellers.has(t))||/ with /.test(need[id]||'')))found[id]={k:'sold',w:n.slice(0,3).join(' or '),...b};
      else if(n.length)found[id]={k:'npc',w:n.length>3?n.slice(0,2).join(', ')+' and others':n.join(' or '),...b};
      else if(l.includes('World drop'))found[id]={k:'world',...b};
      else if(q)found[id]={k:'quest',w:q,...b};
      else if(box)found[id]={k:'box',w:box.replace(/^(Treasure|Contained in|Found in) /,''),...b}}}
  const row=o=>'{\n'+Object.entries(o).map(([k,v])=>k+':'+JSON.stringify(v).replace(/"(\w+)":/g,'$1:')).join(',\n')+'}';
  fs.writeFileSync(path.join(__dirname,'..','src','costs.js'),`// Made by tools/costs.js on ${new Date().toISOString().slice(0,10)}.\n// By spell: v vendor price, w who sells it, f the only faction they sell to, old 1 when the price is from Classic, t trainer fee (copper), m price in Merchant's Favor.\nconst COSTS=${row(out)};\n// By recipe item: what it asks for besides the skill.\nconst NEEDS=${row(need)};\n// By recipe item, where it comes from: k mob, npc (a name that may be a creature or a vendor), zone, world, quest, box or sold (a vendor whose price isn't known); w name, z zone, p drop chance in Classic, f faction, b binds when picked up.\nconst FOUND=${row(found)};\n`);
  console.log(Object.keys(out).length+' recipes with a vendor or trainer price, '+Object.keys(need).length+' with a requirement, '+Object.keys(found).length+' with a source')})().catch(e=>{console.error(e.message);process.exit(1)});
