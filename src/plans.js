// ---------- your plans ----------
// Several plans can run side by side. Each one keeps what it still needs: materials, cooldown uses and sales on its selling days.
// A new plan only counts on what is left. Plans sold on different days don't get in each other's way.
let plans=load('plans',null),CL=null;if(!plans){const o=load('myplan',null);plans=o?[{...o,goal:'week',till:Math.max(o.made+7*DAY,...o.sell.map(r=>r.from+3*DAY))}]:[]}
const DAYMADE=p=>fmt(p.made,{weekday:'short',month:'short',day:'numeric'}),isToday=p=>p.goal==='today';
const over=p=>!!p.till&&p.till<Date.now()/1000;
const here=()=>plans.filter(p=>p.house===S.region+M.house).sort((a,b)=>over(a)-over(b)||isToday(b)-isToday(a)||b.made-a.made);
// What the addon has seen you do for a plan, over every game account.
function progOf(p){const o={bought:{},made:{},done:{},want:{}};for(const s of dk.saves||[]){const g=s.db?.progressOf?.[p.id]||(s.db?.progress?.id===p.id?s.db.progress:null);if(!g)continue;
    for(const k of['bought','made'])for(const i in g[k]||{})o[k][i]=(o[k][i]||0)+ +g[k][i];Object.assign(o.done,g.done);Object.assign(o.want,g.want)}return o}
const rowRecipe=r=>RC.recipes.find(q=>q.spell===r.s)||M.by.get(r.id)?.[0];
const toBuy=(r,g)=>g.done['b'+r.key]?0:Math.max(0,(+g.want[r.key]||r.n)-(g.bought[r.key]||0)),toMake=(r,g)=>g.done['c'+r.id]?0:Math.max(0,r.n-(g.made[r.id]||0));
// Everything your other plans here still need. The one being replaced doesn't count.
function claims(){if(CL)return CL;const c={keep:new Map(),buy:new Map(),sell:[],cd:new Map(),gold:0},add=(m,k,n)=>m.set(k,(m.get(k)||0)+n);
  for(const p of here()){if(over(p)||p.id===gp.rep)continue;const g=progOf(p),ne=/^n/.test(p.type);
    for(const r of p.buy){const n=toBuy(r,g);if(n){add(c.buy,r.id,n);c.gold+=n*r.max}}
    for(const r of p.craft||[]){const n=toMake(r,g),R=rowRecipe(r);if(!n||!R)continue;for(const [m,q] of R.reagents)add(c.keep,m,q*Math.ceil(n/R.qty));
      for(const [k,u] of Object.entries(r.cu||{}))add(c.cd,k+'|'+R.spell,Math.ceil(u*n/r.n))}
    for(const r of p.sell)if(!g.done['s'+r.id]){add(c.keep,r.id,r.n);c.sell.push({id:r.id,n:r.n,any:r.any??/^Any/.test(r.when),from:r.from,ne})}}
  return CL=c}
// What you own that no other plan needs.
const spareOf=id=>Math.max(0,owned(id)-(claims().keep.get(id)||0));
// Cooldown uses your other plans leave free. Transmutes may share one timer, so one planned transmute takes that character's others too.
const TR=r=>/^Transmute: /.test(r.name);
function freeOf(c,r,cool){const n=usesOf(c,r,cool);if(!(cool>=20))return n;let t=0;for(const [k,u] of claims().cd){const i=k.lastIndexOf('|'),s=+k.slice(i+1);if(k.slice(0,i)!==c.key)continue;
    if(s===r.spell)t+=u;else if(TR(r)&&TR(RC.recipes.find(q=>q.spell===s)||{name:''}))return 0}return Math.max(0,n-t)}
const freeAny=r=>claims().cd.get('*|'+r.spell)||0;
// Takes off what another plan sells around the same day on the same auction house.
function leave(cands){const l=claims().sell;return !l.length?cands:cands.map(c=>{const ne=!!(c.R||c.P?.N),n=l.reduce((t,o)=>t+(o.id===c.x.id&&o.ne===ne&&(o.any||c.sany||Math.abs(o.from-c.sd)<1.5*DAY)?o.n:0),0);return n?{...c,cap:Math.max(0,c.cap-n)}:c})}

