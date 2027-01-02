// ---------- desktop app: characters, scans and the addon ----------
// Everything here stays quiet in a plain browser, where self.desktop doesn't exist.
const D=self.desktop||null,cc=load('chars',{off:{},only:true,own:true});
let dk={saves:[]},CH=[];
const facName=()=>S.faction==='horde'?'Horde':'Alliance';
function readSaves(st){dk=st;CH=[];
  for(const s of st.saves||[])for(const [k,c] of Object.entries(s.db?.chars||{}))if(c&&c.name){const R=new Set();for(const p of Object.values(c.profs||{}))for(const i in p.recipes||{})R.add(+i);
    if(ownsTool(c,SALT))R.add(SALT.spell);
    CH.push({...c,key:s.account+'|'+k,acc:s.account,R})}
  CH.sort((a,b)=>a.name<b.name?-1:1)}
const allowed=()=>CH.filter(c=>S.faction==='neutral'||!c.faction||c.faction===facName()),crew=()=>allowed().filter(c=>!cc.off[c.key]&&c.R.size);
const scoped=()=>cc.only&&crew().length>0;
const who=r=>r?.spell?crew().filter(c=>c.R.has(r.spell)):[];
const knows=r=>!scoped()||who(r).length>0;
const craftsIt=id=>{const c=crafts[id];return !!(c?.on||(!c?.off&&(M.by.get(id)||[]).some(r=>who(r).length)))};
const myProfs=()=>scoped()?[...new Set(RC.recipes.filter(r=>r.product&&who(r).length).map(r=>r.profession))]:ck.p;
const hiddenCraft=P=>!scoped()&&ck.hide.includes(P.x.id);
const names=l=>l.length<2?l.map(c=>c.name).join(''):l.slice(0,-1).map(c=>c.name).join(', ')+' and '+l.at(-1).name;
const readyAt=(c,r)=>Math.max(0,+(c.cd?.[r.spell]||0));
// Uses of a cooldown each character gets in the next week, counting one that is still running.
const usesOf=(c,r,cool)=>cool>=20?Math.max(0,Math.floor((168-Math.max(0,(readyAt(c,r)-Date.now()/1000)/3600))/cool)):7;
function share(n,step,l,r,cool){const k=l.map(c=>({c,n:0,max:cool?freeOf(c,r,cool)*step:Infinity}));for(let left=n,g=0;left>0&&g<1e4;g++){const t=k.filter(q=>q.n<q.max).sort((a,b)=>a.n-b.n)[0];if(!t)break;t.n+=step;left-=step}
  const u=k.filter(q=>q.n);return u.length===1?u[0].c.name:u.map(q=>`${q.c.name} ${q.n}`).join(', ')}
// When the last of n uses is done, with every character crafting side by side.
function doneAt(bd,rounds,cool,l,r){const w=Math.max(0,...l.map(c=>readyAt(c,r)-bd))/3600;return bd+Math.ceil((w+Math.max(0,rounds-1)*cool)/24)*DAY}
function owned(id){if(!cc.own)return 0;let n=0;const acc=new Set();for(const c of allowed()){if(cc.off[c.key])continue;n+=(c.bags?.[id]||0)+(c.bank?.[id]||0);acc.add(c.acc)}
  for(const s of dk.saves||[])if(acc.has(s.account))n+=s.db?.warband?.[id]||0;return n}
function scanOf(id){let b=null;for(const s of dk.saves||[]){const z=s.db?.scan?.[facName()],p=z?.prices?.[id];if(S.faction!=='neutral'&&p){const t=p[2]>0?z.at-p[2]*DAY:Math.min(z.at,z.scanned||z.at);if(!b||t>b.t)b={p:p[1],t}}}return b}
const ago=t=>{const m=Math.max(0,Math.round((Date.now()/1000-t)/60));return m<60?`${m||1} minute${m>1?'s':''} ago`:m<2880?`${Math.round(m/60)} hour${Math.round(m/60)>1?'s':''} ago`:`${Math.round(m/1440)} days ago`};
function crewPick(){const l=allowed().filter(c=>c.R.size);return `<fieldset class="pf"><legend>Your characters</legend>${l.map(c=>`<label class="chk"><input type="checkbox" data-ch="${esc(c.key)}" ${cc.off[c.key]?'':'checked'}> ${esc(c.name)} <small>${Object.values(c.profs||{}).map(p=>esc(p.name||'')).join(', ')}</small></label>`).join('')}</fieldset>`}
const saveChars=()=>{save('chars',cc);resetPlans();render();push()};
document.addEventListener('change',e=>{const k=e.target.dataset?.ch;if(k){if(e.target.checked)delete cc.off[k];else cc.off[k]=1;saveChars()}});

