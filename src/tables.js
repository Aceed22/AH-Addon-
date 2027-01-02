// ---------- crafting tables, the Salt Shaker and crafts that feed other crafts ----------
// Which recipes need a placed crafting table, by spell. From classicwowforever.com, 2027-01-01. What the addon reads in the game wins over this list.
const TABLES={
"Alchemy Laboratory":{id:279990,by:'alchemy',need:300,r:[17632,17634,17635,17636,17637,17638,1293559,1293560,1293561,1293562]},
"Fermenter":{id:279970,by:'alchemy',need:140,r:[3449,3454,11456,11473,1249632]},
"Sewing Machine":{id:279945,by:'leatherworking',need:300,r:[19054,19093,19094,19095,19097,19106,19107,22921,22922,22923,22926,22927,22928,23629,23704,23706,23707,24654,24703,24846,24847,24848,24849,24850,24851,26279,1213717,1213720,1213723,1213726,1213728,1213731,1213751,1254967,1254968,1254969,1254970,1255012,1255013,1255014,1255015,1255016,1255017,1292920,1292921,1292923,1292924,1292925,1292926,1292927,1292928,1292929,1292930,1292931,1292932,1292933,1292934,1292935,1292936,1292937,1292938,1292939,1292940,1292965,1292966,1292967,1292968,1292969,1292970,1292971,1292972,1292973,1292974,1292975,1292976,1297126,1297127,1297128,1297129,1297130,1297131,1297132,1297133,1297134,1297135,1297136,1297137,1299914,1299915,1299916,1299917,1306526,1306527,1306528,1306529,1306530,1306531,1306532]},
"Tanning Rack":{id:279941,by:'leatherworking',need:125,r:[3778,10619,10621,10630,10632,10647,10650,19047,19050,22711,23399,1255000,1255001,1255002,1255003,1255004,1255005,1255006,1255007,1255008,1255009,1255010,1255011,1255060,1255061,1255062,1255063,1255064,1255065,1255066,1255067,1255068,1255069,1255070,1255071,1255075,1255076,1255077,1255078,1255079,1255080,1255081,1255082,1255083,1255084,1255085,1255086,1255087]},
"Loom":{id:279959,by:'tailoring',need:300,r:[18454,18455,18456,18457,18458,20849,22866,23663,23665,23666,23667,24901,24902,24903,463972,1257495,1292941,1292942,1292943,1292944,1292957,1292958,1292959,1292960,1292961,1292962,1292963,1292964,1292977,1292978,1292979,1292980,1297120,1297121,1297122,1297123,1297124,1297125,1306540,1306541,1306542,1306543,1306544,1306545]},
"Spinning Wheel":{id:279943,by:'tailoring',need:140,r:[3862,8770,12067,12070,12092,18422,18436,18440,18447,18448,18452,19435,22867,22868,22869,22870,22902,23662,23664,26086,1257419,1257420,1257421,1257422,1257423,1257424,1257426,1257427,1257428,1257429,1257430,1257431,1257436,1257437,1257438,1257439,1257440,1257441,1257444,1257445,1257446,1257447,1257448,1257449,1257450,1257451,1257452,1257453,1257454,1257455,1257456,1257457,1257458,1257459,1257460,1257461,1257466,1257467,1257468,1257469,1257470,1257471,1257473,1257474,1257475,1257476,1257477,1257478,1257479,1257480,1257481,1257482,1257483,1257484]},
"Master Forge":{id:279955,by:'blacksmithing',need:300,r:[16724,16729,16741,16742,16744,16745,16986,16987,16988,16990,16992,16993,16994,16995,23633,27585,27829,27830,27832,28461,28462,28463,1213709,1213711,1213715,1213746,1252344,1252345,1252346,1252347,1252348,1252349,1252350,1252366,1252367,1252368,1292945,1292946,1292947,1292948,1292949,1292950,1292951,1292952,1292953,1292954,1292955,1292956,1292981,1292982,1292983,1292984,1292985,1292986,1292987,1292988,1297138,1297139,1297140,1297141,1297142,1297143,1306533,1306534,1306535,1306536,1306537,1306538,1306539]},
"Arcane Forge":{id:279987,by:'enchanting',need:300,r:[1248650,1249128,1249152,1249154,1306520,1306521,1306522,1306523,1306524,1306525]},
"Anarchist's Workbench":{id:279989,by:'engineering',need:300,r:[1266930,1266931,1266932,1266933,1266941,1266942,1266943,1293849,1293850,1306546,1306547,1308178,1308179,1308180,1308182,1308183,1308184,1308185,1308186]},
"Iron Oven":{id:279982,by:'cooking',need:300,r:[18240,18242,18244,18245,18246,18247,24801,25659,1250143,1250144,1250145,1250146,1250147,1250148,1250149,1250152,1250158,1294014]},
"Molten Foundry":{id:279952,by:'mining',need:300,r:[1306126]},
};
const SHOP={blacksmithing:'Anvil',mining:'Forge',cooking:'Cooking fire'}; // found in towns, so free
const TABLE_SECS=900,NEEDS_TABLE=new Map(Object.entries(TABLES).flatMap(([s,t])=>t.r.map(r=>[r,s])));
// The price source doesn't list what a Salt Shaker does. The spell number only has to be unique here and in the addon.
const SALT={name:'Refined Deeprock Salt',product:15409,profession:'leatherworking',qty:1,reagents:[[8150,1]],spell:19566,skill:250,tool:15846,taught_by:[15846]};
const addSalt=R=>{if(!R.recipes.some(r=>r.product===SALT.product))R.recipes.push(SALT)};
const ownsTool=(c,r)=>!!c.tools?.[r.tool]&&(c.profs?.[r.profession]?.skill||0)>=r.skill;

