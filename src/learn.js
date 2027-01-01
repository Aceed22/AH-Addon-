// ---------- recipes worth learning ----------
let lk=load('learn',{sort:'month',max:'',hide:[]});
const HOW={vendor:'Vendor',trainer:'Trainer',ah:'Auction house'};
// The cheapest way to get a recipe here. Auction prices are live, the other two come from costs.js.
function learnCost(r){
  const c=COSTS[r.spell]||{},o=[];if(c.t)o.push({how:'trainer',c:c.t});
  if(c.v&&!(c.f&&S.faction!=='neutral'&&c.f!==facName()))o.push({how:'vendor',c:c.v,id:r.taught_by[0],by:c.w,need:NEEDS[r.taught_by[0]]});
  for(const id of r.taught_by){const x=M.it.get(id);if(x?.minp)o.push({how:'ah',c:x.minp,id,need:NEEDS[id]})}
  return o.sort((a,b)=>a.c-b.c)[0]||null}
// Trainers' recipes carry no skill, so they use the skill where the recipe turns yellow, which comes a little later.
const skillOf=r=>r.skill||r.yellow||0;
const pupils=()=>allowed().filter(c=>!cc.off[c.key]&&Object.values(c.profs||{}).some(p=>p.n));
// Who can learn it now. A second character only helps when the recipe has a cooldown.
function learners(r){const l=pupils().filter(c=>c.profs[r.profession]?.n&&!c.R.has(r.spell));
  if(!(COOL[r.name]>=20)&&M.by.get(r.product).some(q=>who(q).length))return {now:[],later:[]};
  const ok=c=>!(c.profs[r.profession].skill<skillOf(r));return {now:l.filter(ok),later:l.filter(c=>!ok(c))}}
const trans=P=>P.cool>=20&&/^Transmute: /.test(P.r.name),weekOf=P=>P.cool?Math.min(Math.floor((P.cool>=20?168:35)/P.cool)*P.r.qty,Math.max(P.r.qty,P.x.sold*3.5)):P.n;
function learnRank(){
  if(M.learn)return M.learn;const mine=pupils(),profs=mine.length?[...new Set(mine.flatMap(c=>Object.keys(c.profs).filter(k=>c.profs[k].n)))]:ck.p,out=[];let later=0;
  for(const p of profs){
    // Transmutes may share one timer, so a new one only adds what it makes beyond the best one known.
    const top=new Map(),kn=mine.length?craftRank(p,null,r=>COOL[r.name]>=20&&who(r).length>0).filter(trans):[];for(const P of kn)for(const c of who(P.r))top.set(c,Math.max(top.get(c)||0,(P.net-P.cost)*weekOf(P)));
    const can=new Map(),ok=r=>{if(!r.spell)return false;const c=learnCost(r);if(!c)return false;if(!mine.length){can.set(r,{c,l:[]});return true}
      const l=learners(r);if(!l.now.length){if(l.later.length)later++;return false}can.set(r,{c,l:l.now});return true};
    for(const P of craftRank(p,null,ok)){
      // A recipe is kept for months, so count no more than the usual margin of the last four weeks.
      const v=prices(P.x.id),d=[];for(let i=Math.max(0,M.N-28);i<M.N;i++)if(v?.[i]!=null&&P.sum[i]!=null)d.push(v[i]*(1-P.cut)-P.sum[i]);
      if(d.length<14)continue;const each=Math.min(P.profit,median(d)),{c,l}=can.get(P.r),wk=weekOf(P);if(!(each>0))continue;
      let ls=l,week=each*wk;if(trans(P)&&l.length){const g=l.map(q=>[q,week-(top.get(q)||0)]).filter(q=>q[1]>0).sort((a,b)=>b[1]-a[1]);if(!g.length)continue;ls=g.map(q=>q[0]);week=g[0][1]}
      const use=week/wk*P.r.qty,o={P,r:P.r,c,l:ls,each,use,week,month:week*4-c.c,pay:Math.max(1,Math.ceil(c.c/use))};if(o.month>0)out.push(o)}}
  return M.learn={rows:out.sort((a,b)=>b.month-a.month),later}}
const recipeOf=o=>(o.c.id&&M.it.get(o.c.id)?.name)||o.r.name;

