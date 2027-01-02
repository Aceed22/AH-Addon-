// ---------- recipes worth learning ----------
let lk=load('learn',{sort:'month',max:'',hide:[]});
const HOW={vendor:'Vendor',trainer:'Trainer',ah:'Auction house'};
// The cheapest way to get a recipe here. Auction prices are live, the other two come from costs.js.
function learnCost(r){
  const c=COSTS[r.spell]||{},o=[];if(c.t)o.push({how:'trainer',c:c.t});
  if(c.v&&!(c.f&&S.faction!=='neutral'&&c.f!==facName()))o.push({how:'vendor',c:c.v,id:r.taught_by[0],by:c.w,old:c.old,need:NEEDS[r.taught_by[0]]});
  for(const id of r.taught_by){const x=M.it.get(id);if(x?.minp)o.push({how:'ah',c:x.minp,id,need:NEEDS[id]})}
  return o.sort((a,b)=>a.c-b.c)[0]||null}
// Where to find a recipe nobody sells right now. Places you can go come before drops from anywhere.
const anywhere=f=>f.k==='world'||f.p<.002?1:0;
function learnFind(r){const l=r.taught_by.map(id=>({id,f:FOUND[id]})).filter(q=>q.f&&!(q.f.f&&S.faction!=='neutral'&&q.f.f!==facName())).sort((a,b)=>anywhere(a.f)-anywhere(b.f)||(b.f.p||0)-(a.f.p||0))[0];return l?{how:'find',c:0,id:l.id,f:l.f,need:NEEDS[l.id]}:null}
const odds=p=>!p?'':`, about 1 in ${p>.5?1:Math.round(1/p).toLocaleString()}`;
const foundText=f=>({mob:`Drops from ${f.w}${f.z&&f.z!==f.w?' in '+f.z:''}`,npc:`${/^an? /.test(f.w)?"Drops":"Comes"} from ${f.w}`,zone:`Drops in ${f.z}`,world:'Rare drop from many creatures',quest:`Quest reward: ${f.w}`,box:`Found in ${f.w}`,sold:`From ${f.w}, price not known`})[f.k]+odds(f.p);
// Merchant's Favor is earned with Waylaid Crates and can't be bought, so these are kept apart from gold prices. Alliance and Horde vendors charge the same.
const FAVOR={alchemy:['Nina Surefire','Apothecary Durelle'],blacksmithing:['Stondry Darkhammer','Gor’mak'],cooking:['Kalsey Sanden','Aza’bek'],enchanting:['Alynsia','Beneris'],engineering:['Fritz Fizzle','Fizzlefuse'],leatherworking:['Daniel Stitchsong','Pawani'],tailoring:['Mivin Shadowweave','Jim’bek']};
const favorBy=r=>S.faction==='neutral'?FAVOR[r.profession].join(' or '):FAVOR[r.profession][S.faction==='horde'?1:0];
// What the addon read from open vendor windows goes before the built-in list. Newest first, this faction's vendors before the other's.
function shops(){if(shops.of===dk.saves&&shops.at===S.faction)return shops.l;
  const own=s=>S.faction==='neutral'||s.f===facName(),l=(dk.saves||[]).flatMap(s=>Object.entries(s.db?.favor||{}).filter(([,v])=>v?.r).map(([n,v])=>({n,...v}))).sort((a,b)=>own(b)-own(a)||(b.t||0)-(a.t||0)).filter((s,i,a)=>a.findIndex(q=>q.n===s.n)===i);
  for(const s of l){s.own=own(s);s.p=new Set(RC.recipes.filter(r=>r.taught_by.some(id=>s.r[id])).map(r=>r.profession))}
  shops.of=dk.saves;shops.at=S.faction;return shops.l=l}
function learnFavor(r){
  for(const s of shops())for(const id of r.taught_by)if(s.r[id]>0)return {how:'favor',c:0,m:s.r[id],g:s.g?.[id]||0,id,by:s.own||!FAVOR[r.profession]?s.n:favorBy(r),t:s.t};
  // A vendor read in full that doesn't have it no longer sells it.
  if(shops().some(s=>s.own&&s.all&&s.p.has(r.profession)))return null;
  const m=COSTS[r.spell]?.m;return m&&FAVOR[r.profession]?{how:'favor',c:0,m,g:0,id:r.taught_by[0],by:favorBy(r)}:null}