// The plan you chose, in the shape the addon reads.
function usePlan(q,ty,title,fix){const buy=[],cr=!!q.out[0].P;let k=0;
  const add=(id,n,have,max,any,ts,table)=>buy.push({key:String(++k),id,n,own:have,max:Math.ceil(max),when:q.now?'Today':any?'Any day, from now':span(ts),from:any?0:ts,...(table?{table:1}:{})});
  if(cr)for(const g of q.buys)for(const e of g.items){if(e.t>0)add(e.id,e.n,e.have,e.each,g.any,g.ts,e.table)}
  else for(const c of [...q.out].sort((a,b)=>a.bd-b.bd))add(c.x.id,c.n,0,c.cost,c.any,c.bd);
  const np={id:String(Date.now()),title,type:ty,goal:q.own?'own':q.now?'today':'week',...(q.own?{ownw:gp.ownw||''}:{}),made:Math.floor(Date.now()/1000),house:S.region+M.house,spend:Math.round(q.cost-(q.have||0)),profit:Math.round(q.profit),where:ty==='neutral'||ty==='ncraft'?'Neutral auction house':'On '+facName(),
    buy:buy.filter(b=>b.n>0),craft:cr?craftRows(q):[],
    sell:[...q.out].sort((a,b)=>a.sd-b.sd).map(c=>({id:c.x.id,n:c.n,price:Math.round(c.sale),v:c.vol.guess?0:Math.max(.1,+c.vol.day.toFixed(1)),when:c.now&&!c.later?'Today, as soon as you have them':c.sany?'Any day, once you have them':span(c.sd),from:c.sd,...(c.sany?{any:1}:{})}))};fix?.(np);return addPlan(np)}
// How many uses of a cooldown a step takes from each character. '*' when we don't know who makes it.
function usesIn(e){const cool=COOL[e.r.name];if(!(cool>=20))return {};const l=(e.last&&e.c?.P.crew)||who(e.r),o={};if(!l.length)return {cu:{'*':e.k}};
  let n=e.k;const max=new Map(l.map(c=>[c,freeOf(c,e.r,cool)]));while(n>0){const c=l.filter(c=>(o[c.key]||0)<max.get(c)).sort((a,b)=>(o[a.key]||0)-(o[b.key]||0))[0];if(!c)break;o[c.key]=(o[c.key]||0)+1;n--}return {cu:o}}
// One row an item, in the order to make them. Tables to place go on the row of the first craft that needs them.
function craftRows(q){const m=new Map(),told=new Set();for(const e of q.steps){const st=stationOf(e.r),f=stepFor(e),o=m.get(e.id);if(o){o.n+=e.n;if(f&&!o.fo)o.fo=f;continue}
    const t=TABLES[st]&&!told.has(st)?q.tables.filter(t=>t.s===st).reduce((a,t)=>a+t.k,0):0;if(t)told.add(st);
    m.set(e.id,{id:e.id,s:e.r.spell,n:e.n,who:stepWho(e),...(f?{fo:f}:{}),...(st?{st}:{}),...(t?{tn:t}:{}),...(e.last?{}:{sub:1}),...usesIn(e)})}
  return [...m.values()]}

// Where a recipe is made, and the table's cost for each item when one table is used for a full 15 minutes or a day's sales.
function stationFor(r){const s=stationOf(r);if(!s)return {};if(!TABLES[s])return {st:s};const x=M.it.get(r.product),n=Math.max(1,Math.min(Math.floor(TABLE_SECS/secsOf(r)),Math.floor(volume(x,null,null,r.qty).n/r.qty)));return {st:s,tb:1,g:Math.round(tableOf(s).cost/n/r.qty)}}

