// ---------- plan check-up ----------
// Goes over the saved plans at today's prices and points out what no longer makes money. Nothing in a plan changes unless you press a button.
// Today's price, steadied by the last two days so one odd hour doesn't set off a warning.
const steadyP=(mkt,p)=>{const a=(p||[]).filter(v=>v!=null).slice(-2);return mkt==null?null:median([mkt,...a])};
const dayShift=(id,from,any)=>{if(any||!from||from<=Date.now()/1000)return 1;const t=timing(id);return !t||t.level==='weak'?1:Math.exp(t.e[wdOf(Math.floor(from/DAY)*DAY)]-t.e[wdOf(today0())])};
// What a material costs now, or is likely to cost on the day the plan buys it.
function costNow(id,row,now){const x=M.it.get(id);if(!x||!(x.qty>0))return null;return now?x.mkt:steadyP(x.mkt,prices(id,true))*dayShift(id,row?.from)}
// What one will likely sell for, before and after the cut and deposits. null while the neutral prices are still loading.
function saleNow(r,p){const x=M.it.get(r.id),ne=/^n/.test(p.type);if(!x)return null;const N=ne?M.nall?.get(x.id):null;if(ne&&!N)return null;
  let s=isToday(p)?priceNow(x,N):steadyP(ne?N.now.mkt:x.mkt,ne?N.p:prices(x.id,true))*(ne?1:dayShift(x.id,r.from,r.any??/^Any/.test(r.when)))*priceOf(x,ne,N);
  if(x.sold<5&&x.avg&&r.price<=x.avg*1.01)s=Math.min(s,x.avg);return {s,net:s*(1-cutFor(x,ne,s)),was:r.price*(1-cutFor(x,ne,r.price))}}
// Everything one craft of a plan still takes, materials first made included: what to get of each, and seconds at each table.
function chainOf(p,row,units){const need=new Map(),secs=new Map();
  const walk=(R,n,seen)=>{const k=Math.ceil(n/R.qty-1e-6),s=stationOf(R);if(TABLES[s])secs.set(s,(secs.get(s)||0)+k*secsOf(R));
    for(const [m,q] of R.reagents){const sub=!seen.includes(m)&&!p.buy.some(b=>b.id===m)&&(p.craft||[]).find(c=>c.id===m),S=sub&&rowRecipe(sub);if(S)walk(S,q*k,[...seen,m]);else need.set(m,(need.get(m)||0)+q*k)}};
  const R=rowRecipe(row);if(R&&units>0)walk(R,units,[row.id]);return {need,secs}}
