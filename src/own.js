// ---------- listing deposits, what your own sales say, and what to do with items you own ----------
// The game keeps the deposit when an auction runs out or is cancelled: a share of the vendor price by length, five times that at neutral.
const DEPOSIT={2:.05,8:.2,24:.6},listHours=()=>DEPOSIT[cc.hrs]?cc.hrs:24;
function vendorOf(x){for(const s of dk.saves||[]){const v=s.db?.vendor?.[x.id];if(v!=null)return v}if(VENDOR[x.id]!=null)return VENDOR[x.id];
  // New in Forever and not read by the addon yet: assume it is like other items of its kind.
  const g=M.vend??=new Map(),k=x.cls+'.'+x.sub+'.'+x.q;if(!g.has(k)){const a=[];for(const y of M.it.values())if(y.cls===x.cls&&y.sub===x.sub&&y.q===x.q&&VENDOR[y.id]!=null)a.push(VENDOR[y.id]);g.set(k,a.length?median(a):0)}return g.get(k)}
const atNeutral=neu=>!!neu||S.faction==='neutral';
const depositOf=(x,neu)=>Math.max(1,Math.round(vendorOf(x)*DEPOSIT[listHours()]*(atNeutral(neu)?5:1)));
// An auction that sells half the time is listed twice for each sale, so it loses one deposit.
const lostDeposit=(x,neu)=>depositOf(x,neu)*(1/rateOf(x,neu)-1);
// The share of a sale that is gone: the auction cut and the deposits lost on the way.
const cutFor=(x,neu,sale)=>{const c=atNeutral(neu)?.15:M.cut;return sale>0?Math.min(.95,c+lostDeposit(x,neu)/sale):c};

// ---- your own sales ----
// Auctions from the mail of the last 60 days, by item and auction house. The 15% cut gives neutral sales away.
const isNeutral=s=>s.gold>0&&s.cut/s.gold>.1;
function ownStats(){
  if(M.own)return M.own;const m=M.own=new Map(),from=Date.now()/1000-60*DAY,who=new Set(allowed().map(c=>c.acc+'|'+c.name));
  const idOf=s=>s.id||(M.byName??=new Map(M.names.map(x=>[x.name,x.id]))).get(s.name);
  const at=(k)=>{if(!m.has(k))m.set(k,{sold:0,fail:0,units:0,sales:[],days:new Map()});return m.get(k)};
  for(const s of dk.saves||[]){
    for(const r of Object.values(s.db?.sales||{})){const i=idOf(r);if(!i||r.t<from||!(r.n>0)||!who.has(s.account+'|'+r.who))continue;const o=at(i+(isNeutral(r)?'n':'')),d=Math.floor(r.t/DAY);o.sold++;o.units+=r.n;o.sales.push({t:r.t,p:r.gold/r.n});o.days.set(d,(o.days.get(d)||0)+r.n)}
    // The mail doesn't say where an auction ran out: count it where you usually sell that item.
    for(const r of Object.values(s.db?.expired||{})){const i=idOf(r);if(!i||r.cancelled||r.t<from||!who.has(s.account+'|'+r.who))continue;const a=m.get(i+''),b=m.get(i+'n');at(i+(b&&b.sold>(a?.sold||0)?'n':'')).fail++}}
  return m}
// Three auctions are the least to learn anything from. Every figure leans on the region's average until there are plenty.
const OWN_MIN=3;
function ownOf(x,neu,N){
  if(cc.learn===false||S.faction==='neutral'||!CH.length)return null;const s=ownStats().get(x.id+(neu?'n':''));if(!s||s.sold+s.fail<OWN_MIN)return null;
  const h=neu?(N||M.nall?.get(x.id))?.p:prices(x.id,true),rs=[];
  if(h)for(const q of s.sales){let i=Math.floor((q.t-M.allDays[0])/DAY);i=Math.min(i,h.length-1);const d=h.slice(Math.max(0,i-2),i+1).filter(v=>v!=null);if(i>=0&&d.length)rs.push(Math.log(q.p/median(d)))}
  return {...s,rate:((x.rate??.5)*6+s.sold)/(6+s.sold+s.fail),price:Math.min(1.15,Math.max(.75,Math.exp(rs.reduce((a,b)=>a+b,0)/(rs.length+3)))),best:Math.max(0,...s.days.values())}}