// ---------- make gold today ----------
// Everything is bought, made and put up for sale in one sitting, at the prices of this moment.
// Hours to play: what you typed, else the rest of your next play session, else 4.
function playHours(){if(!play.on)return 4;let n=0;for(let t=nowH();t<nowH()+DAY;t+=3600){if(playable(t))n++;else if(n)break}return n||4}
const hoursToday=()=>{const h=+gp.hrs;return h>0?Math.min(24,h):playHours()};
const sellHours=()=>gp.by==='day'?24:hoursToday(); // how long the auctions get to sell
const craftBudget=h=>h*1800; // half of the time, in seconds: the rest is for shopping, walking and selling
// To sell within hours you have to be the cheapest, or close to it. One odd cheap listing doesn't count, and neither does a price far above what buyers pay.
function priceNow(x,N){const q=N?N.now:x,m=q.mkt,p=q.minp>0?Math.min(m,Math.max(q.minp,m*.9)):m;return Math.min(p,x.avg?x.avg*(x.sold<5?1:1.3):Infinity)*Math.min(1,priceOf(x,!!N,N))}
// How many should sell in time: a day's safe amount, cut down to the hours they get. Items that sell a few times in those hours count as one.
function todayCap(x,N,step){const h=sellHours(),v=volume(x,wdOf(today0()),N||null,step),n=(v.n>step?v.n:v.safe)*(v.my?1:v.raid?Math.min(1,h/4):h/24);return {vol:v,n:n>=step?n:v.day*v.rate*h/24>=2*step?step:0}}
const readyNow=(c,r)=>readyAt(c,r)<=Date.now()/1000+hoursToday()*1800;
const usesToday=(c,P)=>P.cool>=20?(readyNow(c,P.r)?Math.min(1,freeOf(c,P.r,P.cool)):0):Math.max(1,Math.floor(hoursToday()/P.cool));
function todayP(P,neu){
  if(P.nowc==null)return null;const x=P.x,N=neu?P.N:null,sale=priceNow(x,N),cut=cutFor(x,!!neu,sale),q=P.r.qty,{vol,n}=todayCap(x,N,q);
  const secs=(P.subs.reduce((t,s)=>t+s.q/s.r.qty*secsOf(s.r),0)+secsOf(P.r)/q),cap=Math.min(n,craftBudget(hoursToday())/secs);if(cap<q)return null;
  const Q={...P,mats:P.mats.map(m=>({...m,lvl:m.now})),mt:null,pt:null,sale,cut,net:sale*(1-cut),cost:P.nowc,vol,secs,capT:cap};
  if(neu){const h=priceNow(x,null);Q.home=h*(1-cutFor(x,false,h))}
  const k=Math.max(q,Math.floor(cap/q)*q);Q.tab=tabCost(Q,k)/k;Q.profit=Q.net-Q.cost-Q.tab;Q.rate=Q.profit/(Q.cost+Q.tab);return Q}
function neutralToday(all){return neutralCands(all).map(c=>{const N=all.get(c.x.id),cost=c.x.mkt,sale=priceNow(c.x,N),cut=cutFor(c.x,true,sale),{vol,n}=todayCap(c.x,N,1);return {...c,cost,sale,cut,vol,cap:Math.min(c.x.qty*.3,n),bd:today0(),sd:today0(),any:false,sany:false,now:1,hs:0}}).filter(c=>c.cap>=1&&c.sale*(1-c.cut)/c.cost-1>=.05)}
const planSecs=q=>(q.steps||[]).reduce((t,e)=>t+e.k*secsOf(e.r),0);

// ---------- keeping, renaming and removing ----------
const savePlans=()=>{save('plans',plans);CL=null;recheck();return push(1)};
// When a plan stops holding on to things: tonight for a plan for today, otherwise two days after its last selling day.
function endsAt(p){const now=Date.now()/1000;if(isToday(p)){const d=local(now);return Math.max(now+hoursToday()*3600,now+(24-d.getUTCHours()+3)*3600)}return Math.max(now+7*DAY,...p.sell.map(r=>r.from+3*DAY))}
const planTitle=ty=>gp.goal==='own'?ownTitle():gp.goal==='today'?`Make gold today, ${day(Date.now()/1000-DAY/2)}`:`${PT[ty][0]} with ${gold(+gp.gold*1e4)}`;
function addPlan(p){if(p.goal==='own'&&p.title!==ownTitle())p.named=1;p.till=Math.round(endsAt(p));const i=plans.findIndex(q=>q.id===gp.rep);
  // A plan for a day that is over makes room for the next one.
  if(isToday(p))plans=plans.filter((q,j)=>j===i||!(isToday(q)&&over(q)&&q.house===p.house));
  const k=plans.findIndex(q=>q.id===gp.rep);if(k>=0)plans[k]=p;else plans.push(p);gp.rep='';save('plan',gp);return savePlans()}