function checkPlan(p){
  if(over(p))return null;const g=progOf(p),now=isToday(p),t0=Date.now()/1000,bad=[],less=[],wait=/^n/.test(p.type)&&!M.nall;if(wait)return {wait:1,bad,less};
  if(p.goal==='faire'){const open=p.buy.some(b=>b.from<=t0);if(!open)return {later:p.buy[0]?.when.split(',')[0],bad,less};
    for(const r of p.sell){const d=DM.get(r.id),l=p.buy.filter(b=>DM.get(b.id)===d&&toBuy(b,g)),c=l.reduce((t,b)=>t+(M.it.get(b.id)?.qty>0?M.it.get(b.id).minp:NaN),0),mx=l.reduce((t,b)=>t+b.max,0);if(l.length&&c>mx)less.push({r,high:1,c,mx})}
    return {bad,less,faire:1}}
  // How much of each material is already yours: bought for this plan, or owned when it was made.
  const mine=m=>{const l=p.buy.filter(b=>b.id===m);if(!l.length)return 1;const all=l.reduce((t,b)=>t+b.n+(b.own||0),0),rest=l.reduce((t,b)=>t+toBuy(b,g),0);return Math.max(0,1-rest/all)};
  let gain=0;for(const b of p.buy){const n=toBuy(b,g),c=n?costNow(b.id,b,now):0;if(n&&c!=null)gain-=n*(c-b.max)}
  const sells=new Map(p.sell.filter(r=>!g.done['s'+r.id]).map(r=>[r.id,r]));for(const r of sells.values()){const s=saleNow(r,p);if(s)gain+=r.n*(s.net-s.was)}
  const judge=(r,n,S,cost,old,part,own)=>{const o={r,n,sale:S.s,cost:cost/n,profit:S.net*n-cost,was:old,part,own},kept=p.keep?.[r.id];if(o.profit<-.02*cost)(kept?less:bad).push({...o,kept});else if(old>0&&o.profit<old*.4)less.push(o)};
  if(p.craft?.length){const fin=p.craft.filter(c=>!c.sub&&sells.has(c.id)).map(c=>({c,n:Math.min(sells.get(c.id).n,toMake(c,g))})).filter(o=>o.n>0).map(o=>({...o,...chainOf(p,o.c,o.n)})),tot=new Map();
    for(const o of fin)for(const [s,v] of o.secs)tot.set(s,(tot.get(s)||0)+v);
    for(const o of fin){const r=sells.get(o.c.id),S=saleNow(r,p);let cost=0,was=0,have=0,all=0,lost=false;if(!S)continue;
      for(const [m,q] of o.need){const b=p.buy.find(b=>b.id===m),c=costNow(m,b,now),s=mine(m),each=c??b?.max;if(each==null){lost=true;break}
        // Materials you have could be sold as they are, so they count for what that would bring.
        const x=M.it.get(m);cost+=q*((1-s)*each+s*(x?Math.max(0,each*(1-cutFor(x,false,each))):0));was+=q*(b?.max??each);have+=q*s*each;all+=q*each}
      if(lost||!all)continue;
      for(const [s,v] of o.secs){const T=TABLES[s],n=p.craft.reduce((t,c)=>t+(c.st===s&&c.tn||0),0),each=(tableOf(s).cost||0)*n*v/tot.get(s);was+=each;cost+=each*(1-(p.buy.some(b=>b.id===T.id)?mine(T.id):0))}
      judge(r,o.n,S,cost,S.was*o.n-was,have/all,have)}}
  else for(const r of sells.values()){const l=p.buy.filter(b=>b.id===r.id),n=l.reduce((t,b)=>t+toBuy(b,g),0),c=n?costNow(r.id,l[0],now):null,S=saleNow(r,p);if(n&&c!=null&&S)judge(r,n,S,c*n,(S.was-l[0].max)*n,0,0)}
  return {bad,less,profit:p.profit+gain}}
const checks=()=>M.checks??=new Map(here().filter(p=>!over(p)).map(p=>[p.id,checkPlan(p)]));
const recheck=()=>{if(M)M.checks=undefined};

// The best craft to make with the gold a losing one frees up. Crafts already in a plan are left out.
function swapFor(p,o){
  const g=Math.round(o.cost*o.n*(1-o.part));if(!p.craft?.length||g<1e4)return null;const neu=/^n/.test(p.type),now=isToday(p)||p.goal==='own'&&!p.ownw;if(neu&&!M.nall)return null;
  const taken=new Set(here().filter(q=>!over(q)).flatMap(q=>[...q.sell,...(q.craft||[])].map(r=>r.id))),rep=gp.rep;gp.rep='';CL=null;
  try{const q=allocate(leave(craftCands(neu,now)).filter(c=>!taken.has(c.x.id)),g,1),c=q.out[0];return c&&q.profit>0?{id:c.x.id,n:c.n,name:c.x.name,profit:q.profit,cost:q.cost}:null}finally{gp.rep=rep;CL=null}}