// What the addon shows in the game. Worked out in small slices so the page stays responsive.
let pushT,pushing=0;
function push(now){if(!D)return Promise.resolve();clearTimeout(pushT);return new Promise(ok=>pushT=setTimeout(()=>exportData().then(ok,e=>ok({error:e.message})),now?0:2500))}
async function exportData(){
  if(!M||!dk.addon)return {skipped:1};const m=M,my=++pushing,items={},recipes={};let n=0;
  for(const x of M.it.values()){if(++n%150===0){await new Promise(r=>setTimeout(r));if(M!==m||my!==pushing)return {skipped:1}}
    const o=items[x.id]={n:x.name,p:Math.round(x.mkt),...(x.sold>=1?{v:Math.round(salesOf(x).day)||1}:{}),...(VENDOR[x.id]==null?{u:1}:{})},F=liquid(x)||x.sold>=5||watch.includes(x.id)?flip(x.id):null;if(!F)continue;
    const h=M.hours.get(x.id),a=h&&bestTime(nextDay(F.t.buy),h,'buy'),b=h&&bestTime(nextDay(F.t.sell),h,'sell');
    o.b=a?a.txt:wn(F.t.buy);o.s=b?b.txt:wn(F.t.sell);o.lo=Math.round(F.cost);o.hi=Math.round(F.sale)}
  for(const r of RC.recipes)if(r.product&&r.spell&&M.it.has(r.product))recipes[r.spell]={p:r.product,q:r.qty,r:r.reagents.flat(),n:r.name,f:r.profession,...(COOL[r.name]?{c:COOL[r.name]}:{}),...(r.tool?{t:r.tool,k:r.skill}:{}),...stationFor(r)};
  const best=ranked(false).filter(P=>!hiddenCraft(P)&&P.profit>0&&P.r.spell).sort((a,b)=>b.profit*b.n-a.profit*a.n).slice(0,40).map(P=>({s:P.r.spell,p:Math.round(P.profit),n:P.n,...(P.vol.guess?{}:{v:Math.max(.1,+P.vol.day.toFixed(1))}),...(P.subs.length?{m:P.subs.map(s=>s.id)}:{}),b:P.mt&&P.mt.level!=='weak'?wn(P.mt.buy):'any day',t:P.pt&&P.pt.level!=='weak'?wn(P.pt.sell):'any day'}));
  return D.write({v:1,made:M.ts,house:S.faction==='neutral'?'Neutral':facName(),zone:zname(),cut:M.cut,items,recipes,best,learn:learnOut(),own:ownOut(),hrs:listHours(),watch,...(l=>l.length?{plan:l[0],plans:l}:{})(plansOut())})}

// Profit from the auction mail the addon read.
function profitOf(since){
  const paid=new Map(),made=new Map(),rows=new Map(),z={sales:0,cut:0,spent:0,known:0,cost:0,lost:0};const idOf=q=>q.id||(M.byName??=new Map(M.names.map(x=>[x.name,x.id]))).get(q.name);
  const L=k=>(dk.saves||[]).flatMap(s=>Object.values(s.db?.[k]||{}));
  for(const b of L('buys')){const i=idOf(b);if(i){const a=paid.get(i)||[0,0];a[0]+=b.n;a[1]+=b.gold;paid.set(i,a)}if(b.t>=since)z.spent+=b.gold}
  for(const s of dk.saves||[])for(const k in s.db?.crafted||{}){const r=RC.recipes.find(q=>q.spell===+k);if(r)made.set(r.product,r)}
  const each=i=>{const a=paid.get(i);return a?a[1]/a[0]:null},cost=(i,d=0)=>{const r=d<6?made.get(i):null;if(!r)return each(i);let t=0;for(const [m,q] of r.reagents){const p=each(m)??cost(m,d+1)??M.it.get(m)?.mkt;if(p==null)return null;t+=p*q}return t/r.qty};
  for(const s of L('sales'))if(s.t>=since){const i=idOf(s),k=i||s.name,r=rows.get(k)||{id:i,name:s.name,n:0,net:0};r.n+=s.n;r.net+=s.gold-s.cut;rows.set(k,r);z.sales+=s.gold;z.cut+=s.cut}
  for(const r of rows.values()){const c=r.id?cost(r.id):null;if(c!=null){r.cost=c*r.n;z.cost+=r.cost;z.known+=r.net}}
  for(const e of L('expired'))if(e.t>=since)z.lost+=e.dep||0;z.profit=z.known-z.cost-z.lost;return {rows:[...rows.values()].sort((a,b)=>b.net-a.net),z}}