const rateOf=(x,neu)=>Math.min(1,Math.max(.1,ownOf(x,neu)?.rate??x.rate??.5)),priceOf=(x,neu,N)=>ownOf(x,neu,N)?.price??1;
function ownRowsLearned(){const o=[];if(!M||S.faction==='neutral')return o;for(const [k,s] of ownStats()){const neu=String(k).endsWith('n'),x=M.it.get(parseInt(k)),w=x&&ownOf(x,neu);if(w)o.push({x,neu,w,was:x.rate??.5})}return o.sort((a,b)=>b.w.sold+b.w.fail-a.w.sold-a.w.fail)}
function ownTable(){const l=ownRowsLearned(),any=(dk.saves||[]).some(s=>Object.keys(s.db?.sales||{}).length);
  return `<h3 class="ph2">What your own sales say</h3><p><label class="chk"><input type="checkbox" id="cl" ${cc.learn===false?'':'checked'}> Adjust plans using my own sales</label></p>${cc.learn===false?'':l.length?`<div class="scroll"><table class="stack"><thead><tr><th>Item</th><th>Where</th><th>Auctions sold</th><th>Most sold in a day</th><th>Price you plan on</th><th>Chance an auction sells</th></tr></thead><tbody>${l.slice(0,30).map(({x,neu,w,was})=>`<tr><td class="name" data-l="Item">${il(x.id,x.name)}</td><td data-l="Where">${neu?'Neutral':esc(facName())}</td><td data-l="Auctions sold">${w.sold} of ${w.sold+w.fail}</td><td data-l="Most in a day">${w.best.toLocaleString()}</td><td data-l="Price">${Math.abs(w.price-1)<.01?'As listed':pct(w.price-1)+' against the usual'}</td><td data-l="Chance">${Math.round(w.rate*100)}%${Math.abs(w.rate-was)>=.01?` <small>was ${Math.round(was*100)}%</small>`:''}</td></tr>`).join('')}</tbody></table></div><p class="cap">From the last 60 days of auction mail, for items with at least ${OWN_MIN} finished auctions. The more you sell, the more plans follow your own results instead of the region’s average.</p>`:`<p>${any?`Nothing yet. An item counts once ${OWN_MIN} of your auctions for it have sold or run out.`:'Nothing yet. The addon reads your sales and expired auctions from the mailbox by itself.'}</p>`}`}

// ---- what to do with items you own ----
function allOwned(){const o=new Map(),acc=new Set(),add=l=>{for(const i in l||{})o.set(+i,(o.get(+i)||0)+l[i])};for(const c of allowed()){if(cc.off[c.key])continue;add(c.bags);add(c.bank);acc.add(c.acc)}for(const s of dk.saves||[])if(acc.has(s.account))add(s.db?.warband);return o}
function sellPlan(x){const t=timing(x.id),ok=t&&t.level!=='weak',sale=(levelNow(prices(x.id)||[],t)??x.mkt)*(ok?Math.exp(t.e[t.sell]):1)*priceOf(x);return {sale,net:sale*(1-cutFor(x,false,sale)),on:ok?nextDay(t.sell):null,wd:ok?t.sell:null}}
function ownAdvice(){
  if(M.advice)return M.advice;const have=allOwned(),use=new Map(),out=[],skip=new Set([SALT.tool,...Object.values(TABLES).map(t=>t.id)]);
  // What one of a material is worth inside each craft: what the craft pays, less everything else it needs.
  for(const P of ranked(false)){if(hiddenCraft(P)||P.cost==null||(anyCrew()&&!who(P.r).length))continue;const all=P.mats.reduce((t,m)=>t+m.q*m.lvl,0);if(!all)continue;
    for(const m of P.mats){const n=have.get(m.id);if(!n||m.own!=null)continue;const each=(P.net-P.tab-P.cost*(1-m.q*m.lvl/all))/m.q,room=P.cool>=20?who(P.r).reduce((t,c)=>t+usesOf(c,P.r,P.cool),0)*P.r.qty:P.vol.n,k=Math.floor(Math.min(n/m.q,room)/P.r.qty+1e-6)*P.r.qty;
      if(k<1)continue;if(!use.has(m.id))use.set(m.id,[]);use.get(m.id).push({P,each,k,q:m.q})}}
  for(const [id,n] of have){const x=M.it.get(id);if(!x||skip.has(id))continue;const s=sellPlan(x),v=vendorOf(x),base=Math.max(s.net,v),u=(use.get(id)||[]).sort((a,b)=>(b.each-base)*b.k*b.q-(a.each-base)*a.k*a.q)[0],vol=volume(x,s.wd);if(Math.max(s.net,v)*n<1e3)continue;
    const o={x,n,s,v,vol,act:'sell',gain:0};if(v>s.net)o.act='vendor';if(u&&u.each>base*1.05){o.act='craft';o.u=u;o.used=Math.min(n,Math.ceil(u.k*u.q-1e-6));o.gain=(u.each-Math.max(s.net,v))*o.used}
    o.worth=(o.act==='craft'?o.used*u.each+(n-o.used)*Math.max(s.net,v):Math.max(s.net,v)*n);out.push(o)}
  return M.advice=out.sort((a,b)=>b.worth-a.worth)}