// Swapping makes the rest of the plan again, with what is in your bags taken off. That needs a bag scan once you have bought something.
const canSwap=p=>{if(/^n/.test(p.type)||!p.craft?.length)return false;const g=progOf(p);return !Object.values(g.bought).some(n=>n>0)||CH.some(c=>c.bags&&Object.keys(c.bags).length)};
let undo=null;
// What the plan expected to make on one finished craft, at the prices it was made with.
function planned(p,r){const c=p.craft.find(c=>c.id===r.id&&!c.sub),x=M.it.get(r.id),n=c?.n||r.n,cost=c?[...chainOf(p,c,n).need].reduce((t,[m,q])=>t+q*(p.buy.find(b=>b.id===m)?.max??M.it.get(m)?.mkt??0),0)/n:0;return r.price*(1-(x?cutFor(x,false,r.price):M.cut))-cost}
function swapCraft(p,id,alt){
  const g=progOf(p),now=isToday(p)||p.goal==='own'&&!p.ownw,rep=gp.rep,was=cc.own,left=[],kept=[],old=structuredClone(p);
  // What is already made stays on the list to sell, at the plan's own price.
  for(const r of p.sell){if(g.done['s'+r.id])continue;const c=p.craft.find(c=>c.id===r.id&&!c.sub),n=c?Math.min(r.n,toMake(c,g)):0;if(r.n>n)kept.push({...r,n:r.n-n});if(n&&r.id!==id)left.push({id:r.id,n})}
  if(alt){const o=left.find(o=>o.id===alt.id);if(o)o.n+=alt.n;else left.push({id:alt.id,n:alt.n})}
  if(!left.length&&!kept.length){undo={old,id:null};plans=plans.filter(q=>q.id!==p.id);recheck();return savePlans()}
  gp.rep=p.id;cc.own=true;CL=null;let made;
  try{const q=left.length?ownPlan(left,now):{out:[]},name=l=>ownTitle(l),auto=p.goal==='own'&&!p.named;
    const fill=n=>{for(const r of kept){const o=n.sell.find(s=>s.id===r.id);if(o)o.n+=r.n;else n.sell.push(r);n.profit+=Math.round(r.n*planned(p,r))}
      Object.assign(n,{goal:p.goal,type:p.type,where:p.where,...(p.ownw!=null?{ownw:p.ownw}:{}),...(p.keep?{keep:p.keep}:{}),title:auto?name(left.length?left:kept):p.title});made=n};
    let done;if(q.out.length){q.own=p.goal==='own'?1:0;q.now=isToday(p);done=usePlan(q,p.type,p.title,fill)}
    else{const n={...p,id:String(Date.now()),made:Math.floor(Date.now()/1000),buy:[],craft:[],sell:[],spend:0,profit:0};fill(n);done=addPlan(n)}
    made.named=auto?0:p.named;undo={old,id:made.id};return done}
  finally{cc.own=was;gp.rep=rep===p.id?'':rep;save('plan',gp);save('plans',plans);CL=null;recheck()}}
function swapBack(){const u=undo;undo=null;if(!u)return;plans=plans.filter(q=>q.id!==u.id);plans.push(u.old);recheck();return savePlans()}

// The check-up inside an opened plan.
function checkHtml(p){const c=checks().get(p.id);if(!c)return '';const nm=r=>esc(M.it.get(r.id)?.name||'Item '+r.id),back=undo&&undo.id===p.id?' <button class="txt" data-un>Undo the change</button>':'';
  if(c.wait)return '<h4>Check-up</h4><p>Loading neutral prices…</p>';if(c.later)return `<h4>Check-up</h4><p>Prices are checked against your limits from ${esc(c.later)}.${back}</p>`;
  if(c.faire)return `<h4>Check-up</h4>${c.less.length?`<ul class="ck">${c.less.map(o=>`<li><b>${nm(o.r)}</b>: what you still need costs ${gold(o.c)}, over your limit of ${gold(o.mx)}. Wait for it to drop, or skip this deck.</li>`).join('')}</ul>`:'<p>Everything you still need is within your limits.</p>'}`;
  const cr=!!p.craft?.length,why=o=>`costs about ${gold(o.cost)} each to ${cr?'make':'buy'} and sells for about ${gold(o.sale)}`,can=canSwap(p);
  return `<h4>Check-up</h4><p>At today’s prices this plan makes about <b class="${c.profit<0?'dn2':'up2'}">${gold(c.profit)}</b>. It was ${gold(p.profit)} when you made it.${c.bad.length?'':` ${cr?'Every craft':'Everything you still have to buy'} ${c.less.some(o=>o.kept)?'you didn’t choose to keep ':''}still makes money.`}${back}</p>
  ${c.bad.length||c.less.length?`<ul class="ck">${c.bad.map(o=>{const a=cr?o.alt===undefined?o.alt=swapFor(p,o):o.alt:null;return `<li class="bad"><b>${nm(o.r)} no longer makes money.</b> It ${why(o)}, so ${o.n.toLocaleString()} would lose about ${gold(-o.profit)} after the auction cut and deposits.${o.part>.05?` You already have about ${pct(o.part).slice(1)} of the materials, and they’re worth more sold as they are.`:''}
    ${!cr?'Don’t buy it at this price.':a?`<br>Swap: <b>${a.n.toLocaleString()} × ${il(a.id,a.name)}</b> for about the same gold makes about <b class="up2">${gold(a.profit)}</b>.`:'<br>No other craft is a better use of that gold right now.'}
    <span class="acts">${cr&&can?`${a?`<button class="btn" data-sw="${o.r.id}">Swap it</button>`:''}${p.sell.length>1?`<button class="txt" data-so="${o.r.id}">Take it out</button>`:''}`:''}<button class="txt" data-kp="${o.r.id}">Keep it anyway</button></span></li>`}).join('')}
    ${c.less.map(o=>`<li><b>${nm(o.r)}</b> ${o.kept?'still loses money, and you chose to keep it':`makes less than planned: about ${gold(o.profit)} for ${o.n.toLocaleString()}, down from ${gold(o.was)}`}.</li>`).join('')}</ul>`:''}`}