// What the addon saw in the profession window: {t: seconds a craft takes, s: what it has to be near}.
const seenCraft=r=>{for(const s of dk.saves||[]){const g=s.db?.craftInfo?.[r.spell];if(g)return g}return null};
function stationOf(r){const g=seenCraft(r);if(g?.s!=null)return Object.keys(TABLES).find(k=>g.s.includes(k))||g.s||null;
  return NEEDS_TABLE.get(r.spell)||SHOP[r.profession]||null}
// Players count on 35 flasks in the 15 minutes a table stands. The rest are cautious guesses until the addon has read the real times.
const secsOf=r=>{const g=seenCraft(r),x=M.it.get(r.product);return g?.t>0?g.t:/^Flask /.test(r.name)?TABLE_SECS/35:x&&(x.cls===2||x.cls===4)?45:10};
const anyCrew=()=>CH.length>0&&crew().length>0,canMake=r=>anyCrew()?who(r).length>0:ck.p.includes(r.profession);

// The cheapest way to get each material: buy it, or make it with a recipe your characters know that has no cooldown.
// 5% cheaper is the least that is worth the extra step. Runs a few times so a craft can build on another craft.
// noTab: the same without any craft that needs a placed crafting table.
function chains(noTab){
  const key=anyCrew()?'':ck.p.join();if(M.chain&&M.chainKey===key)return noTab?M.chainNT:M.chain;
  M.chainKey=key;M.best=M.bestN=M.learn=M.tables=undefined;M.chain=new Map();M.chainNT=new Map();buildChains(M.chainNT,true);buildChains(M.chain,false);return noTab?M.chainNT:M.chain}
function buildChains(c,noTab){
  const unitOf=m=>Math.min(M.it.get(m)?.mkt??Infinity,c.get(m)?.cost??Infinity);
  const used=M.used??=[...new Set(RC.recipes.flatMap(r=>r.product?r.reagents.map(q=>q[0]):[]))].filter(id=>M.by.has(id));
  const todo=used.map(id=>[id,M.by.get(id).map((r,i)=>({r,i})).filter(o=>!COOL[o.r.name]&&canMake(o.r)&&!(noTab&&needsTable(o.r)))]).filter(o=>o[1].length);
  for(let k=0;k<5;k++)for(const [id,l] of todo){let b=null;
    for(const {r,i} of l){const s=stationOf(r);let t=TABLES[s]?(M.it.get(TABLES[s].id)?.mkt||0)/10:0;for(const [m,q] of r.reagents)t+=unitOf(m)*q;t/=r.qty;if(!b||t<b.cost)b={r,i,cost:t}}
    if(isFinite(b.cost)&&b.cost<.95*(M.it.get(id)?.mkt??Infinity))c.set(id,b);else c.delete(id)}}