function viewLearn(){
  const el=$('p-learn'),mine=pupils(),profs=[...new Set(RC.recipes.filter(q=>q.product).map(q=>q.profession))].filter(p=>!['fishing','herbalism','skinning'].includes(p)).sort();
  el.innerHTML=`<h2>Recipes to learn</h2><p>${mine.length?'Recipes your characters don’t know yet that should earn back what they cost.':'Recipes that should earn back what they cost. Hide the ones you already know.'}</p>
  ${mine.length?`<fieldset class="pf"><legend>Your characters</legend>${allowed().filter(c=>Object.values(c.profs||{}).some(p=>p.n)).map(c=>`<label class="chk"><input type="checkbox" data-ch="${esc(c.key)}" ${cc.off[c.key]?'':'checked'}> ${esc(c.name)} <small>${Object.values(c.profs).map(p=>esc((p.name||'')+(p.skill?' '+p.skill:''))).join(', ')}</small></label>`).join('')}</fieldset>`:`<fieldset class="pf"><legend>Your professions</legend>${profs.map(p=>`<label class="chk"><input type="checkbox" data-lp="${p}" ${ck.p.includes(p)?'checked':''}> ${esc(RC.professions[p])}</label>`).join('')}</fieldset>`}
  <div class="acts"><label class="num">Most you’d pay, in gold <input id="lm" type="number" min="0" step="any" placeholder="any" value="${esc(lk.max)}"></label><label class="num">Order by <select id="lo"><option value="month">Gain in a month</option><option value="pay">Fewest crafts to pay back</option><option value="cost">Cheapest recipe</option></select></label></div><div id="lb"><p>Working out the recipes…</p></div>`;
  const m=M,keep=()=>save('learn',lk);$('lo').value=lk.sort;
  const list=()=>{if(M!==m||!$('lb'))return;const {rows,later}=learnRank(),cap=lk.max===''?Infinity:+lk.max*1e4,hid=rows.filter(o=>lk.hide.includes(o.r.spell)).length;
    const key={month:o=>-o.month,pay:o=>o.pay,cost:o=>o.c.c}[lk.sort],all=rows.filter(o=>!lk.hide.includes(o.r.spell)&&o.c.c<=cap).sort((a,b)=>key(a)-key(b)||b.month-a.month),a=all.slice(0,30);
    const from=c=>c.how==='vendor'?c.by?'Vendor: '+esc(c.by):'Vendor':HOW[c.how];
    $('lb').innerHTML=`${a.length?`<div class="scroll"><table class="stack"><thead><tr><th>Recipe</th>${mine.length?'<th>Who can learn it</th>':''}<th>Recipe costs</th><th>Profit per craft</th><th>Pays for itself after</th><th>How many a week</th><th>Gain in a month</th><th></th></tr></thead><tbody>${a.map(o=>`<tr><td class="name" data-l="Recipe"><button class="il" data-lc="${o.r.spell}">${esc(o.r.name)}</button><br><small>${esc(RC.professions[o.r.profession])}${o.r.skill?' '+o.r.skill:''}${o.c.need?'. Needs '+esc(o.c.need):''}</small></td>${mine.length?`<td data-l="Who">${esc(names(o.l).replace(' and ',' or '))}</td>`:''}<td data-l="Recipe costs"><span><b>${gold(o.c.c)}</b><br><small>${o.c.id?`<a href="https://umbralmarket.com/forever/item/${o.c.id}" target="_blank" rel="noopener">${from(o.c)}</a>`:from(o.c)}</small></span></td><td data-l="Per craft">${gold(o.use)}</td><td data-l="Pays back after">${o.pay.toLocaleString()} craft${o.pay>1?'s':''}</td><td data-l="How many a week">${Math.round(weekOf(o.P)).toLocaleString()}</td><td data-l="Gain in a month"><b class="gd">${gold(o.month)}</b></td><td data-l=""><button class="txt" data-lh="${o.r.spell}" aria-label="Hide ${esc(o.r.name)}">${mine.length?'Hide':'I know this'}</button></td></tr>`).join('')}</tbody></table></div>`:`<p>${!mine.length&&!ck.p.length?'Tick at least one profession.':cap<Infinity&&rows.length?'No recipe at that price earns its cost back within a month.':'No recipe earns its cost back within a month right now.'}</p>`}
    <p class="cap">${all.length>a.length?`${a.length} of ${all.length} shown. `:''}“Gain in a month” is four weeks of crafting, minus the price of the recipe. “How many a week” is half a day’s sales for that item, or every use of a cooldown, so you don’t flood the market. It is a guess at what will sell, not a promise. Profit is after the auction cut, and never more than this craft’s usual profit over the last four weeks.</p>
    <p class="cap">The recipe price is the cheapest of the auction house, a vendor or a trainer. Vendor and trainer prices are before any reputation discount. Trainer prices come from Classic, so check them in the game. Some vendors stock only one at a time. Recipes you can’t buy with gold, such as boss drops and reputation rewards paid in other currencies, are left out.${mine.length?` Recipes another of your characters knows are left out too, unless they have a long cooldown.${later?` So are ${later} that need a higher skill first.`:''} Transmutes may share one timer, so learn one at a time.`:''} ${hid?`<button class="txt" id="lu">Show ${hid} hidden recipe${hid>1?'s':''}</button>`:''}</p>`;
    if($('lu'))$('lu').onclick=()=>{lk.hide=[];keep();list();push()};
    $('lb').querySelectorAll('[data-lh]').forEach(b=>b.onclick=()=>{lk.hide.push(+b.dataset.lh);keep();list();push()});
    $('lb').querySelectorAll('[data-lc]').forEach(b=>b.onclick=()=>{const o=rows.find(q=>q.r.spell===+b.dataset.lc),c=cfg(o.P.x.id);c.on=true;c.off=false;const i=o.P.rs.indexOf(o.r);if(c.r!==i){c.r=i;c.make=[]}c.at='';save('crafts',crafts);open(o.P.x.id)})};
  el.querySelectorAll('[data-lp]').forEach(i=>i.onchange=()=>{ck.p=[...el.querySelectorAll('[data-lp]:checked')].map(j=>j.dataset.lp);save('bestcraft',ck);M.learn=null;$('lb').innerHTML='<p>Working out the recipes…</p>';setTimeout(list,20)});
  $('lm').onchange=e=>{lk.max=e.target.value!==''&&+e.target.value>=0?e.target.value:'';keep();list();push()};$('lo').onchange=e=>{lk.sort=e.target.value;keep();list()};
  setTimeout(list,30)}
// The same list for the addon.
const learnOut=()=>learnRank().rows.filter(o=>!lk.hide.includes(o.r.spell)&&(lk.max===''||o.c.c<=+lk.max*1e4)).slice(0,40).map(o=>({s:o.r.spell,n:recipeOf(o),c:o.c.c,h:o.c.how,...(o.c.id?{i:o.c.id}:{}),...(o.c.by?{w:o.c.by}:{}),...(o.c.need?{q:o.c.need}:{}),u:Math.round(o.use),k:o.pay,m:Math.round(o.month),l:o.l.map(c=>c.name)}));