const favorText=f=>`${f.m} Favor${f.g?' and '+gold(f.g):''}`,dayOf=t=>fmt(t,{day:'numeric',month:'short'});
// Without gold: for Favor first, then from drops and quests.
const learnFree=r=>learnFavor(r)||learnFind(r);
// Trainers' recipes carry no skill, so they use the skill where the recipe turns yellow, which comes a little later.
const skillOf=r=>r.skill||r.yellow||0;
const pupils=()=>allowed().filter(c=>!cc.off[c.key]&&Object.values(c.profs||{}).some(p=>p.n));
// Who can learn it now. A second character only helps when the recipe has a cooldown.
function learners(r){const l=pupils().filter(c=>c.profs[r.profession]?.n&&!c.R.has(r.spell));
  if(!(COOL[r.name]>=20)&&M.by.get(r.product).some(q=>who(q).length))return {now:[],later:[]};
  const ok=c=>!(c.profs[r.profession].skill<skillOf(r));return {now:l.filter(ok),later:l.filter(c=>!ok(c))}}
const trans=P=>P.cool>=20&&/^Transmute: /.test(P.r.name),weekOf=P=>P.cool?Math.min(Math.floor((P.cool>=20?168:35)/P.cool)*P.r.qty,Math.max(P.r.qty,P.vol.n*7)):P.n;
function learnRank(){
  if(M.learn)return M.learn;const mine=pupils(),profs=mine.length?[...new Set(mine.flatMap(c=>Object.keys(c.profs).filter(k=>c.profs[k].n)))]:ck.p,out=[];let later=0;
  for(const p of profs){
    // Transmutes may share one timer, so a new one only adds what it makes beyond the best one known.
    const top=new Map(),kn=mine.length?craftRank(p,null,r=>COOL[r.name]>=20&&who(r).length>0).filter(trans):[];for(const P of kn)for(const c of who(P.r))top.set(c,Math.max(top.get(c)||0,(P.net-P.cost)*weekOf(P)));
    const have=new Set();for(const find of[false,true]){const can=new Map(),ok=r=>{if(!r.spell||find&&have.has(r.product))return false;const b=learnCost(r),c=find?!b&&learnFree(r):b;if(!c)return false;if(!mine.length){can.set(r,{c,l:[]});return true}
      const l=learners(r);if(!l.now.length){if(l.later.length)later++;return false}can.set(r,{c,l:l.now});return true};
    for(const P of craftRank(p,null,ok)){if(!find)have.add(P.x.id);
      // A recipe is kept for months, so count no more than the usual margin of the last four weeks.
      const v=prices(P.x.id),d=[];for(let i=Math.max(0,M.N-28);i<M.N;i++)if(v?.[i]!=null&&P.sum[i]!=null)d.push(v[i]*(1-P.cut)-P.sum[i]);
      if(d.length<14)continue;const each=Math.min(P.profit,median(d)-P.tab),{c,l}=can.get(P.r),wk=weekOf(P);if(!(each>0))continue;
      let ls=l,week=each*wk;if(trans(P)&&l.length){const g=l.map(q=>[q,week-(top.get(q)||0)]).filter(q=>q[1]>0).sort((a,b)=>b[1]-a[1]);if(!g.length)continue;ls=g.map(q=>q[0]);week=g[0][1]}
      const use=week/wk*P.r.qty,o={P,r:P.r,c,l:ls,each,use,week,month:week*4-c.c,pay:Math.max(1,Math.ceil(c.c/use))};
      // Too dear to buy, but it can also be had another way: list it there and show the price.
      if(o.month<=0&&!find){const q=learnFree(P.r);if(!q)continue;o.c={...q,ah:c.c};o.month=week*4}if(o.month>0)out.push(o)}}}
  return M.learn={rows:out.sort((a,b)=>b.month-a.month),later}}
const recipeOf=o=>(o.c.id&&M.it.get(o.c.id)?.name)||o.r.name;