const needsTable=r=>!!TABLES[stationOf(r)];
const unitOf=(m,noTab)=>Math.min(M.it.get(m)?.mkt??Infinity,(noTab?M.chainNT:M.chain)?.get(m)?.cost??Infinity);
// Your own choice on an item's page comes first, then a price you typed, then whichever is cheaper.
function makes(c,m){const l=chains(c.noTab);if(c.make.includes(m)){const o=l.get(m)||M.by.get(m).map((r,i)=>({r,i})).find(o=>!c.noTab||!needsTable(o.r));if(o)return o}return c.own[m]==null&&!c.buy?.includes(m)?l.get(m)||null:null}

// One table: what it costs to buy, and to make if someone knows how.
function tableOf(s){const k=M.tables??=new Map();if(k.has(s))return k.get(s);
  const t=TABLES[s],x=M.it.get(t.id),r=M.by.get(t.id)?.find(canMake);chains();
  const buy=x?.mkt??null,make=r?r.reagents.reduce((a,[m,q])=>a+unitOf(m)*q,0)/r.qty:Infinity,how=isFinite(make)&&make<(buy??Infinity)?'make':buy==null?null:'buy';
  const o={s,...t,x,recipe:r,make,buy,how,cost:how==='make'?make:buy??0};k.set(s,o);return o}
// The tables one batch needs when it is made in one go.
function tabsFor(P,n){const t=new Map(),add=(r,crafts)=>{const s=stationOf(r);if(TABLES[s])t.set(s,(t.get(s)||0)+crafts*secsOf(r))};
  for(const s of P.subs)add(s.r,Math.ceil(s.q*n/s.r.qty-1e-6));add(P.r,Math.ceil(n/P.r.qty));
  return [...t].map(([s,sec])=>{const k=Math.max(1,Math.ceil(sec/TABLE_SECS-1e-6)),T=tableOf(s);return {s,k,sec,T,cost:k*T.cost}})}
const tabCost=(P,n)=>n>0?tabsFor(P,n).reduce((a,t)=>a+t.cost,0):0;
const a_=s=>(/^[AEIOU]/.test(s)?'an ':'a ')+s,tablesText=(k,s)=>k===1?a_(s):`${k} × ${s}`;
const listAnd=l=>l.length<2?l.join(''):l.slice(0,-1).join(', ')+' and '+l.at(-1);
const tableHow=T=>T.how==='make'?`make it${T.recipe&&who(T.recipe).length?' on '+esc(names(who(T.recipe)).replace(' and ',' or ')):''} for about ${gold(T.make)} each${T.buy?`, as buying costs ${gold(T.buy)}`:''}`:T.how?`buy ${T.recipe?'it, which is cheaper than making it,':'it'} for about ${gold(T.buy)} each`:'none are for sale right now, so its cost isn’t counted';
const tableTime=s=>s<60?'The crafting takes under a minute.':`The crafting takes about ${Math.round(s/60)} minute${Math.round(s/60)>1?'s':''}.`;
const tableNote=()=>'A crafting table stands for 15 minutes and everyone in your camp can use it. Put it next to a lit campfire, outside cities. Each character can place one camp item an hour.'+((dk.saves||[]).some(s=>Object.keys(s.db?.craftInfo||{}).length)?'':' Craft times here are estimates'+(D?' until the addon has read yours: open each profession window once in the game.':'.'));