let pspan=7;
function viewChars(){
  const el=$('p-chars'),a=dk.addon,l=CH,prof=c=>Object.entries(c.profs||{}).map(([k,p])=>`${esc(p.name||RC.professions[k]||k)}${p.skill?' '+p.skill:''}, ${p.n} recipes`).join('<br>')||'None saved yet';
  const cds=c=>{const o=[];for(const r of RC.recipes)if(r.spell&&COOL[r.name]>=20&&c.R.has(r.spell)){const w=readyAt(c,r)-Date.now()/1000;o.push({r,w,v:M.it.get(r.product)?.mkt||0})}o.sort((p,q)=>q.v-p.v);return o.slice(0,4).map(({r,w})=>`${esc(r.name.replace('Transmute: ',''))}: ${w>0?`ready ${fmt(Date.now()/1000+w,{weekday:'short',hour:'numeric',minute:'2-digit'})}`:'<b class="gd">ready</b>'}`).join('<br>')||'–'};
  const {rows,z}=profitOf(pspan?Date.now()/1000-pspan*DAY:0);
  el.innerHTML=`<h2>Your characters</h2>
  <section class="craft"><div class="hd"><h3>In-game addon</h3>${dk.root?`<button class="btn" id="ai">${!a?'Install the addon':a!==dk.latest?'Update the addon':'Install again'}</button>`:''}<button class="btn" id="af">${dk.root?'Change folder':'Choose my WoW folder'}</button></div>
   <p>${!dk.root?'The app couldn’t find WoW: Forever. Choose your World of Warcraft folder, the one that has _forever_ inside it.':a?`Installed, version ${esc(a)}${a!==dk.latest?`. Version ${esc(dk.latest)} is ready`:''}.`:'Found WoW: Forever. Install the addon, then start the game, or restart it if it’s already running.'}</p>${dk.root?`<p class="cap">${esc(dk.root)}</p>`:''}<p id="am" role="status"></p>
   ${!l.length?`<ol class="how"><li>Install the addon and start the game.</li><li>On each character, open each profession window once. Visit the bank if you want its contents counted.</li><li>Type <b>/at</b> and press <b>Sync</b>, or log out. The game only saves addon data at those times.</li></ol>`:''}</section>
  ${l.length?`<div class="scroll"><table class="stack"><thead><tr><th>Use in plans</th><th>Character</th><th>Professions</th><th>Cooldowns</th><th>Last saved</th></tr></thead><tbody>${l.map(c=>`<tr><td data-l="Use in plans"><label class="chk"><input type="checkbox" data-ch="${esc(c.key)}" aria-label="Use ${esc(c.name)} in plans" ${cc.off[c.key]?'':'checked'}></label></td><td class="name" data-l="Character"><b>${esc(c.name)}</b><br><small>${esc([c.level&&'Level '+c.level,c.faction,c.realm].filter(Boolean).join(', '))}</small></td><td data-l="Professions">${prof(c)}</td><td data-l="Cooldowns">${cds(c)}</td><td data-l="Last saved">${c.seen?ago(c.seen):'–'}</td></tr>`).join('')}</tbody></table></div>
   <p><label class="chk"><input type="checkbox" id="co" ${cc.only?'checked':''}> Only suggest crafts these characters know</label><br><label class="chk"><input type="checkbox" id="cw" ${cc.own?'checked':''}> Take materials I already own off the shopping list</label></p>
   <p class="cap">Plans add your ticked characters together. Two alchemists who know Transmute: Arcanite count as twice the bars. Plans for ${esc(facName())} leave out characters on the other faction. Recipes, bags and cooldowns update each time you press Sync in the game or log out.</p>`:''}
  <h2 class="gap">Sales and profit</h2>${rows.length||L0()?`<p><label class="num">Show <select id="pw"><option value="1">the last day</option><option value="7">the last 7 days</option><option value="30">the last 30 days</option><option value="0">everything saved</option></select></label></p>`:''}
  ${rows.length?`<section class="craft"><div class="sum"><div><span>Profit on what you sold</span><strong class="${z.profit<0?'dn':'upp'}">${gold(z.profit)}</strong><dl class="bill"><dt>Sales</dt><dd>${gold(z.sales)}</dd><dt>Auction house cut</dt><dd>${gold(-z.cut)}</dd><dt>What those items cost you</dt><dd>${gold(-z.cost)}</dd>${z.lost?`<dt>Deposits lost</dt><dd>${gold(-z.lost)}</dd>`:''}</dl></div><div><span>Spent at the auction house</span><strong>${gold(z.spent)}</strong><small>Some of it may still be in your bags</small></div></div>
   <div class="scroll"><table class="stack"><thead><tr><th>Item</th><th>Sold</th><th>You got</th><th>Cost you</th><th>Profit</th></tr></thead><tbody>${rows.slice(0,50).map(r=>`<tr><td class="name" data-l="Item">${r.id&&M.it.has(r.id)?il(r.id,r.name):esc(r.name||'?')}</td><td data-l="Sold">${r.n.toLocaleString()}</td><td data-l="You got">${gold(r.net)}</td><td data-l="Cost you">${r.cost==null?'Not known':gold(r.cost)}</td><td data-l="Profit">${r.cost==null?'–':`<b class="${r.net<r.cost?'':'gd'}">${gold(r.net-r.cost)}</b>`}</td></tr>`).join('')}</tbody></table></div>
   <p class="cap">Cost is the average you paid for the item or its materials. Materials you gathered count at today’s price. Items with no known cost are left out of the profit, and so are crafting tables. Lost deposits count from when the addon first sees you list an item.</p></section>`:'<p>No sales in this time. The addon counts them by itself when you open a mailbox with auction mail in it, so there is nothing to type in.</p>'}
  ${CH.length?ownTable():''}
  <h2 class="gap">Updates</h2><p>New patch notes and fixes come with new versions of the app. ${D.check?'“Check for updates” at the top of the window finds, downloads and installs the newest one. ':''}You can also load a small update file by hand.</p><button class="btn" id="uf">Load an update file</button> <span id="uo" role="status"></span>`;
  $('uf').onclick=async()=>{const r=await D.update();if(r?.error&&$('uo'))$('uo').textContent=r.error};
  const busy=async(b,t,f)=>{b.disabled=true;$('am').textContent=t;const r=await f();if(r?.state){readSaves(r.state);resetPlans();viewChars()}$('am').textContent=r?.message||r?.error||'';if(dk.addon)push(1)};
  if($('ai'))$('ai').onclick=e=>busy(e.target,'Installing…',D.install);
  $('af').onclick=e=>busy(e.target,'',D.choose).finally(()=>{if($('af'))$('af').disabled=false});
  if($('co'))$('co').onchange=e=>{cc.only=e.target.checked;saveChars()};if($('cw'))$('cw').onchange=e=>{cc.own=e.target.checked;saveChars()};
  if($('cl'))$('cl').onchange=e=>{cc.learn=e.target.checked;saveChars()};if($('pw')){$('pw').value=pspan;$('pw').onchange=e=>{pspan=+e.target.value;viewChars()}}}
const L0=()=>(dk.saves||[]).some(s=>Object.keys(s.db?.sales||{}).length);

// ---------- newer versions of the app ----------
const updSay=(t,wait)=>{$('upd').hidden=!t;$('updt').textContent=t||'';$('updx').hidden=!!wait};
if(D?.check){$('cfu').hidden=false;$('updx').onclick=()=>updSay('');D.onUpdating(t=>updSay(t,1));D.news().then(n=>{if(n)updSay(n.message||n.error)});
  $('cfu').onclick=async()=>{const b=$('cfu');b.disabled=true;let r;try{r=await D.check()}catch{r={error:'The update didn’t work. Try again.'}}if(r.installing)return;b.disabled=false;updSay(r.message||r.error)}}

// ---------- start ----------
if(!D&&(S.tab==='chars'||S.tab==='own'))S.tab='item';
if(D){for(const k of['chars','own'])document.querySelector(`[data-t=${k}]`).hidden=false;const got=st=>{readSaves(st);if(st.app)$('ver').textContent=`. App version ${st.app}`;resetPlans();if(M){if(!document.activeElement?.matches('input,select'))render();push()}};D.onState(got);D.state().then(got).finally(boot)}else boot();