function viewLearn(){
  const el=$('p-learn'),mine=pupils(),profs=[...new Set(RC.recipes.filter(q=>q.product).map(q=>q.profession))].filter(p=>!['fishing','herbalism','skinning'].includes(p)).sort();
  el.innerHTML=`<h2>Recipes to learn</h2><p>${mine.length?'Recipes your characters don’t know yet that should earn back what they cost, whether you buy, earn or farm them.':'Recipes that should earn back what they cost, whether you buy, earn or farm them. Hide the ones you already know.'}</p>
  ${mine.length?`<fieldset class="pf"><legend>Your characters</legend>${allowed().filter(c=>Object.values(c.profs||{}).some(p=>p.n)).map(c=>`<label class="chk"><input type="checkbox" data-ch="${esc(c.key)}" ${cc.off[c.key]?'':'checked'}> ${esc(c.name)} <small>${Object.values(c.profs).map(p=>esc((p.name||'')+(p.skill?' '+p.skill:''))).join(', ')}</small></label>`).join('')}</fieldset>`:`<fieldset class="pf"><legend>Your professions</legend>${profs.map(p=>`<label class="chk"><input type="checkbox" data-lp="${p}" ${ck.p.includes(p)?'checked':''}> ${esc(RC.professions[p])}</label>`).join('')}</fieldset>`}
  <div class="acts"><label class="num">Most you’d pay, in gold <input id="lm" type="number" min="0" step="any" placeholder="any" value="${esc(lk.max)}"></label><label class="num">Order by <select id="lo"><option value="month">Gain in a month</option><option value="pay">Fewest crafts to pay back</option><option value="cost">Cheapest recipe</option></select></label></div><div id="lb"><p>Working out the recipes…</p></div>`;
  const m=M,keep=()=>save('learn',lk);$('lo').value=lk.sort;
  const list=()=>{if(M!==m||!$('lb'))return;const {rows,later}=learnRank(),cap=lk.max===''?Infinity:+lk.max*1e4,hid=rows.filter(o=>lk.hide.includes(o.r.spell)).length,shown=rows.filter(o=>!lk.hide.includes(o.r.spell));
    const key={month:o=>-o.month,pay:o=>o.pay,cost:o=>o.c.c}[lk.sort],all=shown.filter(o=>o.c.c&&o.c.c<=cap).sort((a,b)=>key(a)-key(b)||b.month-a.month),a=all.slice(0,30),fav=shown.filter(o=>o.c.how==='favor'),fa=(lk.sort==='cost'?[...fav].sort((a,b)=>a.c.m-b.c.m):fav).slice(0,50),fnd=shown.filter(o=>o.c.how==='find').sort((a,b)=>anywhere(a.c.f)-anywhere(b.c.f)),fi=fnd.slice(0,40);
    const from=c=>c.how==='vendor'?c.by?'Vendor: '+esc(c.by):'Vendor':HOW[c.how],link=(c,t)=>c.id?`<a href="https://umbralmarket.com/forever/item/${c.id}" target="_blank" rel="noopener">${t}</a>`:t,more=(l,t)=>t.length>l.length?`${l.length} of ${t.length} shown. `:'';
    const head=(get,pay)=>`<div class="scroll"><table class="stack"><thead><tr><th>Recipe</th>${mine.length?'<th>Who can learn it</th>':''}<th>${get}</th><th>Profit per craft</th>${pay?'<th>Pays for itself after</th>':''}<th>How many a week</th><th>${pay?'Gain':'Profit'} in a month</th><th></th></tr></thead><tbody>`;
    const row=(o,get,cell,pay)=>`<tr><td class="name" data-l="Recipe"><button class="il" data-lc="${o.r.spell}">${ico(o.r.product)}${esc(o.r.name)}</button><br><small>${esc(RC.professions[o.r.profession])}${o.r.skill?' '+o.r.skill:''}${o.c.need?'. Needs '+esc(o.c.need):''}</small></td>${mine.length?`<td data-l="Who">${esc(names(o.l).replace(' and ',' or '))}</td>`:''}<td data-l="${get}"><span>${cell}${o.c.ah?`<br><small>Or buy it for ${gold(o.c.ah)}</small>`:''}</span></td><td data-l="Per craft">${gold(o.use)}</td>${pay?`<td data-l="Pays back after">${o.pay.toLocaleString()} craft${o.pay>1?'s':''}</td>`:''}<td data-l="How many a week">${Math.round(weekOf(o.P)).toLocaleString()}</td><td data-l="${pay?'Gain':'Profit'} in a month"><b class="gd">${gold(o.month)}</b></td><td data-l=""><button class="txt" data-lh="${o.r.spell}" aria-label="Hide ${esc(o.r.name)}">${mine.length?'Hide':'I know this'}</button></td></tr>`,end='</tbody></table></div>';
    const also=o=>{const f=o.c.how==='ah'&&(learnFavor(o.r)||FOUND[o.c.id]);return f?`<br><small>${f.m?`Or ${f.m} Merchant’s Favor${f.g?' and '+gold(f.g):''}`:esc(foundText(f))}</small>`:''};
    $('lb').innerHTML=`<h3 class="ph2">Buy with gold</h3>${a.length?head('Recipe costs',1)+a.map(o=>row(o,'Recipe costs',`<b>${gold(o.c.c)}</b><br><small>${link(o.c,from(o.c))}${o.c.old?', Classic price':''}</small>${also(o)}`,1)).join('')+end:`<p>${!mine.length&&!ck.p.length?'Tick at least one profession.':cap<Infinity&&rows.length?'No recipe at that price earns its cost back within a month.':'No recipe earns its cost back within a month right now.'}</p>`}
    <p class="cap">${more(a,all)}“Gain in a month” is four weeks of crafting, minus the price of the recipe. “How many a week” is what should sell in one day, or every use of a cooldown, so you don’t flood the market. ${VOL(S.faction==='neutral')} Profit is after the auction cut, and never more than this craft’s usual profit over the last four weeks.</p>
    <p class="cap">The price is the cheapest of the auction house, a vendor or a trainer. Vendor and trainer prices are before any reputation discount. Trainer prices, and those marked “Classic price”, come from Classic, so check them in the game. Some vendors stock only one at a time.${mine.length?` Recipes another of your characters knows are left out, unless they have a long cooldown.${later?` So are ${later} that need a higher skill first.`:''} Transmutes may share one timer, so learn one at a time.`:''}</p>
    ${fa.length?`<h3 class="ph2">Buy with Merchant’s Favor</h3>${head('Costs')}${fa.map(o=>row(o,'Costs',`<b>${favorText(o.c)}</b><br><small>${link(o.c,esc(o.c.by))}${o.c.t?`, checked ${dayOf(o.c.t)}`:''}</small>`)).join('')}${end}
    <p class="cap">${more(fa,fav)}You earn Favor by filling Waylaid Crates, which give 5 to 40 each. Hand them in ${S.faction==='horde'?'at Durotar Supply and Logistics, just west of the Crossroads':S.faction==='neutral'?'at your faction’s camp, in Redridge or the Barrens':'at the Azeroth Commerce Authority, at Three Corners in Redridge'}, where the recipe vendors are too. Favor can’t be shared, so the character who learns the recipe has to earn it. The profit doesn’t take off what the crates cost you. ${dk.addon?`${fav.some(o=>!o.c.t)?'Prices without a “checked” date are from November 2026. ':''}Open a recipe vendor’s window in the game, then press Sync in the addon, and its prices and recipes update here.`:'Prices are from November 2026.'}</p>`:''}
    ${fi.length?`<h3 class="ph2">Only from drops and quests</h3>${head('Where it comes from')}${fi.map(o=>row(o,'Where it comes from',link(o.c,esc(foundText(o.c.f)))+(o.c.f.b?'<br><small>Binds when picked up</small>':''))).join('')}${end}
    <p class="cap">${more(fi,fnd)}Nobody is selling these on this auction house at a price that pays off. Ones you can go and farm come first, then rare drops from anywhere. “1 in 24” means about one drop in 24 kills. “Comes from” names who has it when nothing says whether they drop it or sell it. Chances and places come from Classic where it has the recipe, so they may differ in Forever. A recipe that binds when picked up has to drop for the character who will learn it. The others can turn up on the auction house, and then they move to the first list.</p>`:''}
    ${hid?`<p><button class="txt" id="lu">Show ${hid} hidden recipe${hid>1?'s':''}</button></p>`:''}`;
    if($('lu'))$('lu').onclick=()=>{lk.hide=[];keep();list();push()};
    $('lb').querySelectorAll('[data-lh]').forEach(b=>b.onclick=()=>{lk.hide.push(+b.dataset.lh);keep();list();push()});
    $('lb').querySelectorAll('[data-lc]').forEach(b=>b.onclick=()=>{const o=rows.find(q=>q.r.spell===+b.dataset.lc),c=cfg(o.P.x.id);c.on=true;c.off=false;const i=o.P.rs.indexOf(o.r);if(c.r!==i){c.r=i;c.make=[]}c.at='';save('crafts',crafts);open(o.P.x.id)})};
  el.querySelectorAll('[data-lp]').forEach(i=>i.onchange=()=>{ck.p=[...el.querySelectorAll('[data-lp]:checked')].map(j=>j.dataset.lp);save('bestcraft',ck);M.learn=null;$('lb').innerHTML='<p>Working out the recipes…</p>';setTimeout(list,20)});
  $('lm').onchange=e=>{lk.max=e.target.value!==''&&+e.target.value>=0?e.target.value:'';keep();list();push()};$('lo').onchange=e=>{lk.sort=e.target.value;keep();list()};
  setTimeout(list,30)}
// The same list for the addon.
const learnOut=()=>{const l=learnRank().rows.filter(o=>!lk.hide.includes(o.r.spell)),pick=(f,n)=>l.filter(f).slice(0,n);
  return [...pick(o=>o.c.c&&(lk.max===''||o.c.c<=+lk.max*1e4),40),...pick(o=>o.c.how==='favor',40),...pick(o=>o.c.how==='find'&&!anywhere(o.c.f),20),...pick(o=>o.c.how==='find'&&anywhere(o.c.f),10)].map(o=>({s:o.r.spell,n:recipeOf(o),c:o.c.c,h:o.c.how,...(o.c.id?{i:o.c.id}:{}),...(o.c.by?{w:o.c.by}:{}),...(o.c.need?{q:o.c.need}:{}),...(o.c.m?{f:o.c.m}:{}),...(o.c.g?{g:o.c.g}:{}),...(o.c.f?{d:foundText(o.c.f)}:{}),...(o.c.f?.b?{b:1}:{}),u:Math.round(o.use),k:o.pay,m:Math.round(o.month),l:o.l.map(c=>c.name)}))};