// Turns a craft plan into whole crafts: what to buy, what to make first, who makes it and which tables to place.
// Materials you own are used up before anything is bought or made for them.
function finish(q){
  const out=q.out,own=new Map(),spare=new Map(),uses=new Map(),groups=new Map(),jobs=[];let steps=new Map(),mid=0;
  const have=(id,n)=>{if(!own.has(id))own.set(id,spareOf(id));const h=Math.max(0,Math.min(n,own.get(id)));own.set(id,own.get(id)-h);return h};
  const buy=(id,n,each,c,o={})=>{if(!(n>0))return;const any=c.any||(o.any&&!c.now),k=any?'any':c.bd,h=o.own?0:have(id,n);if(!groups.has(k))groups.set(k,{ts:any?today0():c.bd,any,m:new Map()});
    const g=groups.get(k).m,e=g.get(id)||{id,name:M.it.get(id)?.name||o.name||'Item '+id,own:!!o.own,table:!!o.table,n:0,have:0,t:0};e.n+=n-h;e.have+=h;e.t+=n*each;g.set(id,e);c.spent+=n*each};
  const step=(id,r,k,c,last)=>{const e=steps.get(r)||{id,r,k:0,n:0,last:false,fo:new Set()};e.k+=k;e.n+=k*r.qty;if(last){e.last=true;e.c=c}else e.fo.add(c.x.name);steps.set(r,e);
    const s=stationOf(r);if(TABLES[s])jobs.push({s,sec:k*secsOf(r),c,bd:c.bd,sd:Math.max(c.bd,c.sd)})};
  // Cooldown uses someone has before the item is due, keeping one for a cooldown craft the plan also sells.
  const locked=r=>/^Transmute: /.test(r.name)?new Set(out.filter(c=>c.P.cool&&/^Transmute: /.test(c.P.r.name)&&c.P.r!==r).flatMap(c=>c.P.crew||[])):new Set();
  const left=(r,end)=>{const now=Date.now()/1000,l=who(r).filter(c=>!locked(r).has(c));let n=0;for(const c of l){const a=Math.max(now,readyAt(c,r));if(end>=a)n+=Math.min(freeOf(c,r,COOL[r.name]),Math.floor((end-a)/3600/COOL[r.name])+1)}
    return Math.max(0,n-(uses.get(r)||0)-(out.some(c=>c.P.r===r)?1:0))};
  const need=(m,n,c,seen)=>{
    const y=c.P.mats.find(o=>o.id===m),mk=seen.includes(m)?null:makes(c.P.c,m);
    if(y?.own!=null)return buy(m,n,y.own,c,{own:1,name:y.name});
    if(mk){const u=mk.cost??unitOf(m,c.P.c.noTab);let h=have(m,n);mid+=h*u;c.spent+=h*u;n-=h;h=Math.min(n,spare.get(m)||0);if(h){spare.set(m,spare.get(m)-h);n-=h}
      if(!(n>0))return;const k=Math.ceil(n/mk.r.qty-1e-6);spare.set(m,(spare.get(m)||0)+k*mk.r.qty-n);for(const [i,q] of mk.r.reagents)need(i,q*k,c,[...seen,m]);return step(m,mk.r,k,c)}
    const cr=COOLED().get(m)?.find(r=>!seen.includes(m)&&who(r).length&&r.reagents.reduce((t,[i,q])=>t+unitOf(i)*q,0)<.9*r.qty*(M.it.get(m)?.mkt||0));
    if(cr){if(!own.has(m))own.set(m,spareOf(m));const k=Math.min(Math.floor(Math.max(0,n-own.get(m))/cr.qty),left(cr,c.now?Date.now()/1000+hoursToday()*1800:c.sany?c.bd+DAY/2:c.sd));
      if(k>0){uses.set(cr,(uses.get(cr)||0)+k);for(const [i,q] of cr.reagents)buy(i,q*k,M.it.get(i)?.mkt||0,c,{any:1});step(m,cr,k,c);n-=k*cr.qty}}
    buy(m,n,y?y.lvl*c.f:M.it.get(m)?.mkt||0,c,{name:y?.name})};
  const order=[...out].sort((a,b)=>(a.P.cool?1:0)-(b.P.cool?1:0)||a.bd-b.bd);
  for(const c of order){c.spent=c.tab=0;c.f=c.cost/(c.P.mats.reduce((t,y)=>t+y.q*y.lvl,0)||1);
    const u=uses.get(c.P.r);if(u&&!c.fixed){const all=(c.P.crew||[]).reduce((t,w)=>t+(c.now?usesToday(w,c.P):freeOf(w,c.P.r,c.P.cool)),0);c.n=Math.max(1,Math.min(c.n/c.step,all-u))*c.step}
    const k=Math.ceil(c.n/c.P.r.qty-1e-6);for(const [i,a] of c.P.r.reagents)need(i,a*k,c,[c.x.id]);step(c.x.id,c.P.r,k,c,true)}
  // Crafts at the same table share it when one day suits them all.
  const tables=[];for(const s of new Set(jobs.map(j=>j.s))){let l=jobs.filter(j=>j.s===s).sort((a,b)=>a.sd-b.sd);const T=tableOf(s);
    while(l.length){const end=l[0].sd,g=l.filter(j=>j.bd<=end),sec=g.reduce((t,j)=>t+j.sec,0),k=Math.max(1,Math.ceil(sec/TABLE_SECS-1e-6)),on=Math.max(...g.map(j=>j.bd));l=l.filter(j=>j.bd>end);
      const any=g.every(j=>j.c.any),t={s,T,k,sec,on,any,fo:[...new Set(g.map(j=>j.c.x.name))]};tables.push(t);
      const z={x:{name:s},bd:on,sd:on,any,spent:0,f:1,P:{c:{make:[],own:{}},mats:[],cool:0}};
      if(T.how==='make'){const h=have(T.id,k);mid+=h*T.cost;z.spent+=h*T.cost;t.have=h;if(k>h){const was=steps;steps=new Map();const kk=Math.ceil((k-h)/T.recipe.qty);for(const [i,a] of T.recipe.reagents)need(i,a*kk,z,[T.id]);step(T.id,T.recipe,kk,z);steps.get(T.recipe).table=true;
        for(const [r,e] of was){const o=steps.get(r);if(o){o.k+=e.k;o.n+=e.n;e.fo.forEach(f=>o.fo.add(f));if(e.last){o.last=true;o.c=e.c}}else steps.set(r,e)}}}
      else if(T.how)buy(T.id,k,T.cost,z,{table:1,name:s});
      t.cost=z.spent;for(const j of g)j.c.tab+=t.cost*j.sec/sec}}
  const items=[...groups.values()].sort((a,b)=>a.ts-b.ts||(a.any?-1:1)).map(w=>({ts:w.ts,any:w.any,items:[...w.m.values()].sort((a,b)=>a.table-b.table||b.t-a.t).map(e=>({...e,each:e.t/(e.n+e.have)}))}));
  const haveT=mid+items.reduce((t,w)=>t+w.items.reduce((s,e)=>s+e.have*e.each,0),0),tcost=tables.reduce((t,z)=>t+z.cost,0);
  for(const c of out)c.profit=c.n*c.sale*(1-c.cut)-c.spent-c.tab;
  return {buys:items,steps:[...steps.values()],tables,tcost,have:haveT,cost:out.reduce((t,c)=>t+c.spent+c.tab,0)}}
const COOLED=()=>{if(M.cooled)return M.cooled;const m=M.cooled=new Map();for(const r of RC.recipes)if(r.product&&COOL[r.name]>=20)m.set(r.product,[...(m.get(r.product)||[]),r]);return m};
// Who makes a step. A cooldown is shared out, anything else can be made by any of them.
function stepWho(e){const cool=COOL[e.r.name],l=(e.last&&e.c?.P.crew)||who(e.r);return !l.length?'':cool>=20?share(e.n,e.r.qty,l,e.r,cool):names(l).replace(' and ',' or ')}
const stepFor=e=>e.table?'':e.fo.size?listAnd([...e.fo]):'';