function viewOwn(){
  const el=$('p-own'),l=ownAdvice(),c=l.filter(o=>o.act==='craft').sort((a,b)=>b.gain-a.gain),r=l.filter(o=>o.act!=='craft');
  const when=o=>o.s.on==null?'Any day':span(o.s.on),few=o=>o.act==='sell'&&o.n>Math.max(1,o.vol.n)?`<br><small>About ${Math.max(1,Math.floor(o.vol.n)).toLocaleString()} a day</small>`:'';
  el.innerHTML=`<h2>Sell or craft what you own</h2><p>What is in your characters’ bags and banks, and whether each material is worth more sold as it is or crafted into something.</p>${allowed().length?crewPick():''}
  ${!l.length?`<p>${CH.some(q=>q.bags)?'Nothing worth 10 silver or more that the auction house trades.':'Nothing saved yet. Visit your bank in the game, then press Sync. “Save what is in your bags and bank” has to be on in the addon’s settings.'}</p>`:''}
  ${c.length?`<h3 class="ph2">Worth more crafted</h3><div class="scroll"><table class="stack"><thead><tr><th>You have</th><th>Make</th><th>Who</th><th>Worth each, sold as it is</th><th>Worth each, crafted</th><th>Extra gold</th></tr></thead><tbody>${c.slice(0,40).map(o=>`<tr><td class="name" data-l="You have">${o.n.toLocaleString()} × ${il(o.x.id,o.x.name)}</td><td data-l="Make"><span>${o.u.k.toLocaleString()} × ${il(o.u.P.x.id,o.u.P.x.name)}<br><small>Uses ${o.used.toLocaleString()} of them</small></span></td><td data-l="Who">${esc(names(who(o.u.P.r)).replace(' and ',' or '))}</td><td data-l="Sold as it is">${gold(Math.max(o.s.net,o.v))}</td><td data-l="Crafted">${gold(o.u.each)}</td><td data-l="Extra gold"><b class="gd">${gold(o.gain)}</b></td></tr>`).join('')}</tbody></table></div><p class="cap">“Crafted” is what the finished item brings in, after the auction cut, deposits, crafting tables and every other material at today’s prices. Each row stands alone, so two rows may want the same craft. The amount is what should sell in one day.</p>`:''}
  ${r.length?`<h3 class="ph2">Worth more sold as it is</h3><div class="scroll"><table class="stack"><thead><tr><th>You have</th><th>Where</th><th>When</th><th>You get, each</th><th>Total</th></tr></thead><tbody>${r.slice(0,60).map(o=>`<tr><td class="name" data-l="You have">${o.n.toLocaleString()} × ${il(o.x.id,o.x.name)}</td><td data-l="Where">${o.act==='vendor'?'Any vendor':'Auction house'}</td><td data-l="When"><span>${o.act==='vendor'?'Any time':when(o)}${few(o)}</span></td><td data-l="Each">${gold(Math.max(o.s.net,o.v))}</td><td data-l="Total"><b>${gold(Math.max(o.s.net,o.v)*o.n)}</b></td></tr>`).join('')}</tbody></table></div><p class="cap">After the auction cut and deposits. Soulbound items are left out. Times are ${esc(zname())}.</p>`:''}`}
// The same advice for the addon, which shows it against what is in the bags at that moment.
const ownOut=()=>ownAdvice().slice(0,150).map(o=>({i:o.x.id,a:o.act,s:Math.round(Math.max(o.s.net,o.v)),w:o.act==='vendor'?'any time':o.s.wd==null?'any day':wn(o.s.wd),...(o.act==='craft'?{c:Math.round(o.u.each),p:o.u.P.x.id,k:o.u.k,q:+o.u.q.toFixed(3)}:{}),d:Math.max(1,Math.floor(o.vol.n))}));