function planLine(p){const g=progOf(p),n=(l,f)=>l.filter(f).length,b=n(p.buy,r=>!toBuy(r,g)),c=p.craft||[],m=n(c,r=>!toMake(r,g)),s=n(p.sell,r=>g.done['s'+r.id]);
  return [p.buy.length?`bought ${b} of ${p.buy.length}`:'',c.length?`made ${m} of ${c.length}`:'',`sold ${s} of ${p.sell.length}`].filter(Boolean).join(', ')}
let openPlan=null;
function planList(){const el=$('pls');if(!el)return;const l=here(),held=claims().gold;
  const away=plans.length-l.length;el.innerHTML=(!l.length?'':`<h3 class="ph2">Your plans</h3>${l.map(p=>{const g=progOf(p),li=(a,f)=>`<ul class="mk">${a.map(f).join('')}</ul>`,nm=id=>{const x=M.it.get(id);return x?il(id,x.name):'Item '+id};
    return `<details class="pl" data-pl="${esc(p.id)}" ${openPlan===p.id?'open':''}><summary><b>${esc(p.title)}</b> <span class="lv">${over(p)?'Ended':isToday(p)?'Today':p.goal==='own'?'Your own':p.goal==='faire'?'Darkmoon':'This week'}</span>${(c=>c?.bad.length?` <span class="sig s">${c.bad.length} no longer pay${c.bad.length>1?'':'s'}</span>`:'')(checks().get(p.id))}<span class="upp gd">${gold(p.profit)} profit</span><small>${esc(PT[p.type]?.[0]||'Buy low, sell at the Faire')}, made ${DAYMADE(p)}${D?'. '+(t=>t[0].toUpperCase()+t.slice(1))(planLine(p)):''}</small></summary>
    <div class="acts"><label class="num">Name <input data-nm value="${esc(p.title)}" maxlength="60"></label>${p.goal==='own'?'<button class="txt" data-ed>Change what it makes</button>':''}<button class="txt" data-rm>Remove this plan</button></div>
    ${checkHtml(p)}
    ${p.buy.length?`<h4>Buy</h4>${li(p.buy,r=>`<li><b>${r.n.toLocaleString()} × ${nm(r.id)}</b>, up to ${gold(r.max)} each. ${esc(r.when)}.${g.bought[r.key]?` Bought ${Math.min(r.n,g.bought[r.key]).toLocaleString()}.`:''}</li>`)}`:''}
    ${p.craft?.length?`<h4>Craft</h4>${li(p.craft,r=>`<li><b>${r.n.toLocaleString()} × ${nm(r.id)}</b>${r.who?' on '+esc(r.who):''}.${r.st?` Needs ${esc(a_(r.st))}.`:''}${g.made[r.id]?` Made ${Math.min(r.n,g.made[r.id]).toLocaleString()}.`:''}</li>`)}`:''}
    <h4>Sell</h4>${li(p.sell,r=>`<li><b>${r.n.toLocaleString()} × ${nm(r.id)}</b>, about ${gold(r.price)} each. ${esc(r.when)}.</li>`)}</details>`}).join('')}
  <p class="cap">A new plan leaves alone the materials, cooldowns and sales these still need${held>1e4?`. They still need about ${gold(held)}, so don’t count that gold twice`:''}. To change a plan, pick it under “Save as” and generate again.${l.some(p=>p.goal==='faire')?' Darkmoon plans change on the Darkmoon tab.':''}</p>`)+(away?`<p class="cap">You have ${away} more plan${away>1?'s':''} for another auction house. Switch to it at the top to see ${away>1?'them':'it'}.</p>`:'');
  el.querySelectorAll('[data-pl]').forEach(d=>{const p=plans.find(q=>q.id===d.dataset.pl);d.ontoggle=()=>{if(d.open)openPlan=p.id;else if(openPlan===p.id)openPlan=null};checkBind(d,p);
    d.querySelector('[data-nm]').onchange=e=>{const v=e.target.value.trim();if(v){p.title=v;p.named=1}savePlans();planList();repList()};
    if(p.goal==='own')d.querySelector('[data-ed]').onclick=()=>{ownEdit(p);openPlan=null;viewPlan();$('oi').focus()};
    d.querySelector('[data-rm]').onclick=e=>{if(!e.target.dataset.sure){e.target.dataset.sure=1;e.target.textContent='Remove it for good?';return}plans=plans.filter(q=>q!==p);if(gp.rep===p.id)gp.rep='';savePlans();viewPlan()}})}