function checkBind(d,p){const c=checks().get(p.id),q=s=>d.querySelectorAll(s),again=()=>{openPlan=undo?.id||p.id;viewPlan();checkAlerts(true)},row=b=>c.bad.find(o=>o.r.id===+(b.dataset.sw||b.dataset.so||b.dataset.kp));
  q('[data-sw]').forEach(b=>b.onclick=()=>{swapCraft(p,row(b).r.id,row(b).alt);again()});
  q('[data-so]').forEach(b=>b.onclick=()=>{swapCraft(p,row(b).r.id,null);again()});
  q('[data-kp]').forEach(b=>b.onclick=()=>{undo=null;(p.keep??={})[row(b).r.id]=1;recheck();savePlans();again()});
  q('[data-un]').forEach(b=>b.onclick=()=>{const id=undo?.old.id;swapBack();openPlan=id;viewPlan();checkAlerts(true)})}
// Lines for the alert box at the top of every tab. Neutral prices load first when a plan sells there.
function planAlerts(){const l=[];if(!plans.length)return l;
  if(M.nhouse&&!M.nall&&here().some(p=>!over(p)&&/^n/.test(p.type))){const m=M;if(!m.nwait){m.nwait=1;neutralAll().then(()=>{if(M===m){recheck();checkAlerts();push();if(S.tab==='plan')planList()}}).catch(()=>{})}}
  for(const p of here()){const c=checks().get(p.id);if(c?.bad.length)l.push({p,bad:c.bad,key:'plan'+p.id+c.bad.map(o=>o.r.id).sort().join()})}return l}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-gp]');if(!b)return;openPlan=b.dataset.gp;S.tab='plan';render();document.querySelector(`[data-pl="${CSS.escape(openPlan)}"]`)?.scrollIntoView()});
// The first and last time a row can be bought, within your play hours. The addon's reminders go by these.
function buyTimes(r,p){if(!r.from)return r;const h=[];for(let d=0;d<(p.goal==='faire'?4:1);d++)h.push(...hrsIn(r.from+d*DAY,1));return h.length?{...r,at:h[0],to:h.at(-1)+3600}:r}
// The plans as the addon gets them, with a mark on each row that no longer pays.
const plansOut=()=>here().map(p=>{const bad=new Set((checks().get(p.id)?.bad||[]).map(o=>o.r.id)),mark=r=>bad.has(r.id)&&!r.sub?{...r,bad:1}:r,buy=p.buy.map(r=>buyTimes(r,p)),cr=p.craft?.length;
  return {...p,buy:cr?buy:buy.map(mark),...(bad.size?{bad:bad.size}:{}),...(cr?{craft:p.craft.map(mark)}:{})}});