function repList(){const l=here(),s=$('prep');if(!s)return;if(!l.some(p=>p.id===gp.rep))gp.rep='';$('prl').hidden=!l.length;s.innerHTML='<option value="">A new plan</option>'+l.map(p=>`<option value="${esc(p.id)}">In place of ${esc(p.title)}</option>`).join('');s.value=gp.rep||''}

// ---------- your own plan ----------
// You pick the crafts and the amounts. They are kept as typed, even when the plan loses money: it only says so.
const ownList=()=>gp.own??=[];
const craftables=()=>M.cnames??=[...M.by.keys()].filter(id=>M.it.has(id)).map(id=>M.it.get(id)).sort((a,b)=>a.name.length-b.name.length||(a.name<b.name?-1:1));
// Reads "10x mongoose boots" or "mongoose boots". The shortest name that fits wins.
function readCraft(s){const m=/^\s*(\d+)\s*[x×]?\s+(.+)$/i.exec(s),q=(m?m[2]:s).trim().toLowerCase().replace(/[’‘]/g,"'");if(!q)return null;const l=craftables(),nm=x=>x.name.toLowerCase(),alt=q.replace(/(\w+)s of /,'$1 of ').replace(/s$/,'');
  const x=l.find(x=>nm(x)===q)||l.find(x=>nm(x)===alt)||l.find(x=>nm(x).startsWith(q))||l.find(x=>nm(x).includes(q))||l.find(x=>nm(x).includes(alt));return x?{id:x.id,n:m?+m[1]:null}:null}
function ownCraft({id,n},now){
  const x=M.it.get(id),rs=M.by.get(id);if(!x||!rs)return null;let P=null;
  // A recipe your characters know comes first, then the cheapest.
  const known=rs.some(canMake);rs.forEach((r,i)=>{if(known&&!canMake(r))return;const s=crafts[id],c={n:1,r:i,make:s?.r===i?s.make:[],buy:s?.buy,own:s?.own||{}},Q=plan(id,c);Q.sum2=Q.mats.reduce((t,m)=>t+m.q*(m.now||0),0);if(!P||Q.missing.length<P.missing.length||Q.missing.length===P.missing.length&&Q.sum2<P.sum2)P=Q});
  P={...P,crew:who(P.r),mats:P.mats.map(m=>({...m,lvl:(now?m.now:m.lvl??m.now)||0}))};if(now)P.mt=null;
  const q=P.r.qty,cost=now||P.cost==null?P.mats.reduce((t,m)=>t+m.q*m.lvl,0):P.cost,b=buyAt(P),s=sellAt(P,b),c={x,P,asked:n,n:Math.ceil(n/q)*q,step:q,cost,sale:P.sale,cut:P.cut,base:P.base,conf:1,vol:volume(x,steady(P.pt),null,q),bd:b??today0(),any:!now&&b==null,sd:s??b??today0(),sany:s==null,fixed:1,known,...(now?{now:1,later:1}:{})};
  if(P.cool>=20){const k=c.n/q,w=Math.max(1,P.crew.length);if(k>w||P.crew.some(u=>readyAt(u,P.r)>Date.now()/1000)){c.done=doneAt(c.bd,Math.ceil(k/w),P.cool,P.crew,P.r);c.sd=c.sany?c.done:nextDay(P.pt.sell,c.done)}}
  return c}
function ownPlan(list=ownList(),now=gp.ownw!=='days'){const out=list.map(o=>ownCraft(o,now)).filter(Boolean);if(!out.length)return {out:[]};
  const f=finish({out}),sum=g=>out.reduce((t,c)=>t+c.n*g(c),0),gross=sum(c=>c.sale),cut=sum(c=>c.sale*c.base),dep=sum(c=>c.sale*(c.cut-c.base));
  return {...f,out,own:1,now,cost:f.cost,gross,cut,dep,profit:gross-cut-dep-f.cost,left:0,gold:f.cost,k:out.length,cands:out}}
function ownNotes(q){const o=[],cl=claims();
  for(const c of q.out){const nm=c.x.name,P=c.P;
    if(!c.known)o.push(`None of your ${scoped()||anyCrew()?'ticked characters know':'ticked professions have'} the recipe for ${nm}.`);
    if(c.n!==c.asked)o.push(`${nm} is made ${c.step} at a time, so this makes ${c.n}.`);
    if(P.missing.length)o.push(`There is no price for ${listAnd(P.missing.map(m=>m.name))}, so ${nm} costs more than shown.`);
    if(P.cool>=20&&P.crew.length){const k=c.n/c.step,free=P.crew.reduce((t,w)=>t+freeOf(w,P.r,P.cool),0);
      if(k>free)o.push(`${nm} needs ${k} uses of a ${P.cool}-hour cooldown, and your characters have ${free} free in the next week.`);else if(c.done>c.bd)o.push(`${nm} has a ${P.cool}-hour cooldown, so the last one is ready around ${day(c.done)}.`)}
    if(c.profit<0)o.push(`${nm} loses about ${gold(-c.profit)} at these prices.`);
    const other=cl.sell.filter(s=>s.id===c.x.id&&!s.ne).reduce((t,s)=>t+s.n,0),w=volWarn(c.n+other,c.vol,nm);if(w)o.push((other?`Your other plans sell ${other.toLocaleString()} ${nm} too. `:`${nm}: `)+w[0].toLowerCase().repeat(other?0:1)+(other?w:w.slice(1)))}
  for(const e of q.buys.flatMap(w=>w.items)){const s=M.it.get(e.id)?.qty;if(!e.own&&s!=null&&e.n>s*.3)o.push(`${e.name}: you need ${e.n.toLocaleString()} and ${s.toLocaleString()} ${s===1?'is':'are'} listed, so ${e.n>s?'you can’t buy them all at once.':'you’ll push the price up.'}`)}
  return o}
const ownTitle=(l=ownList())=>{const t=l.map(o=>`${o.n} ${M.it.get(o.id)?.name||''}`).join(', ');return t.length>58?t.slice(0,57)+'…':t};
const ownForm=()=>`<form id="of" onsubmit="return false"><label>What to make <input id="oi" list="ol" autocomplete="off" placeholder="10 Mongoose Boots"></label><datalist id="ol">${craftables().filter(x=>!anyCrew()||M.by.get(x.id).some(canMake)).map(x=>`<option value="${esc(x.name)}">`).join('')}</datalist><label>How many <input id="on" type="number" min="1" max="9999" step="1" placeholder="1"></label><button class="btn" id="oa">Add</button></form><p id="om" role="status"></p><div id="ow"></div>`;
// draw: works the plan out again after every change.
function ownBind(draw){const rows=()=>{const l=ownList();$('ow').innerHTML=l.length?`<ul class="ol">${l.map((o,i)=>`<li><input type="number" min="1" max="9999" step="1" value="${o.n}" data-oc="${i}" aria-label="How many ${esc(M.it.get(o.id)?.name||'')}"> <b>${il(o.id,M.it.get(o.id)?.name||'Item '+o.id)}</b> <button class="txt" data-ox="${i}" aria-label="Remove ${esc(M.it.get(o.id)?.name||'')}">Remove</button></li>`).join('')}</ul>`:'<p>Nothing picked yet.</p>';
    $('ow').querySelectorAll('[data-oc]').forEach(e=>e.onchange=()=>{const o=l[+e.dataset.oc];o.n=Math.min(9999,Math.max(1,Math.round(+e.value)||1));e.value=o.n;draw()});
    $('ow').querySelectorAll('[data-ox]').forEach(e=>e.onclick=()=>{l.splice(+e.dataset.ox,1);rows();draw();$('oi').focus()})};
  $('oa').onclick=()=>{const t=$('oi').value,r=readCraft(t);if(!t.trim()){$('oi').focus();return}if(!r){$('om').textContent=`Nothing you can craft is called “${t.trim()}”.`;return}
    const n=Math.min(9999,Math.max(1,Math.round(+$('on').value)||r.n||1)),l=ownList(),o=l.find(o=>o.id===r.id);if(o)o.n=Math.min(9999,o.n+n);else l.push({id:r.id,n});
    $('om').textContent=`Added ${n} × ${M.it.get(r.id).name}.`;$('oi').value=$('on').value='';$('oi').focus();rows();draw()};rows()}
// Opens a saved plan of your own to change it.
function ownEdit(p){gp.goal='own';gp.rep=p.id;gp.own=p.sell.map(r=>({id:r.id,n:r.n}));if(p.ownw!=null)gp.ownw=p.ownw;save('plan',gp)}
