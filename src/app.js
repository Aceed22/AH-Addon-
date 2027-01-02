const API='https://umbralmarket.com/api/forever/v1',$=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const T=s=>Date.parse(s+'T00:00:00Z')/1000,pct=(v,d=0)=>(v>0?'+':v<0?'−':'')+Math.abs(100*v).toFixed(d)+'%';
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem('ahw.'+k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem('ahw.'+k,JSON.stringify(v))}catch{}};
const gold=c=>{if(c==null||!isFinite(c))return '–';const n=c<0;c=Math.round(Math.abs(c));const g=Math.floor(c/1e4),s=Math.floor(c%1e4/100),k=c%100;
  return (n?'−':'')+(g>=100?g.toLocaleString('en-US')+'g':g?g+'g'+(s?' '+s+'s':''):s?s+'s'+(k&&s<10?' '+k+'c':''):k+'c')};
// ---------- time zone ----------
// Daily prices are averages over UTC days. We show each as its real 24-hour window in the chosen zone.
const ZONES=['Australia/Melbourne','Australia/Brisbane','Australia/Adelaide','Australia/Perth','Pacific/Auckland','Asia/Singapore','Asia/Tokyo','Europe/London','Europe/Berlin','America/New_York','America/Chicago','America/Denver','America/Los_Angeles','UTC'];
const HOME=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const zone=()=>S.zone||HOME,F_={};
const fmt=(ts,o)=>(F_[zone()+JSON.stringify(o)]??=new Intl.DateTimeFormat('en-US',{...o,timeZone:zone()})).format(ts*1000);
const offs={};
const offset=ts=>{const k=zone()+Math.floor(ts/3600);if(offs[k]==null){const p={};for(const q of(F_[zone()+'p']??=new Intl.DateTimeFormat('en-US',{timeZone:zone(),hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'})).formatToParts(ts*1000))p[q.type]=+q.value;
  offs[k]=(Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)/1000-Math.floor(ts/60)*60)/3600}return offs[k]};
const city=z=>z.split('/').pop().replace(/_/g,' ');
const utc=o=>'UTC'+(o?(o>0?'+':'−')+Math.floor(Math.abs(o))+(o%1?':'+String(Math.round(Math.abs(o)%1*60)).padStart(2,'0'):''):'');
const zname=()=>zone()==='UTC'?'UTC':`${city(zone())} time (${utc(offset(Date.now()/1000))})`;
const clock=ts=>fmt(ts,{hour:'numeric',...(offset(ts)%1?{minute:'2-digit'}:{})});
const wday=(ts,w='short')=>fmt(ts,{weekday:w});
const day=ts=>fmt(ts+DAY/2,{weekday:'short',month:'short',day:'numeric'});      // the local day that holds most of the window
const cal=ts=>new Date(ts*1000).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
const wn=w=>wday(anyNext(w)+DAY/2,'long');
const span=ts=>playOn()&&hoursText(ts)||fullSpan(ts);
const fullSpan=ts=>{const e=ts+DAY,d={month:'short',day:'numeric'};
  if(ts===today0())return `Now, until ${wday(e)} ${clock(e)}`;
  return `${wday(ts)}, ${fmt(ts,d)}, ${clock(ts)} to ${wday(e)} ${clock(e)}`};
// ---------- play hours ----------
// One rule per local weekday, 0 = Sunday: null = not playing, or [from,to] in hours. to <= from runs past midnight.
let play=load('play',{on:false,week:Array(7).fill(0).map(()=>[0,24]),days:{}});
const playOn=()=>play.on,ANY=r=>r&&r[0]===0&&r[1]===24;
const local=t=>new Date((t+offset(t)*3600)*1000),iso=d=>d.toISOString().slice(0,10);
const ruleOn=d=>{const k=iso(d);return k in play.days?play.days[k]:play.week[d.getUTCDay()]};
function playable(t){const d=local(t),h=d.getUTCHours(),a=ruleOn(d),b=ruleOn(new Date(+d-864e5));
  return !!(a&&h>=a[0]&&(a[1]<=a[0]||h<a[1]))||!!(b&&b[1]<=b[0]&&h<b[1])}
const nowH=()=>Math.floor(Date.now()/36e5)*3600;
function hrsIn(ts,past){const o=[];for(let t=ts;t<ts+DAY;t+=3600)if((past||t>=nowH())&&(!play.on||playable(t)))o.push(t);return o}
const hrsAll=ts=>Array.from({length:24},(_,i)=>ts+i*3600);
// Weekdays with at least one reachable hour in their next window.
let canC=null;const canPlay=()=>{if(!play.on)return null;const k=zone()+today0();if(canC?.k!==k)canC={k,v:[0,1,2,3,4,5,6].map(w=>hrsIn(anyNext(w),1).length>0)};return canC.v};
function hoursText(ts){const l=hrsIn(ts);if(!l.length)return '';const g=[];for(const t of l){const z=g.at(-1);if(z&&z[1]===t)z[1]=t+3600;else g.push([t,t+3600])}
  if(g.length===1&&g[0][1]-g[0][0]>=DAY)return '';
  return g.map(([a,b])=>{const d=wday(b-1)!==wday(a)&&new Date(local(b)).getUTCHours()!==0?wday(b)+' ':'';
    return a<=nowH()&&ts===today0()?`Now, until ${wday(b-1)} ${clock(b)}`:`${wday(a)}, ${fmt(a,{month:'short',day:'numeric'})}, ${clock(a)} to ${d}${clock(b)}`}).join(', or ').replace(/\b12 AM/g,'midnight')}
// Best reachable hour in a window, and the hour we would have picked with no limits.
function bestTime(ts,h,k){if(ts==null||!h||h.level==='weak')return null;const l=hrsIn(ts);if(!l.length)return null;const sg=k==='buy'?1:-1,lh=t=>local(t).getUTCHours(),
  top=(a)=>a.reduce((x,y)=>(h.e[lh(y)]-h.e[lh(x)])*sg<0?y:x),t=top(l),ideal=h[k],cost=(h.e[lh(t)]-h.e[ideal])*sg;
  return {t,txt:`${wday(t,'long')} around ${hr(lh(t))}`,ideal,missed:play.on&&lh(t)!==ideal&&cost>.004?cost:0}}
const hr=h=>new Date(2000,0,1,h).toLocaleTimeString('en-US',{hour:'numeric'});
// US PvP Alliance is the default. Copies that saved the old default, US PvE, move over once, with their price alerts.
const DEFAULT_AH={region:'us',set:'A',faction:'alliance'};
if(!load('home',0)){const s=load('settings',null),a=load('alerts',{});if(s)save('settings',{...s,...DEFAULT_AH});if(a.us111&&!a.us110)save('alerts',{...a,us110:a.us111});save('home',1)}
const S={...DEFAULT_AH,item:13511,tab:'item',...load('settings',{})};
let watch=load('watch',[13511,12360]),crafts=load('crafts',{13511:{on:true,n:10,r:0,make:[],own:{}},12360:{on:true,n:3,r:0,make:[],own:{}}}),notes=load('notes',[]),rk=load('rank',{gold:'',g:'',now:false,sort:'rate'}),flips=load('flips',{}),neut=load('neutral',{}),ck=load('bestcraft',{p:['alchemy'],sort:'total',hide:[]}),alerts=load('alerts',{}),routes=load('routes',{}),gp={auto:true,...load('plan',{gold:'',type:'hold',k:5})},fired={};const cando=load('cando',{}); // how many of an item you say you can sell in a day
let M=null,RC=null,tick=0;
const get=async p=>{const r=await fetch(API+p);if(!r.ok)throw Error(r.status===429?'The price service asked us to slow down. Try again in a minute.':'The price service answered with error '+r.status+'.');return r.json()};

// ---------- data ----------
async function boot(){
  const my=++tick;$('msg').hidden=true;$('main').setAttribute('aria-busy','true');$('status').textContent='Loading prices…';
  try{
    const H=await get('/houses?region='+S.region);
    const sets=H.sets.filter(s=>!s.empty);let st=sets.find(s=>s.set===S.set)||sets[0];S.set=st.set;
    const house=st.houses[S.faction];
    const [I,D,R]=await Promise.all([get(`/items?region=${S.region}&set=${S.set}&faction=${S.faction}`),get(`/history?region=${S.region}&house=${house}`),RC||get('/recipes')]);
    if(my!==tick)return;
    addSalt(R);RC=R;const f=Object.fromEntries(I.fields.map((n,i)=>[n,i])),it=new Map();
    for(const r of I.rows){if(r[f.bkey]||it.has(r[f.id]))continue;
      it.set(r[f.id],{id:r[f.id],name:r[f.name],icon:r[f.icon],q:r[f.q],cls:r[f.cls],sub:r[f.sub],minp:r[f.minp],mkt:r[f.mkt],qty:r[f.qty],sold:r[f.sold_per_day]||0,rate:r[f.sale_rate],avg:r[f.avg_sale],chg:r[f.chg24]})}
    const mk=D.fields.indexOf('mkt'),qy=D.fields.indexOf('qty'),by=new Map();
    for(const r of R.recipes)if(r.product){if(!by.has(r.product))by.set(r.product,[]);by.get(r.product).push(r)}
    // today's day is still filling up, so timing uses full days only
    const today=Math.floor(Date.now()/1000/DAY)*DAY,n=D.days.findIndex(d=>d>=today),N=n<0?D.days.length:n;
    // Sales are an average over the region's auction houses, so a smaller house counts for less and a bigger one for more.
    const ls=sets.flatMap(s=>[s.listings.alliance,s.listings.horde]).filter(Boolean),mean=ls.reduce((a,b)=>a+b,0)/ls.length||1,size=f=>(st.listings[f]||0)/mean;
    M={size:size(S.faction),nsize:Math.min(1,size('neutral')),fall:new Map(load('fall2',{house:0}).house===S.region+house?load('fall2',{}).v:[]),house,nset:S.set,nhouse:S.faction==='neutral'?null:st.houses.neutral,neu:new Map(),ts:I.ts,it,hist:D.items,days:D.days.slice(0,N),allDays:D.days,mk,qy,N,by,prior:new Map(),fit:new Map(),hours:new Map(),cut:S.faction==='neutral'?.15:.05};
    for(const [id,x] of it)x.g=group(x);
    M.names=[...it.values()].sort((a,b)=>a.name.length-b.name.length);
    fillSets(sets);$('status').innerHTML=`Prices from ${fmt(M.ts,{weekday:'long',hour:'numeric',minute:'2-digit'})}, ${esc(zname())}`;
    $('main').removeAttribute('aria-busy');if(!M.it.has(S.item))S.item=[...watch,13511,2589].find(i=>M.it.has(i))??M.names[0].id;
    render();checkAlerts();push();
  }catch(e){if(my!==tick)return;$('main').removeAttribute('aria-busy');$('status').textContent='';$('msg').hidden=false;
    $('msgt').textContent=e instanceof TypeError?'Could not reach the price service. If you are looking at a preview of this file, download it and open it in your browser.':e.message}
}
const group=x=>x.cls===0&&[1,2,3].includes(x.sub)?'alch':x.cls+'.'+x.sub;
const GN={alch:'potions, elixirs and flasks','7.9':'herbs','7.7':'ore, stone and bars','7.6':'leather and hides','7.5':'cloth','7.12':'enchanting materials','7.10':'elemental materials','7.8':'cooking ingredients','7.1':'engineering parts','7.11':'other crafting materials','0.5':'food and drink','12.0':'quest items','0.8':'other consumables'};
const gname=g=>GN[g]||'similar items';
const prices=(id,all)=>{const h=M.hist[id];if(!h)return null;const a=h.map(p=>p?p[M.mk]:null);return all?a:a.slice(0,M.N)};
const hits=(e,x)=>e.all||(e.m&&e.m.test(x.name))||(e.g&&e.g.includes(x.g));
const breaks=x=>[...new Set(NEWS.filter(e=>e.step&&!e.soft&&hits(e,x)).map(e=>T(e.step)))];
// Darkmoon cards follow the monthly Faire, not the weekday, so they have their own page.
const liquid=x=>!DM.has(x.id)&&x.sold*x.mkt>2e5&&M.hist[x.id]&&M.hist[x.id].filter(p=>p&&p[M.qy]>=10).length>=Math.min(45,M.N*.8);
function fitOf(x){if(!M.fit.has(x.id)){const p=prices(x.id);M.fit.set(x.id,p?weekday(M.days,p,breaks(x)):null)}return M.fit.get(x.id)}
function priorOf(g){
  if(!M.prior.has(g)){const f=[...M.it.values()].filter(x=>x.g===g&&liquid(x)).sort((a,b)=>b.sold*b.mkt-a.sold*a.mkt).slice(0,40).map(fitOf).filter(Boolean);
    M.prior.set(g,f.length>=5?[0,1,2,3,4,5,6].map(j=>median(f.map(q=>q.e[j]))):[0,0,0,0,0,0,0])}
  return M.prior.get(g)}
function timing(id){const x=M.it.get(id);if(!x)return null;const f=fitOf(x);return f?{...pickDays(f,priorOf(x.g),canPlay()),clean:f.clean}:null}
const level7=p=>{const a=p.filter(v=>v!=null).slice(-7);return a.length?median(a):null};
// Where the price stands now: last four days with the weekday lean taken out.
const levelNow=(p,t)=>{const e=t&&t.level!=='weak'?t.e:null,a=[];for(let i=p.length-1;i>=0&&a.length<4;i--)if(p[i]!=null)a.push(p[i]/(e?Math.exp(e[wdOf(M.days[i])]):1));return a.length?median(a):null};
function nowVs(id){const x=M.it.get(id),p=prices(id);if(!p||!x)return null;const m=median(p.slice(-14));return m?x.mkt/m-1:null}
// Hourly points come for 7 days. Keep what we have seen so the hour pattern firms up over time.
// Some hourly scans miss half of the auctions, or show a batch that is gone the next hour. A fall that undoes itself like that isn't a sale.
function fellIn(p){let fell=0;const at=i=>p[i][4];for(let i=1;i<p.length;i++){const f=at(i-1)-at(i);if(f<=0||p[i][0]-p[i-1][0]>7200)continue;
  if((i+1<p.length&&at(i+1)-at(i)>f*.5)||(i>1&&at(i-1)-at(i-2)>f*.5&&at(i-1)-at(i-2)<f*2))continue;fell+=f}return fell}
async function hoursOf(id){
  const key=M.house+S.region+id;if(M.hours.has(id))return M.hours.get(id);
  const h=M,r={points:await pointsOf(id,M.house,'7d').p};
  const old=load('h.'+key,[]),m=new Map(old.map(p=>[p[0],p]));for(const p of r.points)if(p[2])m.set(p[0],[p[0],0,p[2]]);
  const all=[...m.values()].sort((a,b)=>a[0]-b[0]).slice(-24*42);if(watch.includes(id))save('h.'+key,all);
  const fell=fellIn(r.points);
  if(r.points.length>=100){h.fall.set(id,[Math.floor(Date.now()/1000),Math.round(fell/(r.points.at(-1)[0]-r.points[0][0])*DAY)]);save('fall2',{house:S.region+h.house,v:[...h.fall].slice(-400)});if(M===h&&$('sd')?.dataset.id==id)$('sd').textContent=soldHere(h.it.get(id))}
  const out=hours(all,offset);h.hours.set(id,out);return out}

function cause(x,s){ // best news match for a swing, then whether the whole group moved
  const own=notes.map(n=>({d:n.d,step:n.d,win:[-1,4],dir:0,t:n.t,m:{test:v=>!n.i||v.toLowerCase().includes(n.i.toLowerCase())},mine:1}));
  const c=[...own,...NEWS].filter(e=>e.step&&hits(e,x)&&(!e.dir||Math.sign(s.d)===e.dir)).map(e=>({e,k:(s.ts-T(e.step))/DAY})).filter(o=>o.k>=o.e.win[0]&&o.k<=o.e.win[1]);
  c.sort((a,b)=>(a.e.all?1:0)-(b.e.all?1:0)||(a.e.soft?1:0)-(b.e.soft?1:0)||Math.abs(a.k)-Math.abs(b.k));
  const g=groupMove(x.g,s.i);return {news:c[0]?.e,g,wide:Math.sign(g)===Math.sign(s.d)&&Math.abs(g)>=Math.abs(s.d)*.45}}
function groupMove(g,i){M.gm??=new Map();const k=g+i;if(!M.gm.has(k)){
  const a=[...M.it.values()].filter(x=>x.g===g&&liquid(x)).map(x=>{const p=prices(x.id),u=median(p.slice(i-3,i)),v=median(p.slice(i,i+3));return u&&v?Math.log(v/u):null}).filter(v=>v!=null);
  M.gm.set(k,a.length>=5?median(a):0)}return M.gm.get(k)}
const causeText=(x,s)=>{const c=cause(x,s);
  if(c.news)return `${c.news.mine?'Your note: ':c.news.soft?'Possible cause: ':'Likely cause: '}${c.news.src?`<a href="${c.news.src}" target="_blank" rel="noopener">${esc(c.news.t)}</a>`:esc(c.news.t)}`;
  return c.wide?`No matching patch note. Most ${gname(x.g)} moved the same way (${pct(Math.exp(c.g)-1)}).`:'No matching patch note, and similar items didn’t move with it. Often this is one seller or a short supply.'};

// ---------- crafting ----------
const COOL={'Transmute: Arcanite':47,'Transmute: Legionite':47,'Mooncloth':95,'Transmute: Iron to Gold':1,'Transmute: Mithril to Truesilver':1,'Refined Deeprock Salt':71};
for(const n of['Air to Fire','Fire to Earth','Earth to Water','Water to Air','Undeath to Water','Water to Undeath','Life to Earth','Earth to Life'])COOL['Transmute: '+n]=23;
const cfg=id=>crafts[id]??={on:false,n:COOL[M.by.get(id)?.[0]?.name]>=40?3:10,r:0,make:[],own:{}};
function materials(id,c){
  const out=new Map(),subs=new Map(),rs=M.by.get(id);
  // subs: what has to be made first, ingredients before what they go into
  const walk=(r,k,seen)=>{for(const [m,q] of r.reagents){const mk=M.by.has(m)&&!seen.includes(m)?makes(c,m):null;
    if(mk){walk(mk.r,q*k/mk.r.qty,[...seen,m]);const s=subs.get(m);if(s)s.q+=q*k;else subs.set(m,{id:m,r:mk.r,q:q*k})}else out.set(m,(out.get(m)||0)+q*k)}};
  const r=rs[Math.min(c.r,rs.length-1)];walk(r,1/r.qty,[id]);return {need:out,subs:[...subs.values()]}}
function plan(id,use){
  const x=M.it.get(id),c=use||cfg(id),rs=M.by.get(id);if(!rs||!x)return null;
  const r=rs[Math.min(c.r,rs.length-1)],{need,subs}=materials(id,c),mats=[],missing=[];
  const sum=Array(M.N).fill(0);let prior=[0,0,0,0,0,0,0],w=0,nowc=0,br=new Set();
  for(const [m,q] of need){
    const y=M.it.get(m),own=c.own[m],p=own!=null?Array(M.N).fill(own):prices(m);
    const o={id:m,q,name:y?.name||'Item '+m,own,now:own??y?.mkt,lvl:own??(p?level7(p):y?.mkt),t:own==null&&y?timing(m):null,stock:y?.qty||0};mats.push(o);
    if(o.now==null){missing.push(o);continue}
    nowc+=q*o.now;if(own==null&&y)breaks(y).forEach(b=>br.add(b));
    let last=null;const first=p?.find(v=>v!=null);
    for(let i=0;i<M.N;i++){const v=p?p[i]??last:o.now;last=v;sum[i]=sum[i]==null||v==null?null:sum[i]+q*v}
    if(own==null&&y){const cost=q*o.lvl,pr=priorOf(y.g);prior=prior.map((v,j)=>v+cost*pr[j]);w+=cost}
  }
  const f=missing.length||!w?null:weekday(M.days,sum,[...br]),mt=f?pickDays(f,prior.map(v=>v/w),canPlay()):null,pt=timing(id);
  const lvl=missing.length?null:w?levelNow(sum,mt):nowc,plv=levelNow(prices(id)||[],pt)??x.mkt;
  const eb=mt&&mt.level!=='weak'?Math.exp(mt.e[mt.buy]):1,es=pt&&pt.level!=='weak'?Math.exp(pt.e[pt.sell]):1;
  const sale=plv*es*priceOf(x),cut=cutFor(x,false,sale);
  return {x,c,r,rs,mats,missing,subs,mt,pt,sum,base:M.cut,cut,cost:lvl==null?null:lvl*eb,sale,net:sale*(1-cut),nowc:missing.length?null:nowc,nowNet:x.mkt*(1-cutFor(x,false,x.mkt)),cool:COOL[r.name]}}

// The same craft, bought here and sold at the neutral auction house.
const NMIN=5;
function toNeutral(P,N){
  if(!P||!N?.now)return null;
  const x=P.x,full=N.p.slice(0,M.N),f=weekday(M.days,full,breaks(x)),pt=f?pickDays(f,priorOf(x.g),canPlay()):null,ok=pt&&pt.level!=='weak',now=N.now.mkt;
  // Never plan on more than today's neutral price supports.
  const sale=Math.min(levelNow(full,pt)??now,now/(ok?Math.exp(pt.e[wdOf(today0())]):1))*(ok?Math.exp(pt.e[pt.sell]):1)*priceOf(x,true,N),cut=cutFor(x,true,sale);
  const Q={...P,pt,base:.15,cut,sale,net:sale*(1-cut),nowNet:now*(1-cut),N,home:P.net,past:[]},mk=P.mt&&P.mt.level!=='weak',b=buyAt(Q),e=sellAt(Q,b),hold=e==null?0:Math.round((e-(b??today0()))/DAY);
  Q.seen=full.slice(-14).filter(v=>v!=null).length;Q.weekly=mk||ok;
  for(let i=Math.max(0,M.N-42);i+hold<M.N;i++){if(mk?wdOf(M.days[i])!==P.mt.buy:ok&&wdOf(M.days[i+hold])!==pt.sell)continue;const c=P.sum[i],v=full[i+hold];if(c!=null&&v)Q.past.push(v*(1-cut)-c)}
  Q.wins=Q.past.filter(v=>v>0).length;return Q}

// Best recipe per item for one profession. Skips items that hardly sell and prices far above what buyers pay.
function craftRank(prof,all,ok=knows,noTab=false){
  const out=[],seen=new Set();chains();
  for(const rec of RC.recipes){const id=rec.product,x=M.it.get(id);if(rec.profession!==prof||!x||seen.has(id))continue;const N=all?.get(id);if(all&&!(N?.now.qty>=NMIN))continue;
    if(x.sold<1)continue;
    seen.add(id);const rs=M.by.get(id);let best=null;
    rs.forEach((q,i)=>{if(q.profession!==prof||!ok(q)||(noTab&&needsTable(q)))return;const own=crafts[id],c={n:1,r:i,make:own?.r===i?own.make:[],buy:own?.buy,own:own?.own||{},noTab};
      let quick=0;for(const [m,k] of q.reagents){quick+=(c.own[m]??unitOf(m,noTab))*k}
      if(quick/q.qty>(all?N.now.mkt*.85:x.mkt)*1.35)return; // no timing closes this gap
      let P=plan(id,c);if(all&&P.cost!=null){P=toNeutral(P,N);if(P.seen<10||P.past.length<3||P.wins<P.past.length/2)return}if(P.cost==null||(x.avg&&P.sale>x.avg*1.5))return;
      // Few sales make a shaky price, so go no higher than what buyers usually pay.
      if(x.sold<5&&x.avg&&P.sale>x.avg){P.sale=x.avg;P.net=P.sale*(1-P.cut)}
      P.profit=P.net-P.cost;P.rate=P.profit/P.cost;if(!best||P.profit>best.profit)best=P});
    if(!best)continue;
    best.vol=volume(x,steady(best.pt),all?best.N:null,best.r.qty);const cap=Math.min(best.vol.n,...best.mats.filter(m=>m.own==null).map(m=>m.stock*.3/m.q));
    best.crew=who(best.r);best.n=best.cool>=20?Math.min(Math.max(1,Math.floor(168/best.cool))*Math.max(1,best.crew.length),Math.max(1,Math.floor(best.vol.n/best.r.qty)))*best.r.qty:Math.floor(cap/best.r.qty)*best.r.qty;best.prof=prof;
    best.tab=tabCost(best,Math.max(best.n,best.r.qty))/Math.max(best.n,best.r.qty);best.profit-=best.tab;best.rate=best.profit/(best.cost+best.tab);
    if(best.n>=1||best.cool)out.push(best)}
  return out}

// ---------- how many should sell ----------
// day: likely sales a day on the auction house you sell on. n: how many of them to count on for one selling day.
// That is a tenth of the low estimate of a day's sales unless you ask for more, because other sellers share them and the estimate is rough.
// Less for items whose auctions often expire, and less when more than usual are listed on that weekday.
// The price source has no sales by weekday, and none at all for neutral, where its size against the other houses stands in.
function crowd(x,wd){const h=M.hist[x.id];if(wd==null||!h)return 1;let a=0,n=0,b=0,k=0;for(let i=Math.max(0,M.N-42);i<M.N;i++){const q=h[i]?.[M.qy];if(q==null)continue;a+=q;n++;if(wdOf(M.days[i])===wd){b+=q;k++}}
  return k>=3&&a?Math.min(2,Math.max(1,b/k/(a/n))):1}
// Nobody publishes what sells on one auction house, so this sits between two signs of it. Low: the region's sales per auction house,
// scaled to the size of this one. High: how much disappears from this one each day, times the share of auctions that sell. Some of what
// disappears was cancelled and listed again, so that one runs high. Where the hours haven't been loaded, 1.8 times what is usually
// listed stands in for what disappears (the middle of 11 items on US PvP Alliance, 2027-01-02, broken scans left out).
function salesOf(x){const lo=x.sold*(S.faction==='neutral'?M.nsize||Math.min(1,M.size):M.size);if(!(lo>0)||S.faction==='neutral')return {day:lo,lo,hi:lo};
  const f=M.fall.get(x.id),q=(M.hist[x.id]||[]).slice(Math.max(0,M.N-7),M.N),avg=q.length?q.reduce((t,p)=>t+(p?.[M.qy]||0),0)/q.length:0,fell=f&&Date.now()/1000-f[0]<7*DAY?f[1]:avg*1.8;
  const hi=Math.min(lo*6,Math.max(lo/3,fell*(x.rate??.5)));return fell>0?{day:Math.sqrt(lo*hi),lo:Math.min(lo,hi),hi:Math.max(lo,hi)}:{day:lo,lo,hi:lo}}
const nice=v=>{const k=v<100?1:v<1000?10:100;return v<10?many(v):(Math.round(v/k)*k).toLocaleString()};
const soldHere=x=>{const s=salesOf(x);return `about ${nice(s.day)} sold a day on this auction house${s.hi>s.lo*1.3?` (estimate, could be ${nice(s.lo)} to ${nice(s.hi)})`:''}`};
const AMT={'':[.1,'Careful, sells in a day'],mid:[.2,'More, over a few days'],big:[.25,'Most, may not all sell']};
// What raiders use up. US raids mostly fall on Tuesday and Wednesday evenings, which are the source's Wednesday and Thursday (UTC days), and
// that is when nearly all of these cost most. One seller moves 35 Flasks of Distilled Wisdom on such a night, which is about a quarter of the low
// estimate of a day's sales, so flasks count on that. The others get half as much again as on a normal day, because nobody has confirmed more.
const RAIDS=[3,4],RAIDX=/^(Elixir of (the Mongoose|Shadow Power|Giants|the Giants|Greater Firepower|Fortitude|Greater Fortitude|Superior Defense|Brute Force|the Sages|Greater Agility|Greater Intellect)|Greater (Arcane|Mageblood) Elixir|Mageblood Potion|Major (Mana|Healing|Rejuvenation) Potion|Greater (Fire|Frost|Nature|Shadow|Arcane|Holy) Protection Potion|(Mighty|Great) Rage Potion|Greater Stoneshield Potion|Limited Invulnerability Potion|Free Action Potion|Major Troll's Blood Potion|Brilliant (Mana|Wizard) Oil|Elemental Sharpening Stone|Dense (Sharpening Stone|Weightstone)|Smoked Desert Dumplings|Grilled Squid|Nightfin Soup|Runn Tum Tuber Surprise|Tender Wolf Steak|Dirge's Kickin' Chimaerok Chops)$/;
const isFlask=x=>x.cls===0&&x.sub===3&&/^Flask of /.test(x.name),raidItem=x=>isFlask(x)||x.cls===0&&RAIDX.test(x.name.replace('’',"'"));
const raidDay=(from=today0())=>Math.min(...RAIDS.map(w=>nextDay(w,from)));
function volume(x,wd,neu,step=1){const guess=!!neu||S.faction==='neutral',est=neu?null:salesOf(x),day=neu?x.sold*M.nsize:est.day,rate=rateOf(x,neu),own=ownOf(x,neu,neu),busy=neu?1:crowd(x,wd);const amt=AMT[gp.amt]?gp.amt:'',safe=(neu||amt==='big'?day:Math.min(day,est.lo))*AMT[amt][0]*rate/busy,my=neu||guess?0:+cando[x.id]||0,night=!guess&&raidItem(x)&&(wd==null||RAIDS.includes(wd))?Math.min(day,est.lo)*(isFlask(x)?.26:.15*rate)*(amt?1.5:1):0;if(my)return {day,lo:est.lo,hi:est.hi,rate,busy,guess,own,safe:my,my,n:my};let n=Math.max(safe,night);
  if(n<step&&day>=step)n=step;
  // You have sold more than that in a day yourself, with few left over: trust it, and try a little more.
  if(own&&own.fail<=own.sold*.25&&own.best*1.25>n)n=own.best*1.25;
  return {day,lo:est?.lo,hi:est?.hi,rate,busy,guess,own,safe:Math.max(safe,night),raid:night>safe,n:neu?Math.min(n,neu.now.qty*.3):n}}
// A plan for quick sales skips what hardly anyone buys, where even one can sit for days.
const slow=(v,step)=>gp.amt!=='big'&&!v.guess&&!v.own&&!v.my&&v.lo*v.rate<(gp.amt?.5:3)*step;
const steady=t=>t&&t.level!=='weak'?t.sell:null,many=v=>v<10?String(+v.toFixed(1)):Math.round(v).toLocaleString();
const soldCell=v=>v.guess?v.own?`You sold ${v.own.best.toLocaleString()} in a day<br><small>${v.own.sold} of ${v.own.sold+v.own.fail} auctions</small>`:'Not known':`About ${v.hi>v.lo*1.3?`${nice(v.lo)} to ${nice(v.hi)}`:nice(v.day)}<br><small>${Math.round(v.rate*100)}% of auctions sell</small>`;
const VOL=ne=>ne?'The price source has no sales figures for neutral, so amounts there are a cautious guess from sales elsewhere.':`Amounts count on ${({mid:'a fifth of the low estimate of a day’s sales',big:'a quarter of a day’s sales'})[gp.amt]||'a tenth of the low estimate of a day’s sales'}, because other sellers share them, and on less when many auctions expire or that weekday is crowded. Flasks and other raid supplies get more on raid nights (Tuesday and Wednesday evening in the US). A number you type under “I can sell” replaces all of that. Once the addon has seen you sell more in a day, they go by that. Slow sellers are limited to one. “Sold a day” is an estimate for your auction house, from TradeSkillMaster’s WoW: Forever sales for the region and how fast listings disappear on yours. Nobody publishes the exact number.`;
// Your own number beats the estimate everywhere.
const canSell=(x,t='I can sell')=>S.faction==='neutral'?'':`<label class="cs">${t} <input type="number" min="1" max="99999" step="1" placeholder="?" value="${+cando[x.id]||''}" data-can="${x.id}" aria-label="How many ${esc(x.name)} you can sell in a day"> a day</label>`;
document.addEventListener('change',e=>{const id=e.target.dataset?.can;if(!id)return;const v=Math.round(+e.target.value);if(v>=1)cando[id]=Math.min(v,99999);else delete cando[id];save('cando',cando);resetPlans();S.tab==='plan'?$('pb').click():render()});
const volWarn=(n,v,what)=>n>Math.max(1,v.n)?(v.guess?`Nothing shows how fast ${what} sells at neutral. About ${Math.max(1,Math.floor(v.n)).toLocaleString()} at a time is a cautious guess.`:v.my?`You said you can sell ${v.my.toLocaleString()} a day, so ${n.toLocaleString()} would take longer.`:`The careful estimate is about ${Math.max(1,Math.floor(v.n)).toLocaleString()} for one seller ${v.raid?'on a raid night':'in a day'}, out of about ${nice(v.lo)} sold by everyone. If you know you can sell more, type it under “I can sell”.`):null;

// ---------- buy, hold, sell ----------
// Replays the plan on the real past prices, trend and hotfixes included.
function replay(id,buy,sell,cut){
  const p=prices(id),out=[],hold=(sell-buy+7)%7;
  for(let i=0;i+hold<M.N;i++)if(wdOf(M.days[i])===buy&&p[i]&&p[i+hold])out.push({ts:M.days[i],b:p[i],s:p[i+hold],r:p[i+hold]*(1-cut)/p[i]-1});
  return out.slice(-6)}
function flip(id){
  const t=timing(id),p=prices(id);if(!t||t.level==='weak')return null;
  const l=levelNow(p,t),cost=l*Math.exp(t.e[t.buy]),x=M.it.get(id),sale=l*Math.exp(t.e[t.sell])*priceOf(x),cut=cutFor(x,false,sale);
  return {t,cost,sale,cut,profit:sale*(1-cut)-cost,rate:sale*(1-cut)/cost-1,even:cost/(1-cut),hold:(t.sell-t.buy+7)%7,past:replay(id,t.buy,t.sell,cut)}}

// ---------- ranking ----------
// Easy to trade, 2% or more after the cut, and paid in at least 60% of recent weeks. Best return first.
function ranking(){
  const out=[];
  for(const x of M.it.values()){if(!liquid(x)||x.sold<20||x.sold*x.mkt<1e6)continue;
    const F=flip(x.id);if(!F||F.rate<.02||F.past.length<4)continue;
    const wins=F.past.filter(q=>q.r>0).length;if(wins/F.past.length>=.6)out.push({x,F,wins})}
  return out.sort((a,b)=>b.F.rate-a.F.rate)}
// Rebuild the list as it would have looked on earlier days, then see what its top 15 really did.
function rankTest(){
  const m=M,N=m.N,days=m.days,fit=m.fit,prior=m.prior,res=[],all=[];
  try{for(const back of[22,18,14,10]){const cut=N-back;if(cut<35)continue;
    m.N=cut;m.days=days.slice(0,cut);m.fit=new Map();m.prior=new Map();
    const real=(id,F)=>{let i=cut;while(wdOf(days[i])!==F.t.buy)i++;const h=m.hist[id],a=h[i]?.[m.mk],b=h[i+F.hold]?.[m.mk];return i+F.hold<N&&a&&b?b*(1-F.cut)/a-1:null};
    const list=ranking().slice(0,15),top=new Set(list.map(o=>o.x.id));
    for(const o of list){const v=real(o.x.id,o.F);if(v!=null)res.push(v)}
    for(const x of m.it.values())if(!top.has(x.id)&&liquid(x)){const F=flip(x.id),v=F&&real(x.id,F);if(v!=null&&F)all.push(v)}
  }}finally{m.N=N;m.days=days;m.fit=fit;m.prior=prior}
  return res.length>=20?{n:res.length,win:res.filter(v=>v>0).length,mid:median(res),base:all.length?all.filter(v=>v>0).length/all.length:null}:null}

const depRow=v=>v>=1?`<dt>Deposits on auctions that don’t sell</dt><dd>${gold(-v)}</dd>`:'';

// ---------- dates ----------
const today0=()=>Math.floor(Date.now()/1000/DAY)*DAY;
const anyNext=(w,from=today0())=>{let t=from;while(wdOf(t)!==w)t+=DAY;return t};
// Next such window the player can reach; skips one whose play time is already over or that they marked as off.
const nextDay=(w,from=today0())=>{const a=anyNext(w,from);if(play.on)for(let i=0;i<4;i++)if(hrsIn(a+i*7*DAY).length)return a+i*7*DAY;return a};
const near=(e,j,sgn)=>{const r=Math.max(...e)-Math.min(...e);return [(j+6)%7,(j+1)%7].filter(k=>(e[j]-e[k])*sgn<r*.2&&(!play.on||canPlay()[k]))};
const LV={strong:'Steady pattern',fair:'Some pattern',weak:'No steady pattern'};
const badge=l=>`<span class="lv ${l}">${LV[l]}</span>`;

// ---------- drawing ----------
function bars(e,lab,buy,sell,cls=''){
  const m=Math.max(.02,...e.map(Math.abs));
  return `<div class="bars ${cls}" style="--n:${e.length}">`+e.map((v,i)=>{const h=Math.abs(v)/m*36;
    return `<div class="b" tabindex="0" data-tip="${esc(lab(i,1))}: ${pct(v,1)} against its average"><span class="c"><i class="${v<0?'lo':'hi'}${i===buy||i===sell?' on':''}" style="height:${Math.max(1,h)}%;${v<0?'top':'bottom'}:50%"></i>${cls?'':`<em style="${v<0?'top':'bottom'}:calc(50% + ${h}% + 3px)">${pct(v,Math.abs(v)<.1?1:0)}</em>`}</span><small>${lab(i)}</small></div>`}).join('')+'</div>'}
// Price chart. One week or less is drawn from hourly prices, anything longer from daily averages.
const RANGES={d1:['1 day',1],d3:['3 days',3],w1:['1 week',7],m1:['1 month',30],m3:['3 months',90],y1:['1 year',365],all:['Since launch',1e5]};
let range=load('range','all');if(!RANGES[range])range='all';
// [ts, minp, mkt, med, qty] for one item, kept until the prices refresh. v is there once it has loaded.
function pointsOf(id,house,period){const m=M,k=[id,house,period].join(),c=m.raw??=new Map();if(!c.has(k)){const o={p:get(`/history/${id}?region=${S.region}&house=${house}&period=${period}`).then(r=>o.v=r.points)};o.p.catch(()=>c.delete(k));c.set(k,o)}return c.get(k)}
const rangeBar=()=>`<div class="rg" role="group" aria-label="How far back the chart goes">${Object.entries(RANGES).map(([k,[t]])=>`<button data-rg="${k}" aria-pressed="${k===range}">${t}</button>`).join('')}</div>`;
document.addEventListener('click',e=>{const k=e.target.dataset?.rg;if(!k||!M)return;range=k;save('range',k);document.querySelectorAll('[data-rg]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.rg===k));drawLine($('ln'),M.it.get(S.item))});
function drawLine(svg,x){
  const m=M,W=svg.clientWidth,H=230,L=62,R=12,Tp=34,B=24,days=RANGES[range][1],hourly=days<=7,wantN=!!(neut[x.id]&&m.nhouse),note=$('lnn'),say=t=>{if(note)note.textContent=t};if(!W)return;
  const blank=t=>{svg.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle">${esc(t)}</text>`;svg.onpointermove=svg.onpointerleave=null;$('evkey').innerHTML='';say('')};
  // Points as [time, price], with null where nothing was listed.
  let v,nv=null;const far=!hourly&&days>90&&m.allDays.length>=88;
  if(hourly||far){const period=hourly?'7d':'all',a=pointsOf(x.id,m.house,period),b=wantN?pointsOf(x.id,m.nhouse,period):null,wait=[a,b].filter(o=>o&&!o.v);
    if(wait.length){blank('Loading prices…');const was=range,same=()=>M===m&&S.tab==='item'&&S.item===x.id&&range===was;Promise.all(wait.map(o=>o.p)).then(()=>{if(same())drawLine($('ln'),x)},()=>{if(same())blank('These prices didn’t load. Press the button again to retry.')});return}
    const pick=o=>o.v.map(q=>[q[0],q[2]||null]);v=pick(a);nv=b&&pick(b)}
  else{const at=p=>m.allDays.map((t,i)=>[t,p[i]??null]),p=prices(x.id,1),nz=wantN?m.neu.get(x.id):null;if(!p)return blank('No past prices for this item yet.');v=at(p);nv=nz?at(nz.p):null}
  const end=Math.max(...[...v,...(nv||[])].map(q=>q[0])),from=end-days*DAY,start=v.find(q=>q[1]!=null)?.[0],clip=z=>z.filter(q=>q[0]>=from&&(start==null||q[0]>=start));v=clip(v);nv=nv&&clip(nv);
  $('lk').hidden=!nv;const ok=v.filter(q=>q[1]!=null);if(!ok.length)return blank(`Nothing listed in this time.`);
  const t0=Math.min(v[0][0],nv?.[0]?.[0]??Infinity),t1=end;
  say(hourly?'':days<1e5&&start!=null&&from<start-DAY?`Prices for this item start on ${fmt(start+DAY/2,{month:'short',day:'numeric',year:'numeric'})}, so this shows everything since then.`:'');
  const vals=[...v,...(nv||[])].map(q=>q[1]).filter(a=>a!=null),most=Math.max(...vals),least=Math.min(...vals),usual=Math.max(...[v,nv||[]].map(z=>{const a=z.map(q=>q[1]).filter(a=>a!=null).sort((p,q)=>p-q);return a.length?a[Math.floor(a.length*.93)]:0}));
  // The scale reaches the highest price. Only a price far above the rest is cut off at the top, and then it is labelled with what it really was.
  // Over a week or less the scale starts near the lowest price, as small moves matter there.
  const want=most<=usual*2.5?most:usual*1.25,low=hourly&&least>want*.3?Math.max(0,least-Math.max(want-least,want*.02)*.15):0,mag=10**Math.floor(Math.log10(Math.max(4,want-low)/4)),step=Math.max(1,[1,2,5,10].map(k=>k*mag).find(s=>(want-low)/s<=5)||10*mag),bot=step*Math.floor(low/step+1e-9),top=Math.max(bot+step,step*Math.ceil(want/step-1e-9));
  if(hourly)say(`Hourly prices.${bot?` The scale starts at ${gold(bot)}, not zero.`:''}`);
  const X=t=>L+(t-t0)/(t1-t0||1)*(W-L-R),Y=a=>Tp+(1-(Math.min(a,top)-bot)/(top-bot))*(H-Tp-B);
  const trace=z=>{let o='',pen=0;for(const [t,a] of z){if(a==null){pen=0;continue}o+=(pen?'L':'M')+X(t).toFixed(1)+' '+Y(a).toFixed(1);pen=1}return o};
  const ev=[...new Map(NEWS.filter(e=>e.step&&!e.all&&hits(e,x)).map(e=>[e.step,e])).values()].map(e=>({e,t:T(e.step)})).filter(o=>o.t>t0&&o.t<=t1).sort((a,b)=>a.t-b.t);
  // Time labels: round hours for a day or three, days after that. About one for every 70 pixels at most.
  const room=Math.max(2,Math.floor((W-L-R)/78)),ticks=[];
  if(days<=3){const gap=[1,2,3,4,6,12,24].find(h=>(t1-t0)/3600/h<=room)||24;for(let t=Math.ceil(t0/3600)*3600;t<=t1;t+=3600){const h=local(t).getUTCHours();if(h%gap===0)ticks.push([t,h===0?`${wday(t)} ${fmt(t,{day:'numeric'})}`:clock(t)])}}
  else if(hourly){for(let t=Math.ceil(t0/3600)*3600;t<=t1;t+=3600)if(local(t).getUTCHours()===0)ticks.push([t,`${wday(t)} ${fmt(t,{day:'numeric'})}`])}
  else{const n=Math.round((t1-t0)/DAY),gap=[1,2,7,14,28,56,91,182].find(g=>n/g<=room)||365;for(let t=t1;t>=t0;t-=gap*DAY)ticks.push([t,fmt(t+DAY/2,n>300?{month:'short',year:'2-digit'}:{month:'short',day:'numeric'})])}
  const cut=[];for(const z of [v,nv||[]])for(const [t,a] of z)if(a>top){const o=cut.find(c=>Math.abs(X(c.t)-X(t))<80);if(!o)cut.push({t,a});else if(a>o.a){o.t=t;o.a=a}}
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=(DM.has(x.id)?faireBands(X,t0,t1,Tp,H-B):'')+Array.from({length:Math.round((top-bot)/step)+1},(_,k)=>bot+k*step).map(k=>`<line class="gr" x1="${L}" x2="${W-R}" y1="${Y(k)}" y2="${Y(k)}"/><text class="ya" x="${L-6}" y="${Y(k)+4}" text-anchor="end">${k?gold(k):'0'}</text>`).join('')
    +ticks.map(([t,s])=>{const a=X(t);return `<text x="${a}" y="${H-5}" text-anchor="${a>W-R-26?'end':a<L+20?'start':'middle'}">${s}</text>`}).join('')
    +ev.map((o,k)=>`<line class="ev" x1="${X(o.t)}" x2="${X(o.t)}" y1="${Tp-6}" y2="${H-B}"/><circle class="evd" cx="${X(o.t)}" cy="${Tp-15}" r="9"/><text class="evn" x="${X(o.t)}" y="${Tp-11}" text-anchor="middle">${k+1}</text>`).join('')
    +(nv?`<path class="ln n" d="${trace(nv)}"/>`:'')+`<path class="ln" d="${trace(v)}"/><line class="cx" y1="${Tp}" y2="${H-B}" visibility="hidden"/><circle class="cd" r="5" visibility="hidden"/>`
    +cut.map(c=>{const e=X(c.t)>W-110;return `<path class="up" d="M${X(c.t)-5} ${Tp}l5 -8l5 8z"/><text class="upt" x="${X(c.t)+(e?-9:9)}" y="${Tp-3}" text-anchor="${e?'end':'start'}">up to ${gold(c.a)}</text>`}).join('');
  $('evkey').innerHTML=ev.map((o,k)=>`<li><b>${k+1}</b> ${day(o.t)}: <a href="${o.e.src}" target="_blank" rel="noopener">${esc(o.e.t)}</a></li>`).join('');
  const cx=svg.querySelector('.cx'),cd=svg.querySelector('.cd'),nAt=new Map(nv||[]);
  svg.onpointermove=q=>{const b=svg.getBoundingClientRect(),t=t0+(q.clientX-b.left-L)/(W-L-R)*(t1-t0),o=ok.reduce((a,c)=>Math.abs(c[0]-t)<Math.abs(a[0]-t)?c:a),at=X(o[0]);
    for(const[a,z]of[['x1',at],['x2',at],['visibility','visible']])cx.setAttribute(a,z);cd.setAttribute('cx',at);cd.setAttribute('cy',Y(o[1]));cd.setAttribute('visibility','visible');
    tip(`${hourly?fmt(o[0],{weekday:'short',month:'short',day:'numeric',hour:'numeric'}):day(o[0])}: ${gold(o[1])}${nv?`, neutral ${nAt.get(o[0])==null?'not listed':gold(nAt.get(o[0]))}`:''}`,q.clientX,b.top+Y(o[1]))};
  svg.onpointerleave=()=>{cx.setAttribute('visibility','hidden');cd.setAttribute('visibility','hidden');tip()}}
function tip(t,x,y){const e=$('tip');e.hidden=!t;if(t){e.textContent=t;e.style.left=Math.min(innerWidth-e.offsetWidth-8,Math.max(8,x-e.offsetWidth/2))+'px';e.style.top=Math.max(8,y-e.offsetHeight-12)+'px'}}

function render(){
  if(!M)return;save('settings',{region:S.region,set:S.set,faction:S.faction,item:S.item,tab:S.tab,zone:S.zone});
  for(const b of document.querySelectorAll('[role=tab]')){const on=b.dataset.t===S.tab;b.setAttribute('aria-selected',on);$('p-'+b.dataset.t).hidden=!on}
  $('wc').textContent=watch.length;({item:viewItem,watch:viewWatch,rank:viewRank,best:viewBest,plan:viewPlan,news:viewNews,learn:viewLearn,faire:viewFaire,own:viewOwn,chars:viewChars})[S.tab]()}
const open=id=>{S.item=+id;S.tab='item';render();scrollTo(0,0)};
const il=(id,name)=>`<button class="il" data-open="${id}">${ico(id)}${esc(name)}</button>`;
// The game's own icons, from the address the price source names for them. One that doesn't load is left out.
const pic=(n,c='')=>/^[\w' -]+$/.test(n||'')?`<img class="ic ${c}" src="https://wow.zamimg.com/images/wow/icons/large/${encodeURIComponent(n.toLowerCase())}.jpg" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:'';
const ico=(id,c='')=>{const x=M?.it.get(id);return x?pic(x.icon,`q${x.q} ${c}`):''};
document.addEventListener('error',e=>{if(e.target.matches?.('img.ic'))e.target.remove()},true);
for(const [k,n] of Object.entries({item:'inv_misc_spyglass_03',watch:'inv_misc_spyglass_02',plan:'inv_misc_note_01',rank:'inv_misc_coin_01',best:'trade_alchemy',learn:'inv_scroll_03',faire:'inv_misc_ticket_tarot_stack_01',own:'inv_misc_bag_08',chars:'inv_misc_grouplooking',news:'inv_misc_book_09'}))document.querySelector(`[data-t=${k}]`).insertAdjacentHTML('afterbegin',pic(n).replace('lazy','eager'));

const hourLine=(h,ts,k)=>{const w=k==='buy'?'Cheapest':'Highest',b=bestTime(ts,h,k);return b?`${w}${b.missed?' you can reach:':''} ${b.txt}`:`${w} around ${hr(h[k])}`};
function viewItem(){
  const id=S.item,x=M.it.get(id),t=timing(id),vs=nowVs(id),p=prices(id),el=$('p-item'),can=M.by.has(id),c=can?cfg(id):null,wk=t&&t.level!=='weak';
  const net=t?(1+t.gap)*(1-M.cut)-1:0,bd=t&&nextDay(t.buy),sd=t&&nextDay(t.sell,bd+DAY);
  const sw=p?shifts(M.days,p).slice().reverse():[];
  el.innerHTML=`<div class="hd"><div class="ti">${ico(id,'big')}<div><h2>${esc(x.name)}</h2><p class="sub"><a href="https://umbralmarket.com/forever/item/${id}" target="_blank" rel="noopener">Item page</a> · <span id="sd" data-id="${id}">${soldHere(x)}</span></p><p class="sub">${x.sold?canSell(x):''}${raidItem(x)?' Leave it empty to use the estimate, which is higher on raid nights.':''}</p></div></div>
   <div class="acts"><button id="w" class="btn" aria-pressed="${watch.includes(id)}">${watch.includes(id)?'On your watchlist':'Add to watchlist'}</button>${can?`<label class="chk"><input type="checkbox" id="cc" ${craftsIt(id)?'checked':''}> I can craft this</label>`:''}${M.nhouse?`<label class="chk"><input type="checkbox" id="nc" ${neut[id]?'checked':''}> Show neutral auction house</label>`:''}</div></div>
  <div class="verdict"><div class="buy"><h3>Buy</h3>${t?wk?`<p class="big">${wn(t.buy)}</p><p>${span(bd)}. ${near(t.e,t.buy,-1).length?near(t.e,t.buy,-1).map(k=>wn(k)).join(' and ')+' nearly as good.':''}</p>`:`<p class="big">Any day</p><p>The weekday makes little reliable difference.</p>`:'<p class="big">Too new</p><p>Fewer than three weeks of prices.</p>'}<p id="bh" class="hrl">Checking the best hour…</p></div>
   <div class="sell"><h3>Sell</h3>${t?wk?`<p class="big">${wn(t.sell)}</p><p>${span(sd)}. ${near(t.e,t.sell,1).length?near(t.e,t.sell,1).map(k=>wn(k)).join(' and ')+' nearly as good.':''}</p>`:`<p class="big">Any day</p><p>Watch the price against its average instead.</p>`:'<p class="big">Too new</p><p>Check back in a few weeks.</p>'}<p id="sh" class="hrl"></p></div>
   <div class="now"><h3>Now</h3><p class="big">${gold(x.mkt)}</p><p>${vs==null?'':Math.abs(vs)<.08?'Close to its two-week price.':vs<0?`${pct(vs)} against its two-week price. A good time to buy, if the fall has stopped.`:`${pct(vs)} against its two-week price. A good time to sell.`}</p><p class="hrl">Cheapest listed ${gold(x.minp)} · ${x.qty.toLocaleString()} listed</p>${(q=>q?`<p class="hrl">Your Auctionator scan: ${gold(q.p)}, ${ago(q.t)}</p>`:'')(scanOf(id))}</div></div>
  ${t?`<p class="why">${badge(t.level)} ${wk?`${wn(t.sell)} beat ${wn(t.buy)} in ${t.hit} of ${t.n} past weeks, by about ${pct(t.gap)}. After the ${M.cut*100}% auction cut, buying and reselling leaves about ${pct(net)}.${net<=.01?' That is too little to flip, but it still helps when you buy for yourself.':''}`:`The best pair we can find is ${wn(t.buy)} to ${wn(t.sell)}, but it held in only ${t.hit} of ${t.n} weeks or similar items don’t show it.`}</p>`:''}
  ${DM.has(id)?'<p class="vd">This follows the monthly Darkmoon Faire more than the weekday. <button class="txt" id="dmg">See Darkmoon decks</button></p>':''}
  <div id="neu"></div><div id="flip"></div><div id="craft"></div>
  <div class="two"><section><h3>By day of the week</h3>${t?bars([1,2,3,4,5,6,0].map(j=>t.e[j]),i=>wn((i+1)%7).slice(0,3),(t.buy+6)%7,(t.sell+6)%7):'<p>Not enough days yet.</p>'}<p class="cap">Against the item’s own average, with the general trend and hotfix drops taken out. Each bar is a 24-hour window that starts at ${clock(today0())} ${esc(zname())}, because the price source averages its days that way.</p></section>
  <section><h3>By hour, ${esc(zname())}</h3><div id="hb"><p>Loading…</p></div></section></div>
  <section><div class="hd"><h3>Price history</h3>${rangeBar()}</div><p id="lk" class="lk" hidden><span><i></i>${esc(S.faction==='horde'?'Horde':'Alliance')}</span><span><i class="n"></i>Neutral (Blackwater)</span></p><svg id="ln" height="230" role="img" aria-label="Price of ${esc(x.name)} over time"></svg><p id="lnn" class="cap"></p><ol id="evkey"></ol>
   <details><summary>Daily prices as a table</summary><div class="scroll"><table><thead><tr><th>Day</th><th>Price</th><th>Listed</th></tr></thead><tbody>${(M.hist[id]||[]).map((q,i)=>q?`<tr><td>${day(M.allDays[i])}</td><td>${gold(q[M.mk])}</td><td>${Math.round(q[M.qy]).toLocaleString()}</td></tr>`:'').reverse().join('')}</tbody></table></div></details></section>
  <section><h3>Big swings and what was behind them</h3>${sw.length?`<ul class="sw">${sw.map(s=>`<li><b class="${s.d<0?'dn':'upp'}">${pct(Math.exp(s.d)-1)}</b><span>${day(s.ts)}</span><span>${causeText(x,s)}</span></li>`).join('')}</ul><p class="cap">A swing is a lasting change of about 20% or more between one three-day stretch and the next. Causes are matched on date and item type, so read them as likely, not proven.</p>`:'<p>No lasting change of 20% or more so far.</p>'}</section>`;
  $('w').onclick=()=>{watch=watch.includes(id)?watch.filter(i=>i!==id):[...watch,id];save('watch',watch);M.hours.delete(id);render()};
  if(can){$('cc').onchange=e=>{c.on=e.target.checked;c.off=!c.on;save('crafts',crafts);viewCraft(id);};viewCraft(id)}
  if($('dmg'))$('dmg').onclick=()=>{S.tab='faire';render();scrollTo(0,0)};
  viewFlip(id);drawLine($('ln'),x);if($('nc')){$('nc').onchange=e=>{if(e.target.checked)neut[id]=1;else delete neut[id];save('neutral',neut);viewNeutral(id)};viewNeutral(id)}
  const m=M;hoursOf(id).then(h=>{if(M!==m||S.item!==id||S.tab!=='item'||!$('hb'))return;
    if(!h){$('hb').innerHTML='<p>Too few hourly prices.</p>';$('bh').textContent='';return}
    const use=h.level!=='weak';if(document.activeElement?.id!=='fn')viewFlip(id);if(document.activeElement?.id!=='rq')viewRoute();$('bh').textContent=use?hourLine(h,wk?bd:null,'buy'):'Hour of day makes little difference';$('sh').textContent=use?hourLine(h,wk?sd:null,'sell'):'';
    $('hb').innerHTML=bars(h.e,(i,f)=>f||i%6===0?hr(i):'',h.buy,h.sell,'hrs')+`<p class="cap">${badge(h.level)} ${use?`Around ${hr(h.sell)} beat ${hr(h.buy)} on ${h.hit} of ${h.n} days, by about ${pct(h.gap,1)}.`:`The gap between the best and worst hour is about ${pct(h.gap,1)} and not dependable.`} Based on ${h.days} days. Hourly prices build up for watchlist items each time you open this tool.</p>`}).catch(()=>{if($('hb'))$('hb').innerHTML='<p>Hourly prices didn’t load. Use Refresh to try again.</p>';if($('bh'))$('bh').textContent=''})}

async function neutralOf(id){
  if(M.neu.has(id))return M.neu.get(id);
  const m=M,[a,h]=await Promise.all([get(`/item/${id}?region=${S.region}`),get(`/history/${id}?region=${S.region}&house=${M.nhouse}&period=all`)]);
  const now=a.prices.find(q=>q.house===m.nhouse&&!q.bkey),by=new Map(h.points.map(q=>[Math.floor(q[0]/DAY)*DAY,q[2]])),p=m.allDays.map(d=>by.get(d)||null);
  const o={now,p};m.neu.set(id,o);return o}
function viewNeutral(id){
  const el=$('neu'),x=M.it.get(id),m=M;if(!neut[id]){el.innerHTML='';drawLine($('ln'),x);return}
  const side=S.faction==='horde'?'Horde':'Alliance',head='<section class="craft"><h3 class="ph">Neutral auction house (Blackwater)</h3>';
  if(!M.neu.has(id))el.innerHTML=head+'<p>Loading…</p></section>';
  neutralOf(id).then(N=>{if(M!==m||S.item!==id||S.tab!=='item'||!neut[id])return;
    const q=N.now,full=N.p.slice(0,M.N),f=weekday(M.days,full,breaks(x)),t=f?pickDays(f,priorOf(x.g),canPlay()):null,wk=t&&t.level!=='weak',days=full.filter(v=>v!=null).length;
    if(!q){el.innerHTML=head+`<p>${esc(x.name)} isn’t listed there right now.${days?` It was listed on ${days} of the last ${M.N} days.`:''}</p></section>`}
    else{const keepN=q.mkt*.85,keepF=x.mkt*(1-M.cut),buyN=keepF-q.mkt,buyF=keepN-x.mkt,d=q.mkt/x.mkt-1;
      const go=buyN>x.mkt*.01?`Buying at neutral and selling on ${side} right now would make about <b>${gold(buyN)}</b> each after the 5% cut.`:buyF>x.mkt*.01?`Buying on ${side} and selling at neutral right now would make about <b>${gold(buyF)}</b> each after the 15% cut.`:'There is no profit in moving it between the two right now.';
      el.innerHTML=head+`<div class="scroll"><table class="stack"><thead><tr><th></th><th>Price now</th><th>Cheapest listed</th><th>Listed</th><th>Cut</th><th>You keep per sale</th><th>Best buy day</th><th>Best sell day</th></tr></thead><tbody>${[[side,x.mkt,x.minp,x.qty,M.cut,keepF,timing(id)],['Neutral',q.mkt,q.minp,q.qty,.15,keepN,t]].map(([n,a,b,c,k,y,z])=>{const w=z&&z.level!=='weak';return `<tr><td data-l="Auction house"><b>${n}</b></td><td data-l="Price now">${gold(a)}</td><td data-l="Cheapest">${gold(b)}</td><td data-l="Listed">${c.toLocaleString()}</td><td data-l="Cut">${k*100}%</td><td data-l="You keep">${gold(y)}</td><td data-l="Buy day">${w?wn(z.buy):'No steady day'}</td><td data-l="Sell day">${w?wn(z.sell):'No steady day'}</td></tr>`}).join('')}</tbody></table></div>
      <p>Neutral is ${Math.abs(d)<.01?'about the same price':`${pct(Math.abs(d)).slice(1)} ${d>0?'dearer':'cheaper'}`}. ${go}${q.qty<20?` Only ${q.qty} listed there, so one seller can set the price.`:''}</p>
      <p class="cap">Both factions trade at the neutral house, which keeps 15% of each sale instead of 5%. These are asking prices, and nothing here shows how fast items sell at neutral, so try a few first.</p><div id="nplan"></div></section>`;M.route={id,N,t};viewRoute()}
    drawLine($('ln'),x)}).catch(()=>{if(M===m&&S.item===id&&$('neu')&&neut[id])$('neu').innerHTML=head+'<p>Neutral prices didn’t load. Untick and tick the box to try again.</p></section>'})}

// Buy in one house, sell in the other. back=true is neutral to faction.
function route(id,N,nt,back){
  const pf=prices(id),pn=N.p.slice(0,M.N),ft=timing(id),[pa,ta,pb,tb]=back?[pn,nt,pf,ft]:[pf,ft,pn,nt];
  const ok=t=>t&&t.level!=='weak',la=levelNow(pa,ta);let lb=levelNow(pb,tb);if(!la||!lb)return null;
  // If the selling price has already slipped below the last few days, plan on the lower one.
  const nowB=back?M.it.get(id).mkt:N.now.mkt;lb=Math.min(lb,nowB/(ok(tb)?Math.exp(tb.e[wdOf(today0())]):1));
  const sa=ok(ta),sb=ok(tb),cost=la*(sa?Math.exp(ta.e[ta.buy]):1),sale=lb*(sb?Math.exp(tb.e[tb.sell]):1)*priceOf(M.it.get(id),!back,N),cut=cutFor(M.it.get(id),!back,sale);
  const bd=sa?nextDay(ta.buy):today0(),sd=sb?nextDay(tb.sell,bd):bd,hold=Math.round((sd-bd)/DAY),past=[];
  for(let i=Math.max(0,M.N-42);i+hold<M.N;i++){if(sa?wdOf(M.days[i])!==ta.buy:sb&&wdOf(M.days[i+hold])!==tb.sell)continue;if(pa[i]&&pb[i+hold])past.push({ts:M.days[i],b:pa[i],s:pb[i+hold],r:pb[i+hold]*(1-cut)/pa[i]-1})}
  return {cost,sale,cut,base:back?M.cut:.15,sa,sb,ta,tb,bd,sd,hold,past,weekly:sa||sb,rate:sale*(1-cut)/cost-1,profit:sale*(1-cut)-cost,even:cost/(1-cut)}}
function viewRoute(){
  const el=$('nplan'),q=M.route,id=S.item;if(!el||!q||q.id!==id)return;
  const x=M.it.get(id),c=routes[id]??={n:10,back:false},side=S.faction==='horde'?'Horde':'Alliance',at=v=>v==='neutral'?'at neutral':'on '+v,[A,B]=c.back?['neutral',side]:[side,'neutral'],R=route(id,q.N,q.t,c.back);
  const keep=()=>save('routes',routes),head=`<div class="hd np"><h3>Buy ${at(A)}, sell ${B==='neutral'?'at neutral':'on '+B}</h3><label class="num">Direction <select id="rd"><option value="">${side} to neutral</option><option value="1">Neutral to ${side}</option></select></label><label class="num">How many <input id="rq" type="number" min="1" max="99999" value="${c.n}"></label></div><div id="rbody"></div>`;
  el.innerHTML=head;$('rd').value=c.back?'1':'';$('rd').onchange=e=>{c.back=!!e.target.value;keep();viewRoute()};
  if(!R){$('rbody').innerHTML='<p>There are too few neutral prices to plan this yet.</p>';return}
  const wins=R.past.filter(p=>p.r>0).length,n0=R.past.length,mid=n0?median(R.past.map(p=>p.r)):0,good=R.rate>=.02&&n0>=3&&wins>n0/2,h=!c.back&&M.hours.get(id),unit=R.weekly?'weeks':'days';
  const bt=R.sa&&h?bestTime(R.bd,h,'buy'):null,stockA=c.back?q.N.now.qty:x.qty,stockB=c.back?x.qty:q.N.now.qty,cutp=Math.round(R.base*100);
  const body=()=>{const n=c.n,warn=[],gross=R.sale*n;
    if(n>stockA*.3)warn.push(`Only ${stockA.toLocaleString()} are listed ${A==='neutral'?'at neutral':'on '+A}, so buying ${n.toLocaleString()} will push your price up.`);
    if(!c.back&&n>Math.max(3,stockB*.5))warn.push(`Neutral has ${stockB.toLocaleString()} listed. Adding ${n.toLocaleString()} could take a long time to sell or force the price down.`);
    const vw=volWarn(n,volume(x,c.back&&R.sb?wdOf(R.sd):null,c.back?null:q.N),x.name);if(vw)warn.push(vw);
    $('rbody').innerHTML=`<p class="vd ${good?'ok':''}">${good?`Worth trying: about ${pct(R.rate)} profit after the ${cutp}% cut.`:R.rate<.02?`Not worth it: after the ${cutp}% cut it leaves about ${pct(R.rate)}.`:n0<3?`It points to ${pct(R.rate)}, but there is too little neutral history to check it.`:`Risky: it points to ${pct(R.rate)}, but it made gold on only ${wins} of the last ${n0} ${unit}.`}</p>
    <ol class="steps"><li><b>Buy ${at(A)} ${R.sa?wn(R.ta.buy):'any day'}</b><span>${R.sa?(bt?`<b class="tm">${bt.txt}</b><br>`:'')+span(R.bd)+'. ':'No steady cheap day. '}Aim for ${gold(R.cost)} each or less.</span><strong>${gold(R.cost*n)}</strong></li>
    <li><b>${R.hold?`Hold about ${R.hold} day${R.hold>1?'s':''}`:'Move them across'}</b><span>${c.back?`Collect them from the neutral auction house, then list on ${side}.`:'Take them to the neutral auction house in Booty Bay, Gadgetzan or Everlook.'} You break even at ${gold(R.even)} each.</span><strong></strong></li>
    <li><b>Sell ${B==='neutral'?'at neutral':'on '+B} ${R.sb?wn(R.tb.sell):R.hold?'':'when you get there'}</b><span>${R.sb?span(R.sd)+'. ':'No steady best day. '}Expect about ${gold(R.sale)} each.</span><strong>${gold(gross)}</strong></li></ol>
    <div class="sum"><div><span>Total profit for ${n.toLocaleString()}, after the auction cut</span><strong class="${R.profit<0?'dn':'upp'}">${gold(R.profit*n)}</strong><dl class="bill"><dt>Sales</dt><dd>${gold(gross)}</dd><dt>Auction house cut (${cutp}%)</dt><dd>${gold(-gross*R.base)}</dd>${depRow(gross*(R.cut-R.base))}<dt>What you paid</dt><dd>${gold(-R.cost*n)}</dd><dt>Profit each</dt><dd>${gold(R.profit)}</dd></dl></div>
    <div><span>If you had done this ${R.weekly?`in the last ${n0} weeks`:`on each of the last ${n0} days`}</span><strong>${n0?`${wins} of ${n0} made gold`:'No history yet'}</strong><small>${n0?`Middle result ${pct(mid)}, worst ${pct(Math.min(...R.past.map(p=>p.r)))}. Assumes everything sold at the asking price.`:''}</small></div></div>
    ${warn.length?`<ul class="warn">${warn.map(w=>`<li>${w}</li>`).join('')}</ul>`:''}`};
  body();
  $('rq').oninput=e=>{const v=Math.round(+e.target.value);if(v>=1&&v<=99999){c.n=v;keep();body()}};$('rq').onchange=e=>{e.target.value=c.n}}

function viewFlip(id){
  const el=$('flip'),x=M.it.get(id),F=flip(id),n=flips[id]||20,h=M.hours.get(id),hu=h&&h.level!=='weak';
  if(!F){const a=(prices(id)||[]).filter(v=>v!=null).slice(-14).sort((a,b)=>a-b),lo=a[Math.floor(a.length*.2)],hi=a[Math.ceil(a.length*.8)-1],ok=a.length>=10&&hi*(1-M.cut)>lo*1.02;
    el.innerHTML=`<section class="craft"><h3 class="ph">Buy, hold and sell plan</h3><p>${esc(x.name)} has no weekday pattern steady enough to name a buy day and a sell day. ${ok?`Go by price instead: over the last two weeks, buying at <b>${gold(lo)}</b> or less and selling at <b>${gold(hi)}</b> or more would leave about ${pct(hi*(1-M.cut)/lo-1)} after the ${M.cut*100}% cut. It is ${gold(x.mkt)} now.`:`Its price hasn’t moved enough in the last two weeks to cover the ${M.cut*100}% auction cut, so holding it isn’t worth it.`}</p></section>`;return}
  const {t,past}=F,bd=nextDay(t.buy),sd=nextDay(t.sell,bd+DAY);
  // If the only hours they can reach are worse than the day's average, plan on that.
  if(play.on&&hu){const a=bestTime(bd,h,'buy'),z=bestTime(sd,h,'sell'),ef=q=>q?h.e[local(q.t).getUTCHours()]:0;F.cost*=Math.exp(Math.max(0,ef(a)));F.sale*=Math.exp(Math.min(0,ef(z)));F.cut=cutFor(x,false,F.sale);F.profit=F.sale*(1-F.cut)-F.cost;F.rate=F.profit/F.cost;F.even=F.cost/(1-F.cut)}
  const hold=Math.round((sd-bd)/DAY),wins=past.filter(q=>q.r>0).length,mid=past.length?median(past.map(q=>q.r)):0,good=F.rate>=.02&&wins>past.length/2;
  const when=(ts,k)=>{const b=bestTime(ts,h,k);return `<b class="tm">${b?b.txt:play.on?'Any time you’re on':ts===today0()?'Any time from now':'Any time in this window'}</b>`};
  // What the play hours cost, and the one way round it: an auction can be listed for up to 24 hours.
  const miss=(ts,k)=>{const b=bestTime(ts,h,k);if(!b?.missed)return '';const d=` ${hr(b.ideal)} is usually the best hour, when you’re not on. This is about ${pct(b.missed,1).slice(1)} ${k==='buy'?'dearer':'lower'}.`;if(k==='buy')return d;
    const peak=hrsAll(ts).find(t=>local(t).getUTCHours()===b.ideal);let pre=null;if(peak)for(let t=peak-3600;t>peak-DAY&&t>=nowH();t-=3600)if(playable(t)){pre=t;break}
    return d+(pre&&pre>bd?` Or list them ${wday(pre,'long')} around ${hr(local(pre).getUTCHours())} for 24 hours, so they’re up at ${hr(b.ideal)}. Others can undercut you while you’re away.`:'')};
  el.innerHTML=`<section class="craft"><div class="hd"><h3>Buy, hold and sell plan</h3><label class="num">How many <input id="fn" type="number" min="1" max="99999" value="${n}"></label></div><div id="fbody"></div></section>`;
  const body=()=>{const n=flips[id]||20,warn=[],gross=F.sale*n,cut=gross*M.cut,paid=F.cost*n;
  if(n>x.qty*.3)warn.push(`Only ${x.qty.toLocaleString()} are listed, so buying ${n.toLocaleString()} will push your price up.`);
  const vw=volWarn(n,volume(x,F.t.sell),x.name);if(vw)warn.push(vw);
  $('fbody').innerHTML=`<p class="vd ${good?'ok':''}">${good?`Worth trying: about ${pct(F.rate)} profit after the cut.`:F.rate<.02?`Not worth holding: after the ${M.cut*100}% cut it leaves about ${pct(F.rate)}.`:`Risky: the pattern points to ${pct(F.rate)}, but it made gold in only ${wins} of the last ${past.length} weeks.`}</p>
  <ol class="steps"><li><b>Buy ${wn(t.buy)}</b><span>${when(bd,'buy')}<br>${span(bd)}. Aim for ${gold(F.cost)} each or less.${miss(bd,'buy')}</span><strong>${gold(F.cost*n)}</strong></li>
  <li><b>Hold about ${hold} day${hold>1?'s':''}</b><span>You break even at ${gold(F.even)} each. Check “Swings and news” for a new hotfix before you sell.</span><strong></strong></li>
  <li><b>Sell ${wn(t.sell)}</b><span>${when(sd,'sell')}<br>${span(sd)}. Expect about ${gold(F.sale)} each.${miss(sd,'sell')}</span><strong>${gold(gross)}</strong></li></ol>
  <div class="sum"><div><span>Total profit for ${n.toLocaleString()}, after the auction cut</span><strong class="${F.profit<0?'dn':'upp'}">${gold(F.profit*n)}</strong>
  <dl class="bill"><dt>Sales</dt><dd>${gold(gross)}</dd><dt>Auction house cut (${M.cut*100}%)</dt><dd>${gold(-cut)}</dd>${depRow(gross*(F.cut-M.cut))}<dt>What you paid</dt><dd>${gold(-paid)}</dd><dt>Profit each</dt><dd>${gold(F.profit)}</dd></dl></div>
  <div><span>If you had done this in the last ${past.length} weeks</span><strong>${wins} of ${past.length} made gold</strong><small>Middle result ${pct(mid)}, worst ${pct(Math.min(...past.map(q=>q.r)))}</small></div></div>
  ${warn.length?`<ul class="warn">${warn.map(w=>`<li>${w}</li>`).join('')}</ul>`:''}
  <details><summary>Week by week</summary><div class="scroll"><table><thead><tr><th>Bought</th><th>Paid</th><th>Sold for</th><th>After cut</th></tr></thead><tbody>${past.slice().reverse().map(q=>`<tr><td>${day(q.ts)}</td><td>${gold(q.b)}</td><td>${gold(q.s)}</td><td>${pct(q.r)}</td></tr>`).join('')}</tbody></table></div></details>
  <p class="cap">Times are ${esc(zname())}. Prices are day averages${hu?`, so hitting the suggested hours could do a little better. The hours rest on only ${h.days} days of prices${play.on?'. If your play hours are worse than the day’s average, the profit allows for it':''}`:''}. Past weeks use real prices, hotfix drops included. You get the listing deposit back when an item sells, so only deposits on auctions that run out are taken off.</p>`};body();
  $('fn').oninput=e=>{const v=Math.round(+e.target.value);if(v>=1&&v<=99999){flips[id]=v;save('flips',flips);body()}};$('fn').onchange=e=>{e.target.value=flips[id]||20}}

function viewCraft(id){
  const el=$('craft'),c=cfg(id);if(!craftsIt(id)){el.innerHTML='';return}
  const m0=M,side=S.faction==='horde'?'Horde':'Alliance',can=!!M.nhouse,want=can&&c.at==='neutral',N=can?M.neu.get(id):null;
  if(want&&!N){el.innerHTML='<section class="craft"><h3 class="ph">Crafting plan</h3><p>Loading neutral prices…</p></section>';
    neutralOf(id).then(()=>{if(M===m0&&S.item===id&&S.tab==='item')viewCraft(id)}).catch(()=>{if(M===m0&&S.item===id&&$('craft')){c.at='';viewCraft(id);$('craft').insertAdjacentHTML('afterbegin','<p class="warn">Neutral prices didn’t load, so this shows your own auction house. Choose Neutral to try again.</p>')}});return}
  const P0=plan(id),PN=toNeutral(P0,N),neu=want&&!!PN,P=neu?PN:P0,{mt,pt}=P,n=c.n,cutp=Math.round(P.base*100),mk=mt&&mt.level!=='weak',pk=pt&&pt.level!=='weak';
  const b=mk?nextDay(mt.buy):today0(),s=pk?nextDay(pt.sell,b+(mk?DAY:0)):null;
  const tb=tabsFor(P,n),tab=tb.reduce((t,o)=>t+o.cost,0)/n,near=stationOf(P.r);
  const profit=P.cost==null?null:P.net-P.cost-tab,np=P.nowc==null?null:P.nowNet-P.nowc-tab;
  const mk8=who(P.r),perWk=P.cool>=20?(mk8.length?mk8.reduce((t,q)=>t+usesOf(q,P.r,P.cool),0):Math.floor(168/P.cool)):0,rounds=Math.ceil(n/P.r.qty/Math.max(1,mk8.length)),late=mk8.filter(q=>readyAt(q,P.r)>Date.now()/1000);
  const warn=[];
  for(const m of P.mats)if(m.own==null&&m.now!=null&&m.q*n>m.stock*.3)warn.push(`${m.name}: you need ${Math.ceil(m.q*n).toLocaleString()} and ${m.stock.toLocaleString()} are listed, so you’ll push the price up.`);
  if(neu&&n>Math.max(3,N.now.qty*.5))warn.push(`Neutral has ${N.now.qty.toLocaleString()} listed. Adding ${n.toLocaleString()} could take a long time to sell or force the price down.`);
  const vo=volume(P.x,steady(pt),neu?N:null,P.r.qty),vw=volWarn(n,vo,P.x.name);if(vw)warn.push(vw);
  const verdict=()=>{const k=P.past.length,u=P.weekly?'weeks':'days',home=P.home-P.cost-tab,good=profit>0&&k>=3&&P.wins>k/2;
    return `<p class="vd ${good?'ok':''}">${profit<=0?'Not worth it: this loses gold after the 15% cut.':k<3?'It points to a profit, but there is too little neutral history to check it.':good?`Worth trying: it would have made gold in ${P.wins} of the last ${k} ${u}.`:`Risky: it would have made gold in only ${P.wins} of the last ${k} ${u}.`} ${Math.abs(profit-home)<Math.max(1,P.cost*.01)?`Selling on ${side} pays about the same.`:profit>home?`Neutral pays ${gold(profit-home)} more each than selling on ${side}.`:`Selling on ${side} pays ${gold(home-profit)} more each.`}</p>`};
  el.innerHTML=`<section class="craft"><div class="hd"><h3>Crafting plan</h3>${can?`<label class="num">Sell at <select id="ca"><option value="">${side}</option><option value="neutral" ${want?'selected':''}>Neutral</option></select></label>`:''}<label class="num">How many <input id="cn" type="number" min="1" max="9999" value="${n}"></label>${P.rs.length>1?`<label class="num">Recipe <select id="cr">${P.rs.map((r,i)=>`<option value="${i}" ${r===P.r?'selected':''}>${esc(r.name)}</option>`).join('')}</select></label>`:''}</div>
  ${P.missing.length?`<p class="warn">No auction price for ${P.missing.map(m=>esc(m.name)).join(', ')}. Type what it costs you below to see the full plan.</p>`:''}
  ${want&&!neu?`<p class="warn">${esc(P.x.name)} isn’t listed at the neutral auction house right now, so this shows selling on ${side}.</p>`:''}
  ${neu&&profit!=null?verdict():''}
  <ol class="steps"><li><b>Buy materials ${neu?`on ${side} `:''}${mk?wn(mt.buy):'any day'}</b><span>${mk?span(b)+'. The full set costs about '+pct(mt.gap)+' more on '+wn(mt.sell)+'.':'The full set has no steady cheap day.'}</span><strong>${gold(P.cost==null?null:P.cost*n)}</strong></li>
  <li><b>Craft ${perWk&&n>1?'as the cooldown allows':'the same day'}</b><span>${P.cool?P.cool>=20?`${P.cool}-hour cooldown, so up to ${perWk} a week${mk8.length?'':' per character'}.${n>1?` ${n} take about ${Math.max(1,Math.ceil((rounds-1)*P.cool/24))} day${Math.ceil((rounds-1)*P.cool/24)>1?'s':''}.`:''}${late.length?` Ready on ${late.map(q=>`${esc(q.name)} ${fmt(readyAt(q,P.r),{weekday:'short',hour:'numeric',minute:'2-digit'})}`).join(', ')}.`:''}`:`${P.cool}-hour cooldown.`:'No cooldown listed for this recipe.'}${mk8.length?` ${esc(names(mk8))} can make this.`:crew().length?' None of your ticked characters know this recipe.':''}${near?` Needs ${esc(a_(near))}${TABLES[near]?'':', which towns have'}.`:''}${P.subs.length?`<br>First make ${listAnd(P.subs.map(s=>`${(Math.ceil(s.q*n/s.r.qty-1e-6)*s.r.qty).toLocaleString()} × ${esc(M.it.get(s.id)?.name||s.r.name)}`))}.`:''}</span><strong></strong></li>
  <li><b>Sell ${neu?'at neutral ':''}${pk?wn(pt.sell):neu?'once crafted':'when the price is up'}</b><span>${neu?'Take them to Booty Bay, Gadgetzan or Everlook. ':''}${pk?(perWk&&n>1?'The first '+wn(pt.sell)+' after you finish.':span(s)+'.')+' Usually '+pct(pt.gap)+' above '+wn(pt.buy)+'.':`${esc(P.x.name)} has no steady best day${neu?' there':''}.`}${vo.guess?'':` About ${many(vo.day)} sell a day.`}${neu?` Expect about ${gold(P.sale)} each. ${N.now.qty.toLocaleString()} are listed there now.`:''}</span><strong>${gold(P.sale*n)}</strong></li></ol>
  <div class="sum"><div><span>Total profit for ${n.toLocaleString()} with this timing, after the auction cut</span><strong class="${profit<0?'dn':'upp'}">${gold(profit==null?null:profit*n)}</strong>${profit==null?'':`<dl class="bill"><dt>Sales</dt><dd>${gold(P.sale*n)}</dd><dt>Auction house cut (${cutp}%)</dt><dd>${gold(-P.sale*P.base*n)}</dd>${depRow(P.sale*n*(P.cut-P.base))}<dt>Materials</dt><dd>${gold(-P.cost*n)}</dd>${tb.length?`<dt>Crafting tables</dt><dd>${gold(-tab*n)}</dd>`:''}<dt>Profit each</dt><dd>${gold(profit)}</dd></dl>`}</div><div><span>Profit if you buy, craft and sell right now</span><strong class="${np<0?'dn':'upp'}">${gold(np==null?null:np*n)}</strong><small>${np==null?'':gold(np)+' each, after the cut'}</small></div></div>
  ${profit!=null&&profit<0?`<p class="warn">This craft loses gold at recent prices, even with good timing. Selling the materials would pay better.</p>`:''}
  ${warn.length?`<ul class="warn">${warn.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:''}
  <div class="scroll"><table class="stack"><thead><tr><th>Material</th><th>Need</th><th>Price now</th><th>Total now</th><th>Best day to buy</th><th>Your cost each, in gold</th></tr></thead><tbody>${P.mats.map(m=>`<tr><td data-l="Material" class="name">${M.it.has(m.id)?il(m.id,m.name):esc(m.name)}${M.by.has(m.id)&&m.id!==id?` <label class="chk sm"><input type="checkbox" data-mk="${m.id}"> craft it too</label>`:''}</td><td data-l="Need">${+(m.q*n).toFixed(1)}${owned(m.id)?`<br><small>you have ${owned(m.id).toLocaleString()}</small>`:''}</td><td data-l="Price now">${gold(m.now)}</td><td data-l="Total now">${gold(m.now==null?null:m.now*m.q*n)}</td><td data-l="Best day">${m.own!=null?'Your price':m.t&&m.t.level!=='weak'?`<span><b>${wn(m.t.buy)}</b>, ${pct(Math.exp(m.t.e[m.t.buy])-1)}</span>`:'Any day'}</td><td data-l="Your cost, gold"><input type="number" min="0" step="any" data-own="${m.id}" aria-label="Your cost for ${esc(m.name)} in gold" placeholder="auction" value="${m.own!=null?m.own/1e4:''}"></td></tr>`).join('')}</tbody></table></div>
  ${P.subs.length?`<h4>Make these materials first</h4><ul class="mk">${P.subs.map(s=>{const k=Math.ceil(s.q*n/s.r.qty-1e-6)*s.r.qty,u=s.r.reagents.reduce((t,[m,q])=>t+(c.own[m]??unitOf(m))*q,0)/s.r.qty,y=M.it.get(s.id),st=stationOf(s.r),w=who(s.r);return `<li><b>${k.toLocaleString()} × ${y?il(s.id,y.name):esc(s.r.name)}</b>${w.length?` on ${esc(names(w).replace(' and ',' or '))}`:''}. ${isFinite(u)?`Materials cost about ${gold(u)} each${y?`, and buying it costs ${gold(y.mkt)}`:''}.`:''}${st?` Needs ${esc(a_(st))}.`:''} <button class="txt" data-un="${s.id}">Buy it instead</button></li>`}).join('')}</ul>`:''}
  ${tb.length?`<h4>Crafting tables</h4><ul class="mk">${tb.map(o=>`<li><b>${esc(tablesText(o.k,o.s)[0].toUpperCase()+tablesText(o.k,o.s).slice(1))}</b>: ${tableHow(o.T)}. ${esc(tableTime(o.sec))}</li>`).join('')}</ul><p class="cap">${tableNote()}</p>`:''}
  <p class="cap">Costs and sales start from the last four days’ prices, adjusted for the chosen day. They assume no new hotfix and no further slide. Enter 0 for materials you gather. Vendor items such as vials may be cheaper from a vendor.${neu?' Neutral prices are asking prices, and nothing here shows how fast items sell there, so try a few first.':''}</p></section>`;
  const re=()=>{M.best=M.bestN=M.learn=undefined;save('crafts',crafts);viewCraft(id)};
  if($('ca'))$('ca').onchange=e=>{c.at=e.target.value;re();$('ca')?.focus()};
  $('cn').onchange=e=>{c.n=Math.max(1,Math.min(9999,Math.round(+e.target.value)||1));re()};
  if($('cr'))$('cr').onchange=e=>{c.r=+e.target.value;c.make=[];re()};
  el.querySelectorAll('[data-mk]').forEach(i=>i.onchange=()=>{const m=+i.dataset.mk;c.buy=(c.buy||[]).filter(v=>v!==m);if(!chains().has(m)||c.own[m]!=null)c.make.push(m);re()});
  el.querySelectorAll('[data-un]').forEach(i=>i.onclick=()=>{const m=+i.dataset.un;c.make=c.make.filter(v=>v!==m);if(chains().has(m))c.buy=[...(c.buy||[]),m];re()});
  el.querySelectorAll('[data-own]').forEach(i=>i.onchange=()=>{if(i.value===''||!(+i.value>=0))delete c.own[i.dataset.own];else c.own[i.dataset.own]=+i.value*1e4;re()})}

function viewWatch(){
  const w=wdOf(today0()),rows=watch.map(id=>{const x=M.it.get(id);if(!x)return `<tr><td class="name" data-l="Item">Item ${id}</td><td data-l="Price now" colspan="6">Not listed on this auction house now</td><td data-l=""><button class="txt" data-rm="${id}">Remove</button></td></tr>`;
    const here=hrsIn(today0()).length>0,fl=flip(id),t=timing(id),vs=nowVs(id),k=t&&t.level!=='weak',cr=M.by.has(id)&&craftsIt(id)?plan(id):null;
    const sig=here&&k&&(t.buy===w||near(t.e,t.buy,-1).includes(w))&&vs<.05?['b','Buy now']:here&&k&&(t.sell===w||near(t.e,t.sell,1).includes(w))&&vs>-.05?['s','Sell now']:vs<-.12?['b','Cheap now']:vs>.12?['s','High now']:['','Wait'];
    const pf=cr&&cr.cost!=null?cr.net-cr.cost:null;
    return `<tr><td class="name" data-l="Item">${il(id,x.name)}</td><td data-l="Price now">${gold(x.mkt)}</td><td data-l="Against 2 weeks">${vs==null?'–':pct(vs)}</td><td data-l="Buy">${k?wn(t.buy):'Any day'}</td><td data-l="Sell">${k?`${wn(t.sell)}, ${pct(t.gap)}`:'Any day'}</td><td data-l="Today"><span class="sig ${sig[0]}">${sig[1]}</span></td><td data-l="Hold and resell">${fl?pct(fl.rate):'–'}</td><td data-l="Craft profit">${cr?cr.mt&&cr.mt.level!=='weak'?`${gold(pf)} each, materials ${wn(cr.mt.buy)}`:gold(pf)+' each':'–'}</td><td data-l=""><button class="txt" data-rm="${id}" aria-label="Remove ${esc(x.name)}">Remove</button></td></tr>`});
  $('p-watch').innerHTML=`<h2>Your watchlist</h2>${watch.length?`<div class="scroll"><table class="stack"><thead><tr><th>Item</th><th>Price now</th><th>Against 2 weeks</th><th>Buy</th><th>Sell</th><th>Today</th><th>Hold and resell</th><th>Craft profit</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div><p class="cap">Days are in ${esc(zname())} and each runs from ${clock(today0())} to ${clock(today0())} the next day. “Buy now” and “Sell now” use the window you are in. ${D?'':'Saved in this browser.'} “Hold and resell” is the profit after the auction cut if you buy and sell on those days. Craft profit shows for items you marked “I can craft this”.</p>`:'<p>Nothing here yet. Search for an item and choose “Add to watchlist”.</p>'}`;
  if(watch.length){const A=mine(),f=c=>c==null?'':+(c/1e4).toFixed(4);
    $('p-watch').insertAdjacentHTML('beforeend',`<section class="craft"><h3 class="ph">Price alerts</h3><p>Type a target price in gold, such as 15.5 for 15g 50s. Leave a box empty for no alert.</p>
    <div class="scroll"><table class="stack"><thead><tr><th>Item</th><th>Price now</th><th>Tell me at or below</th><th>Tell me at or above</th><th>Suggested</th></tr></thead><tbody>${watch.filter(i=>M.it.has(i)).map(i=>{const x=M.it.get(i),F=flip(i),a=A[i]||{};return `<tr><td class="name" data-l="Item">${il(i,x.name)}</td><td data-l="Price now">${gold(x.mkt)}</td>${['lo','hi'].map(k=>`<td data-l="${k==='lo'?'At or below':'At or above'}"><input type="number" min="0" step="any" data-al="${i}" data-k="${k}" aria-label="${esc(x.name)}: tell me at or ${k==='lo'?'below':'above'}, in gold" value="${f(a[k])}"></td>`).join('')}<td data-l="Suggested">${F?`<span>${gold(F.cost)} to buy, ${gold(F.sale)} to sell <button class="txt" data-su="${i}">Use these</button></span>`:'–'}</td></tr>`}).join('')}</tbody></table></div>
    <p class="cap">${D?'Alerts work while the app is open, even minimised.':'Alerts work while this page is open in a browser tab, even in the background.'} It looks for new prices every 10 minutes, and prices change about once an hour. You get a sound, a message at the top and a count in the ${D?'window':'tab'} name.</p>
    ${self.Notification&&Notification.permission==='default'?'<button class="btn" id="np">Also show desktop notifications</button>':''}</section>`);
    const set=(i,k,v)=>{const a=A[i]??={};if(v==null)delete a[k];else a[k]=v;if(!Object.keys(a).length)delete A[i];save('alerts',alerts);checkAlerts(1)};
    $('p-watch').querySelectorAll('[data-al]').forEach(n=>n.onchange=()=>set(n.dataset.al,n.dataset.k,+n.value>0?Math.round(+n.value*1e4):null));
    $('p-watch').querySelectorAll('[data-su]').forEach(n=>n.onclick=()=>{const F=flip(+n.dataset.su);set(n.dataset.su,'lo',tidy(F.cost));set(n.dataset.su,'hi',tidy(F.sale));viewWatch()});
    if($('np'))$('np').onclick=async()=>{let ok;try{ok=await Notification.requestPermission()}catch{}$('np').outerHTML=`<p>${ok==='granted'?'Desktop notifications are on.':'Your browser didn’t allow them. The sound and the message on the page still work.'}</p>`}}
  $('p-watch').insertAdjacentHTML('beforeend',`<section>${D?'<h3>Bring your setup from the browser version</h3><p>In the browser version, press “Save my setup” on this page. Then load that file here.</p>':'<h3>Move your setup to a new copy</h3><p>Your watchlist, alerts and choices stay in this browser. Most browsers keep them when you open an updated copy. If yours doesn’t, save them here first and load them in the new one.</p>'}<button class="btn" id="bk">Save my setup</button> <label class="btn fl">Load my setup<input type="file" id="bl" accept=".json"></label> <span id="bm" role="status"></span></section>`);
  $('bk').onclick=()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('ahw.')&&!k.startsWith('ahw.h.'))o[k]=localStorage.getItem(k)}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));a.download='auction-timing-setup.json';a.click();$('bm').textContent='Saved to your downloads.'};
  $('bl').onchange=async e=>{try{const o=JSON.parse(await e.target.files[0].text()),ks=Object.keys(o).filter(k=>k.startsWith('ahw.')&&typeof o[k]==='string');if(!ks.length)throw 0;if(!o['ahw.home'])localStorage.removeItem('ahw.home');ks.forEach(k=>{JSON.parse(o[k]);localStorage.setItem(k,o[k])});location.reload()}catch{$('bm').textContent='That file isn’t a saved setup.'}};
  $('p-watch').querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{watch=watch.filter(i=>i!==+b.dataset.rm);save('watch',watch);render()});
  watch.filter(i=>M.it.has(i)).slice(0,30).forEach(i=>hoursOf(i).catch(()=>{}))}

// Swap a day window for the best hour inside it, where the hours are dependable.
function fillHours(ids){const m=M;for(const id of ids)hoursOf(id).then(h=>{if(M!==m||!h||h.level==='weak')return;
  for(const c of document.querySelectorAll(`[data-h="${id}"]`)){const ts=+c.dataset.ts,b=bestTime(ts,h,c.dataset.k);if(b)c.innerHTML=`<b>${b.txt}</b><br><small>${span(ts)}</small>`}}).catch(()=>{})}
function viewRank(){
  const el=$('p-rank'),all=M.rank??=ranking(),groups=[...new Set(all.map(o=>o.x.g))].sort((a,b)=>gname(a).localeCompare(gname(b)));
  if(rk.g&&!groups.includes(rk.g))rk.g='';
  el.innerHTML=`<h2>Best to buy and hold this week</h2>
  <p>Items to buy on their cheap day and resell on their dear day, best return first. Each one is easy to trade, leaves 2% or more after the ${M.cut*100}% cut, and paid off in at least 60% of recent weeks.</p>
  <p id="rt" class="vd">Checking how this list did in past weeks…</p>
  <form id="rf" onsubmit="return false"><label>Gold to spend per item <input id="rg" type="number" min="0" placeholder="no limit" value="${esc(rk.gold)}"></label><label>Type <select id="rty"><option value="">All types</option>${groups.map(g=>`<option value="${g}">${esc(gname(g)[0].toUpperCase()+gname(g).slice(1))}</option>`).join('')}</select></label><label>Order by <select id="rs"><option value="rate">Return, %</option><option value="total">Total profit</option><option value="soon">Soonest to buy</option></select></label><label class="chk"><input type="checkbox" id="rn" ${rk.now?'checked':''}> Only what to buy now</label></form><div id="rb"></div>`;
  $('rty').value=rk.g;$('rs').value=rk.sort;
  const list=()=>{save('rank',rk);
    const bud=rk.gold===''?Infinity:+rk.gold*1e4;
    let a=all.filter(o=>(!rk.g||o.x.g===rk.g)&&(!rk.now||nextDay(o.F.t.buy)===today0())).map(o=>{const v=volume(o.x,o.F.t.sell),n=Math.floor(Math.min(o.x.qty*.3,v.n,bud/o.F.cost));return {...o,n,v,tot:n*o.F.profit,bd:nextDay(o.F.t.buy)}}).filter(o=>o.n>=1);
    a.sort(rk.sort==='total'?(p,q)=>q.tot-p.tot:rk.sort==='soon'?(p,q)=>p.bd-q.bd||q.F.rate-p.F.rate:(p,q)=>q.F.rate-p.F.rate);a=a.slice(0,20);
    $('rb').innerHTML=a.length?`<div class="scroll"><table class="stack"><thead><tr><th>Item</th><th>Buy</th><th>Sell</th><th>Pay up to</th><th>Return after cut</th><th>Past weeks</th><th>Sold a day</th><th>Buy about</th><th>Total profit</th></tr></thead><tbody>${a.map(o=>{const sd=nextDay(o.F.t.sell,o.bd+DAY);return `<tr><td class="name" data-l="Item">${il(o.x.id,o.x.name)}</td><td data-l="Buy"><span data-h="${o.x.id}" data-k="buy" data-ts="${o.bd}">${span(o.bd)}</span></td><td data-l="Sell"><span data-h="${o.x.id}" data-k="sell" data-ts="${sd}">${span(sd)}</span></td><td data-l="Pay up to">${gold(o.F.cost)}</td><td data-l="Return"><b>${pct(o.F.rate)}</b></td><td data-l="Past weeks"><span>${o.wins} of ${o.F.past.length}, worst ${pct(Math.min(...o.F.past.map(q=>q.r)))}</span></td><td data-l="Sold a day"><span>${soldCell(o.v)}</span></td><td data-l="Buy about">${o.n.toLocaleString()}</td><td data-l="Total profit"><b>${gold(o.tot)}</b></td></tr>`}).join('')}</tbody></table></div>
    <p class="cap">${all.length} items qualify${a.length<all.length?`, ${a.length} shown`:''}. “Buy about” stays under 30% of what is listed${rk.gold===''?'':', within your gold'}. ${VOL(S.faction==='neutral')} Times are ${esc(zname())}. Select an item to see its full plan.</p>`:`<p>${all.length?'Nothing matches these choices. Raise the gold, pick another type, or untick “Only what to buy now”.':'No item passes all three tests on this auction house right now, so holding gold is the better choice.'}</p>`;
    fillHours(a.slice(0,10).map(o=>o.x.id))};
  $('rg').oninput=e=>{rk.gold=+e.target.value>0?e.target.value:'';list()};$('rty').onchange=e=>{rk.g=e.target.value;list()};$('rs').onchange=e=>{rk.sort=e.target.value;list()};$('rn').onchange=e=>{rk.now=e.target.checked;list()};
  list();
  const m=M;setTimeout(()=>{if(M!==m)return;const q=m.rtest===undefined?m.rtest=rankTest():m.rtest;if(!$('rt'))return;
    $('rt').textContent=q?`Tested on the past three weeks: ${Math.round(100*q.win/q.n)}% of the top picks made gold after the cut, with a middle result of ${pct(q.mid)}.${q.base!=null?` Other items with a pattern managed ${Math.round(100*q.base)}%.`:''}`:'There isn’t enough history on this auction house to test the list yet.'},60)}

const buyAt=P=>P.mt&&P.mt.level!=='weak'?nextDay(P.mt.buy):null,sellAt=(P,b)=>{const from=(b??today0())+(b!=null?DAY:0);return P.pt&&P.pt.level!=='weak'?nextDay(P.pt.sell,from):P.base<.1&&S.faction!=='neutral'&&raidItem(P.x)?raidDay(from):null};
function viewBest(){
  const side=S.faction==='horde'?'Horde':'Alliance',el=$('p-best'),profs=[...new Set(RC.recipes.filter(q=>q.product).map(q=>q.profession))].filter(p=>!['fishing','herbalism','skinning'].includes(p)).sort();
  el.innerHTML=`<h2>Best crafts this week</h2><p>What to make, when to buy the materials and when to sell, after the auction cut.</p>
  ${M.nhouse?`<fieldset class="pf"><legend>Where you sell them</legend><label class="chk"><input type="radio" name="bw" value="" ${ck.at?'':'checked'}> On ${side}, 5% cut</label><label class="chk"><input type="radio" name="bw" value="neutral" ${ck.at?'checked':''}> At the neutral auction house, 15% cut</label></fieldset>`:''}
  ${scoped()?crewPick():`<fieldset class="pf"><legend>Your professions</legend>${profs.map(p=>`<label class="chk"><input type="checkbox" data-p="${p}" ${ck.p.includes(p)?'checked':''}> ${esc(RC.professions[p])}</label>`).join('')}</fieldset>`}<div id="bb"><p>Working out the crafts…</p></div>`;
  el.querySelectorAll('[data-p]').forEach(i=>i.onchange=()=>{ck.p=[...el.querySelectorAll('[data-p]:checked')].map(j=>j.dataset.p);save('bestcraft',ck);$('bb').innerHTML='<p>Working out the crafts…</p>';setTimeout(list,20)});
  el.querySelectorAll('[name=bw]').forEach(i=>i.onchange=()=>{ck.at=i.value;save('bestcraft',ck);$('bb').innerHTML='<p>Working out the crafts…</p>';setTimeout(list,20)});
  const m=M,win=ts=>ts==null?'Any day':span(ts);
  const rec=P=>`${P.wins} of ${P.past.length} ${P.weekly?'weeks':'days'}`,acts=P=>scoped()?`<small>${esc(names(P.crew||[]))}</small>`:`<button class="txt" data-hide="${P.x.id}" aria-label="Hide ${esc(P.x.name)}">I can’t make this</button>`;
  const list=()=>{if(M!==m||!$('bb'))return;
    const neu=!!(ck.at&&M.nhouse);if(neu&&!M.nall){$('bb').innerHTML='<p>Loading neutral prices…</p>';neutralAll().then(list).catch(()=>{if(M===m&&$('bb')&&ck.at)$('bb').innerHTML='<p>Neutral prices didn’t load. Use Refresh to try again.</p>'});return}
    const all=ranked(neu),show=all.filter(P=>!hiddenCraft(P)),uses=P=>(P.cool>=20?168/P.cool:35)*Math.max(1,P.crew?.length||0),wkp=P=>P.profit*P.r.qty*uses(P),cd=show.filter(P=>P.cool).sort((a,b)=>wkp(b)-wkp(a));
    const key={total:P=>P.profit*P.n,each:P=>P.profit,rate:P=>P.rate}[ck.sort],a=show.filter(P=>!P.cool&&P.profit>0&&P.n>=1).sort((p,q)=>key(q)-key(p));
    const top=a.slice(0,25),hid=all.length-show.length;
    $('bb').innerHTML=!myProfs().length?(crew().length||!CH.length?'<p>Tick at least one profession.</p>':'<p>Tick at least one character.</p>'):`${cd.length?`<h3 class="ph2">What each cooldown is worth</h3><div class="scroll"><table class="stack"><thead><tr><th>Recipe</th><th>Cooldown</th><th>Profit per use</th><th>Profit per week</th>${neu?`<th>Per use on ${side}</th><th>Past record</th>`:''}<th>Buy materials</th><th>Sell</th><th></th></tr></thead><tbody>${cd.map(P=>{const b=buyAt(P);const nx=neu?`<td data-l="Selling on ${side}">${gold((P.home-P.cost-P.tab)*P.r.qty)}</td><td data-l="Past record">${rec(P)}</td>`:'';return `<tr><td class="name" data-l="Recipe"><button class="il" data-craft="${P.x.id}" data-r="${P.rs.indexOf(P.r)}">${ico(P.x.id)}${esc(P.r.name)}</button></td><td data-l="Cooldown">${P.cool} hour${P.cool>1?'s':''}</td><td data-l="Per use"><b>${gold(P.profit*P.r.qty)}</b></td><td data-l="Per week"><b>${gold(wkp(P))}</b></td>${nx}<td data-l="Buy materials">${win(b)}</td><td data-l="Sell">${win(sellAt(P,b))}</td><td data-l="">${acts(P)}</td></tr>`}).join('')}</tbody></table></div><p class="cap">Per week ${scoped()?'adds up every ticked character who knows the recipe, each using':'assumes one character uses'} the cooldown the moment it is ready, or five times a day for one-hour cooldowns. ${myProfs().includes('alchemy')?'Guides disagree on whether transmutes share one timer. If yours do, make only the top one.':''}</p>`:''}
    <div class="hd bh"><h3 class="ph2">Crafts without a cooldown</h3><label class="num">Order by <select id="bs"><option value="total">Total profit</option><option value="each">Profit each</option><option value="rate">Return on materials</option></select></label></div>
    ${top.length?`<div class="scroll"><table class="stack"><thead><tr><th>Craft</th><th>Buy materials</th><th>Sell</th><th>Materials each</th><th>Profit each</th>${neu?`<th>Each on ${side}</th><th>Past record</th>`:'<th>Return</th>'}<th>Sold a day</th><th>Make about</th><th>Total profit</th><th></th></tr></thead><tbody>${top.map(P=>{const b=buyAt(P);return `<tr><td class="name" data-l="Craft"><button class="il" data-craft="${P.x.id}" data-r="${P.rs.indexOf(P.r)}">${ico(P.x.id)}${esc(P.x.name)}</button>${[myProfs().length>1?esc(RC.professions[P.prof]):'',P.subs.length?`Make ${esc(listAnd(P.subs.map(s=>M.it.get(s.id)?.name||s.r.name)))} first`:'',TABLES[stationOf(P.r)]?esc('Needs '+a_(stationOf(P.r))):''].filter(Boolean).map(t=>`<br><small>${t}</small>`).join('')}</td><td data-l="Buy materials">${win(b)}</td><td data-l="Sell">${win(sellAt(P,b))}</td><td data-l="Materials">${gold(P.cost)}</td><td data-l="Profit each"><b>${gold(P.profit)}</b></td>${neu?`<td data-l="Each on ${side}">${gold(P.home-P.cost-P.tab)}</td><td data-l="Past record">${rec(P)}</td>`:`<td data-l="Return">${pct(P.rate)}</td>`}<td data-l="Sold a day"><span>${soldCell(P.vol)}</span></td><td data-l="Make about">${P.n.toLocaleString()}${neu?` <small>of ${P.N.now.qty.toLocaleString()} listed</small>`:''}</td><td data-l="Total profit"><b>${gold(P.profit*P.n)}</b></td><td data-l="">${acts(P)}</td></tr>`}).join('')}</tbody></table></div>`:'<p>No craft in these professions makes a profit right now.</p>'}
    ${neu?`<p class="cap">“Past record” is how often this craft would have made gold at neutral over the past six weeks, if it sold at the asking price. Crafts that lost more often than they won, or have fewer than ${NMIN} listed there, are left out. Try a few first.</p>`:''}<p class="cap">${a.length} crafts make a profit${a.length>top.length?`, ${top.length} shown`:''}. “Make about” is for one selling day, and uses no more than 30% of the materials listed. ${VOL(neu||S.faction==='neutral')} Enchants cast straight onto gear are left out, as they aren’t sold on the auction house. Times are ${esc(zname())}. Materials you priced yourself in a crafting plan use your price. Materials your characters can make for less than they cost are made, not bought. Profit is after the cost of any crafting tables. ${hid?`<button class="txt" id="bu">Show ${hid} hidden recipe${hid>1?'s':''}</button>`:''}</p>`;
    $('bs').value=ck.sort;$('bs').onchange=e=>{ck.sort=e.target.value;save('bestcraft',ck);list()};
    if($('bu'))$('bu').onclick=()=>{const ids=new Set(all.map(P=>P.x.id));ck.hide=ck.hide.filter(i=>!ids.has(i));save('bestcraft',ck);list()};
    $('bb').querySelectorAll('[data-hide]').forEach(b=>b.onclick=()=>{ck.hide.push(+b.dataset.hide);save('bestcraft',ck);list()});
    $('bb').querySelectorAll('[data-craft]').forEach(b=>b.onclick=()=>{const id=+b.dataset.craft,c=cfg(id);c.on=true;c.off=false;if(c.r!==+b.dataset.r){c.r=+b.dataset.r;c.make=[]}c.at=neu?'neutral':'';save('crafts',crafts);open(id)})};
  setTimeout(list,30)}

// ---------- plan generator ----------
// Each candidate: x, cost and back (per unit, back is after the cut), cap (units the market can take), conf (0..1), step, bd, sd.
function holdCands(){return (M.rank??=ranking()).map(o=>({...o,vol:volume(o.x,o.F.t.sell)})).map(({x,F,wins,vol})=>({x,F,vol,cost:F.cost,sale:F.sale,cut:F.cut,base:M.cut,cap:Math.min(x.qty*.3,vol.n),conf:wins/F.past.length,wins,of:F.past.length,bd:nextDay(F.t.buy),sd:nextDay(F.t.sell,nextDay(F.t.buy)+DAY),hs:1}))}
const ranked=(neu,noTab)=>{chains();const k=neu?'bestN':'best',B=M[k]??={};return myProfs().flatMap(p=>B[p+(noTab?'*':'')]??=craftRank(p,neu?M.nall:null,knows,noTab))};
function craftCands(neu,now){
  const trans=P=>/^Transmute: /.test(P.r.name),free=(c,P)=>now?usesToday(c,P):freeOf(c,P.r,P.cool);
  let a=ranked(neu,!!gp.notab);if(gp.nocd)a=a.filter(P=>!P.cool&&!P.subs.some(s=>COOL[s.r.name]));if(now)a=a.map(P=>todayP(P,neu)).filter(Boolean);a=a.filter(P=>!slow(P.vol,P.r.qty)&&(!neu||(P.wins/P.past.length>=.6&&P.net>=P.home))&&!hiddenCraft(P)&&P.profit>0&&P.rate>=.05&&P.cost>0);
  // Transmutes may share one timer, so a plan uses only the best one.
  // Near-equal value goes to the longer cooldown: fewer logins, and a missed day costs less.
  const wk=P=>P.profit*P.r.qty*(P.cool>=40?1.25/P.cool:P.cool>=20?1/P.cool:1/24),tops=a.filter(P=>trans(P)&&P.cool).sort((p,q)=>wk(q)-wk(p));
  if(scoped()){const pick=new Map();for(const c of crew()){const t=tops.find(P=>c.R.has(P.r.spell)&&free(c,P)>0&&(!now||(pick.get(P)?.length||0)*P.r.qty<P.capT));if(t)pick.set(t,[...(pick.get(t)||[]),c])}
    a=a.filter(P=>!(trans(P)&&P.cool)||pick.has(P)).map(P=>({...P,crew:pick.get(P)||who(P.r)}))}
  else a=a.filter(P=>!(trans(P)&&P.cool)||P===tops[0]);
  return a.map(P=>{const b=buyAt(P),s=sellAt(P,b),uses=P.cool?(P.crew?.length?P.crew.reduce((t,c)=>t+free(c,P),0):P.cool>=20?Math.max(0,(now?1:Math.floor(168/P.cool))-freeAny(P.r)):now?Math.max(1,Math.floor(hoursToday()/P.cool)):7)*P.r.qty:Infinity;
    const vol=P.vol;if(now)return {x:P.x,P,vol,cost:P.cost,sale:P.sale,cut:P.cut,base:P.base,cap:Math.min(uses,P.capT),conf:1,step:P.r.qty,bd:today0(),any:false,sd:today0(),sany:false,now:1};
    return {x:P.x,P,vol,cost:P.cost,sale:P.sale,cut:P.cut,base:P.base,cap:Math.min(uses,vol.n),conf:neu?P.wins/P.past.length:P.pt&&P.pt.level!=='weak'?1:.8,step:P.r.qty,bd:b??today0(),any:b==null,sd:s??(b??today0()),sany:s==null}})}
async function neutralAll(){
  const m=M;if(m.nall)return m.nall;
  const [I,D]=await Promise.all([get(`/items?region=${S.region}&set=${S.set}&faction=neutral`),get(`/history?region=${S.region}&house=${m.nhouse}`)]);
  const f=Object.fromEntries(I.fields.map((n,i)=>[n,i])),k=D.fields.indexOf('mkt'),at=m.allDays.map(d=>D.days.indexOf(d)),out=new Map();
  for(const q of I.rows){const id=q[f.id];if(q[f.bkey]||out.has(id)||!D.items[id])continue;out.set(id,{now:{mkt:q[f.mkt],minp:q[f.minp],qty:q[f.qty]},p:at.map(i=>i<0?null:D.items[id][i]?.[k]??null)})}
  return m.nall=out}
function neutralCands(all){
  if(M.ncand)return M.ncand;const out=[];
  for(const x of M.it.values()){const N=all.get(x.id);if(!N||!liquid(x)||x.sold<20||N.now.qty<10||N.now.mkt*.85<x.mkt*.95)continue;
    const full=N.p.slice(0,M.N);if(full.slice(-14).filter(v=>v!=null).length<12)continue;
    const fit=weekday(M.days,full,breaks(x)),R=route(x.id,N,fit?pickDays(fit,priorOf(x.g),canPlay()):null,false);if(!R||R.rate<.05||R.past.length<4||(x.avg&&R.sale>x.avg*1.6))continue;
    const wins=R.past.filter(p=>p.r>0).length;if(wins/R.past.length<.6)continue;
    const vol=volume(x,null,N);out.push({x,R,vol,cost:R.cost,sale:R.sale,cut:R.cut,base:R.base,cap:Math.min(x.qty*.3,vol.n),conf:wins/R.past.length,wins,of:R.past.length,wk:R.weekly,bd:R.bd,any:!R.sa,sd:R.sd,sany:!R.sb,hs:0})}
  return M.ncand=out}
// Spread the gold over k items, or fewer if not enough qualify: no item takes more than its share, more than the market can take, or materials another craft already used.
function allocate(cands,gold,k){
  const used=Object.fromEntries(claims().buy),budget=cands[0]?.now?craftBudget(hoursToday()):Infinity,share=gold/k,rate=c=>c.sale*(1-c.cut)/c.cost-1,tc=(c,n)=>c.P?tabCost(c.P,n):0,pot=c=>{const g=Math.min(c.cap*c.cost,share);return g*rate(c)*c.conf-tc(c,Math.max(c.step||1,g/c.cost))};
  const lim=c=>{let n=c.cap;if(c.P)for(const m of c.P.mats)if(m.own==null)n=Math.min(n,(m.stock*.3-(used[m.id]||0))/m.q);return n};
  const take=(c,n)=>{const st=c.step||1;n=Math.floor(n/st+1e-9)*st;if(n<=0)return 0;c.n=(c.n||0)+n;if(c.P)for(const m of c.P.mats)used[m.id]=(used[m.id]||0)+m.q*n;return n*c.cost};
  const a=cands.map(c=>({...c,n:0})).map(c=>[pot(c),c]).filter(o=>o[0]>0).sort((p,q)=>q[0]-p[0]).map(o=>o[1]),out=[];let left=gold;
  for(const c of a){if(out.length>=k)break;const want=Math.min(lim(c),Math.min(share,left-(c.P?tc(c,c.step):0))/c.cost),st=c.step||1;if(Math.floor(want/st+1e-9)*st*c.cost<Math.min(gold*.01,share*.25,5e4))continue; // too small to bother with
    const s=take(c,want);if(s){left-=s+tc(c,c.n);out.push(c)}}
  for(const c of out){if(left<gold*.01)break;const room=Math.max(0,Math.min(gold*.5-c.n*c.cost,left));const was=tc(c,c.n);left-=take(c,Math.min(lim(c)-(c.P?0:c.n),c.cap-c.n,room/c.cost));left-=tc(c,c.n)-was}
  // A long cooldown has to run its course before the last one can be sold.
  const late=()=>{for(const c of out)if(c.P?.cool>=20&&!c.now){const l=c.P.crew||[],done=doneAt(c.bd,Math.ceil(c.n/c.step/Math.max(1,l.length)),c.P.cool,l,c.P.r);c.done=done;c.sd=c.sany?done:nextDay(c.P.pt.sell,done)}};late();
  let f=null;if(out[0]?.P){f=finish({out});
    // Whole crafts and tables can come to a little more than the gold: make fewer of the least profitable.
    for(let i=0;i<150&&(f.cost>gold||planSecs(f)>budget);i++){const w=c=>c.n*(f.cost>gold?1:c.P.secs),c=out.filter(c=>c.n>c.step).sort((a,b)=>a.profit/w(a)-b.profit/w(b))[0];if(!c)break;c.n-=c.step*Math.max(1,Math.floor(c.n/c.step*.04));f=finish({out})}
    late()}
  const cost=f?f.cost:out.reduce((t,c)=>t+c.n*c.cost,0),gross=out.reduce((t,c)=>t+c.n*c.sale,0),cut=out.reduce((t,c)=>t+c.n*c.sale*c.base,0),dep=out.reduce((t,c)=>t+c.n*c.sale*(c.cut-c.base),0);
  return {...f,now:!!cands[0]?.now,out,cost,gross,cut,dep,profit:gross-cut-dep-cost,left:gold-cost,k,gold,cands}}
// What to say when a plan has fewer items than asked for, or leaves gold over.
const KMAX=50,clampK=v=>Math.min(KMAX,Math.max(1,Math.round(+v)||5)),items=n=>`${n} item${n===1?'':'s'}`;
// Let the app decide: the fewest items that make at least 90% of the best profit it can find. At least 3, so one bad pick can’t sink the plan, and at most 12.
function autoPlan(cands,g){const l=[];for(let k=1;k<=12;k++){const q=allocate(cands,g,k);if(q.out.length<k&&l.length)break;l.push(q)}
  const top=Math.max(...l.map(q=>q.profit)),ok=l.filter(q=>q.profit>=top*.9),q=ok.find(q=>q.k>=3)||ok.at(-1)||l[0];q.auto=l.at(-1).out.length>q.out.length;return q}
const spread=(l,g)=>(cands=>gp.auto?autoPlan(cands,g):allocate(cands,g,clampK(gp.k)))(leave(l));
function spreadNote(q){const n=q.out.length,o=[],big=q.left>q.gold*.05;
  if(gp.auto)return `The app chose ${items(n)}${q.auto?', because more would add little profit':''}. ${big?'Buying more would leave you with some that may not sell, so keep the rest.':'Nearly all of your gold is used.'}`;
  if(n<q.k)o.push(`You asked for ${items(q.k)}, but only ${n} ${n===1?'is':'are'} worth including with this much gold.`);
  if(big){let m=null;if(n>=q.k)for(let k=q.k+1;k<=KMAX;k++){const t=allocate(q.cands,q.gold,k);if(t.out.length<k)break;if(t.left<=q.gold*.05){m=t;break}}
    o.push(n===1?'Buying more of it would leave you with some that may not sell.':'Buying more of these would leave you with some that may not sell.');
    o.push(m&&m.profit>q.profit?`Spreading over ${items(m.k)} would use nearly all of your gold, for about ${gold(m.profit)} profit.`:'Keep the rest.')}
  else if(n>=q.k)o.push('Nearly all of it is used.');
  return o.join(' ')}
const PT={hold:['Buy and hold','Buy on the cheap day, resell on the dear day.'],craft:['Buy and craft','Buy materials, craft, and sell what you made.'],neutral:['Buy and sell at neutral','Buy on your faction’s auction house, sell at the neutral one.'],ncraft:['Craft and sell at neutral','Buy materials on your faction’s auction house, craft, and sell at the neutral one.'],own:['Your own plan','Crafts and amounts you picked.']};
const PN={craft:'Buy materials, craft, and sell the same day.',neutral:'Buy on your faction’s auction house, sell at the neutral one today.',ncraft:'Buy materials on your faction’s auction house, craft, and sell at the neutral one today.'};
function viewPlan(){
  const mine=gp.goal==='own',now=gp.goal==='today',kinds=Object.entries(PT).filter(([k])=>k!=='own'&&(!now||k!=='hold'));if(now&&gp.type==='hold')gp.type='craft';CL=null;
  const el=$('p-plan'),m=M,profs=[...new Set(RC.recipes.filter(q=>q.product).map(q=>q.profession))].filter(p=>!['fishing','herbalism','skinning'].includes(p)).sort();
  el.innerHTML=`<h2>Generate a plan</h2><div id="pls"></div><fieldset class="pf"><legend>What the plan is for</legend><label class="chk"><input type="radio" name="goal" value="week" ${now||mine?'':'checked'}> This week, buying and selling on the best days</label><label class="chk"><input type="radio" name="goal" value="today" ${now?'checked':''}> Make gold today, in one play session</label><label class="chk"><input type="radio" name="goal" value="own" ${mine?'checked':''}> My own plan, I pick what to make</label></fieldset><p>${mine?'Pick what to make and how many. You get the materials to buy, what to make first, any crafting tables and when to sell.':now?`Type the gold you want to spend. Everything is bought, made and put up for sale in this session, at today’s prices, in amounts that should sell ${gp.by==='day'?'within a day':'while you play'}.${D?' To sell what is already in your bags, see <button class="txt" id="pow">Sell or craft</button>.':''}`:'Type the gold you want to spend. The tool splits it over the number of commonly traded items you choose and gives you a shopping list, with when to buy and when to sell.'}</p>
  ${mine?ownForm():''}<form id="pf" onsubmit="return false">${mine?`<label>Buy and craft <select id="pow2"><option value="">Now, in one session</option><option value="days" ${gp.ownw==='days'?'selected':''}>On the cheapest days</option></select></label>`:''}<label ${mine?'hidden':''}>Gold to spend <input id="pg" type="number" min="1" max="9999999" placeholder="500" value="${esc(gp.gold)}"></label>${now?`<label>Hours you’ll play <input id="phr" type="number" min="0.5" max="24" step="0.5" placeholder="${playHours()}" value="${esc(gp.hrs||'')}"></label><label>Should sell <select id="pby"><option value="">While I play</option><option value="day" ${gp.by==='day'?'selected':''}>Within a day</option></select></label>`:''}<label ${mine?'hidden':''}>Number of items <input id="pk" type="number" min="1" max="${KMAX}" step="1" placeholder="auto" value="${gp.auto?'':clampK(gp.k)}"></label><label class="chk" ${mine?'hidden':''}><input type="checkbox" id="pa" ${gp.auto?'checked':''}> Let the app decide</label><label ${mine?'hidden':''}>How many of each <select id="pam">${Object.entries(AMT).map(([k,v])=>`<option value="${k}" ${k===(gp.amt||'')?'selected':''}>${v[1]}</option>`).join('')}</select></label><label>List auctions for <select id="ph2">${[2,8,24].map(h=>`<option value="${h}" ${h===listHours()?'selected':''}>${h} hours</option>`).join('')}</select></label><label class="chk" ${mine?'hidden':''}><input type="checkbox" id="pn" ${gp.notab?'checked':''}> Leave out crafts that need a crafting table</label><label class="chk" ${mine?'hidden':''}><input type="checkbox" id="pcd" ${gp.nocd?'checked':''}> Leave out crafts that have a cooldown</label><label id="prl" hidden>Save as <select id="prep"></select></label><button class="btn" id="pb" ${mine?'hidden':''}>Generate plan</button></form>${listHours()<24?'<p class="cap">Shorter auctions risk a smaller deposit, but get less time to sell. Plans can’t see how much less, so the profit may be a little high.</p>':''}<div id="pc"></div><div id="po"></div>`;
  const NE=k=>k==='neutral'||k==='ncraft',CR=k=>k==='craft'||k==='ncraft';
  planList();repList();
  const make=(k,g,all)=>k==='hold'?spread(holdCands(),g):k==='neutral'?spread(now?neutralToday(all):neutralCands(all),g):spread(craftCands(k==='ncraft',now),g);
  let P={};const show=()=>{save('plan',gp);if(M!==m||!$('pc'))return;
    $('pc').innerHTML=`<div class="cards" role="radiogroup" aria-label="Plan type">${kinds.map(([k,[t,d]])=>{const q=P[k];return `<button role="radio" aria-checked="${gp.type===k}" data-pt="${k}"><b>${t}</b><strong>${q===undefined?'…':q&&q.out.length?gold(q.profit):'–'}</strong><small>${q===undefined?'Working it out':q===null?'Couldn’t load neutral prices':!q.out.length?(NE(k)&&!m.nhouse?'Pick Alliance or Horde at the top':'Nothing worth buying now'):`profit from ${items(q.out.length)}, ${pct(q.profit/q.cost)} on ${gold(q.cost)}${NE(k)?', if it all sells':''}`}</small><small>${now?PN[k]:d}</small></button>`}).join('')}</div>`;
    $('pc').querySelectorAll('[data-pt]').forEach(b=>b.onclick=()=>{gp.type=b.dataset.pt;show();$('pc').querySelector(`[data-pt=${gp.type}]`).focus()});
    detail(P[gp.type])};
  const win=(c,k)=>{const any=k==='buy'?c.any:c.sany,ts=k==='buy'?c.bd:c.sd;return c.now&&!(c.later&&k==='sell')?k==='buy'?'Now':'Today, as soon as you have them':any?(k==='buy'?'Any day, from now':c.P||c.R?'Any day, once you have them':'Any day'):`<span ${(k==='buy'?c.hs||c.R:c.hs)?`data-h="${c.x.id}" data-k="${k}" data-ts="${ts}"`:''}>${span(ts)}</span>`};
  const detail=q=>{const o=$('po'),ty=mine?'own':gp.type,now=mine?gp.ownw!=='days':gp.goal==='today',cr=mine||CR(ty),ne=NE(ty);if(q===undefined){o.innerHTML='<p>Working it out…</p>';return}
    const pro=cr&&scoped()?crewPick():cr?`<fieldset class="pf"><legend>Your professions</legend>${profs.map(p=>`<label class="chk"><input type="checkbox" data-pp="${p}" ${ck.p.includes(p)?'checked':''}> ${esc(RC.professions[p])}</label>`).join('')}</fieldset>`:'';
    const bind=()=>o.querySelectorAll('[data-pp]').forEach(i=>i.onchange=()=>{ck.p=[...o.querySelectorAll('[data-pp]:checked')].map(j=>j.dataset.pp);save('bestcraft',ck);if(mine){resetPlans();run();return}P.craft=make('craft',+gp.gold*1e4);if(m.nall)P.ncraft=make('ncraft',+gp.gold*1e4);show()});
    if(mine&&!q.out.length){o.innerHTML='';return}if(!q||!q.out.length){o.innerHTML=pro+`<p>${q===null?'Neutral prices didn’t load. Choose Generate plan to try again.':ne&&!m.nhouse?'You’re viewing the neutral auction house. Choose Alliance or Horde at the top to plan from there.':cr?`No craft in these professions makes 5% or more ${ne?'at neutral ':''}${now?'in a play session ':''}with this much gold.${now?' More hours or another profession can change that.':''}${gp.notab||gp.nocd?` Crafts that ${[gp.notab?'need a crafting table':'',gp.nocd?'have a cooldown':''].filter(Boolean).join(' or ')} are left out.`:''}`:now?'Nothing pays enough at neutral today.':'No commonly traded item passes the checks with this much gold, so keeping it is the better choice.'}</p>`;bind();return}
    const by=k=>[...q.out].sort((a,b)=>a[k]-b[k]),lines=[];
    let buy='';
    const have=q.have||0;
    if(cr){
      buy=q.buys.map(w=>{const when=now?'Now':w.any?'Any day, from now':span(w.ts);lines.push('BUY '+when);return `<h4>${when}</h4><div class="scroll"><table class="stack"><thead><tr><th>Material</th><th>Buy</th><th>About, each</th><th>Total</th></tr></thead><tbody>${w.items.map(e=>{const h=e.have,n=e.n;
        lines.push(n?`  ${n} x ${e.name}, about ${gold(e.each)} each${e.table?' (crafting table)':''}${e.own?' (your own price)':''}${h?` (you have ${h})`:''}`:`  ${e.name}: you have enough`);return `<tr><td class="name" data-l="Material">${M.it.has(e.id)?il(e.id,e.name):esc(e.name)}${e.table?'<br><small>Crafting table</small>':''}</td><td data-l="Buy">${n?n.toLocaleString():'None'}${h?` <small>you have ${h.toLocaleString()}</small>`:''}</td><td data-l="About, each">${gold(e.each)}${e.own?' (your price)':''}</td><td data-l="Total">${gold(n*e.each)}</td></tr>`}).join('')}</tbody></table></div>`}).join('');
      lines.push('CRAFT');buy+=`<h3 class="ph2">2. Craft</h3><ul class="mk">${q.steps.map(e=>{const w=stepWho(e),c=e.last?e.c:null,cool=COOL[e.r.name],st=stationOf(e.r),f=stepFor(e),nm=M.it.get(e.id)?.name||e.r.name,tool=e.r.tool&&M.it.get(e.r.tool)?.name;lines.push(`  ${e.n} x ${nm}${w?` (${w})`:''}${f?`, for ${f}`:''}${st?`, needs ${a_(st)}`:''}`);return `<li><b>${e.n.toLocaleString()} × ${M.it.has(e.id)?il(e.id,nm):esc(nm)}</b>${w?` on ${esc(w)}`:''}.${f?` ${e.last?'Some go into':'For'} ${esc(f)}.`:''}${st?` Needs ${esc(a_(st))}.`:''}${tool?` Uses the ${esc(tool)}.`:''}${cool?` ${cool}-hour cooldown${c&&c.done>c.bd?`, so the last one is ready around ${day(c.done)}`:''}.`:''}</li>`}).join('')}</ul>`;
      if(q.tables.length){lines.push('CRAFTING TABLES');buy+=`<h4>Crafting tables</h4><ul class="mk">${q.tables.map(t=>{const T=tablesText(t.k,t.s),when=t.any||now?'':`, ${day(t.on)}`;lines.push(`  ${t.k} x ${t.s}, for ${listAnd(t.fo)}${when}`);return `<li><b>${esc(T[0].toUpperCase()+T.slice(1))}</b> for ${esc(listAnd(t.fo))}${when}: ${t.have>=t.k?'you have enough':tableHow(t.T)}. ${esc(tableTime(t.sec))}</li>`}).join('')}</ul><p class="cap">${tableNote()}</p>`}}
    else{lines.push('BUY');buy=`<div class="scroll"><table class="stack"><thead><tr><th>Item</th><th>When</th><th>Buy</th><th>Pay up to</th><th>Total</th><th>Past record</th></tr></thead><tbody>${by('bd').map(c=>{lines.push(`  ${c.n} x ${c.x.name}, up to ${gold(c.cost)} each, ${c.now?'now':c.any?'any day':span(c.bd)}`);return `<tr><td class="name" data-l="Item">${il(c.x.id,c.x.name)}</td><td data-l="When">${win(c,'buy')}</td><td data-l="Buy"><b>${c.n.toLocaleString()}</b></td><td data-l="Pay up to">${gold(c.cost)}</td><td data-l="Total">${gold(c.cost*c.n)}</td><td data-l="Past record">Made gold ${c.wins} of ${c.of} ${c.R&&!c.wk?'days':'weeks'}</td></tr>`}).join('')}</tbody></table></div>`}
    lines.push(ne?'SELL AT NEUTRAL':'SELL');
    const sell=`<div class="scroll"><table class="stack"><thead><tr><th>Item</th><th>When</th><th>Sell</th><th>Sold a day</th><th>Expect, each</th><th>You get, after the cut and deposits</th><th>Profit</th></tr></thead><tbody>${by('sd').map(c=>{lines.push(`  ${c.n} x ${c.x.name}, about ${gold(c.sale)} each, ${c.now&&!c.later?'today':c.sany?'any day':span(c.sd)}${c.vol.guess?'':`, about ${many(c.vol.day)} sold a day`}`);const g=c.sale*(1-c.cut)*c.n;return `<tr><td class="name" data-l="Item">${il(c.x.id,c.x.name)}</td><td data-l="When">${win(c,'sell')}</td><td data-l="Sell"><b>${c.n.toLocaleString()}</b></td><td data-l="Sold a day"><span>${soldCell(c.vol)}${c.vol.raid?'<br><small>More sell on raid nights</small>':''}${ne?'':'<br>'+canSell(c.x)}</span></td><td data-l="Expect, each">${gold(c.sale)}</td><td data-l="You get">${gold(g)}</td><td data-l="Profit"><b>${gold(c.profit??g-c.cost*c.n)}</b></td></tr>`}).join('')}</tbody></table></div><p class="cap">${mine?'These are the amounts you picked. “Sold a day” is an estimate for your auction house.':VOL(ne||S.faction==='neutral')}</p>`;
    const cp=Math.round(q.out[0].base*100),nt=mine?'':spreadNote(q),nl=mine?ownNotes(q):[];
    o.innerHTML=`${pro}<section class="craft"><div class="hd"><h3>${mine?'Your own plan':now?'Make gold today: '+PT[ty][0].toLowerCase():PT[ty][0]}${mine?'':` with ${gold(+gp.gold*1e4)}`}</h3><button class="btn" id="cpy">Copy plan as text</button><button class="btn" id="up">${D?'Use this plan in the game':'Keep this plan'}</button></div><label class="num">Plan name <input id="pnm" maxlength="60" value="${esc((p=>p&&(!mine||p.named)?p.title:'')(plans.find(p=>p.id===gp.rep))||planTitle(ty))}"></label><p id="um" role="status"></p>
      <div class="sum"><div><span>Expected profit, after the auction cut</span><strong class="${q.profit<0?'dn':'upp'}">${gold(q.profit)}</strong><dl class="bill"><dt>Sales</dt><dd>${gold(q.gross)}</dd><dt>Auction house cut (${cp}%)</dt><dd>${gold(-q.cut)}</dd>${depRow(q.dep)}${have>0?`<dt>Materials you already own</dt><dd>${gold(-have)}</dd>`:''}<dt>What you spend${q.tcost?', crafting tables included':''}</dt><dd>${gold(-(q.cost-have))}</dd></dl></div>
      <div><span>${mine?'Gold you need to buy it all':'Gold left over'}</span><strong>${gold(mine?q.cost-have:Math.max(0,q.left))}</strong><small id="sn">${esc(nt)}</small></div></div>
      ${nl.length?`<ul class="warn" id="owl">${nl.map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`:''}<p id="pr" class="cap">${ty==='hold'?'':mine?`${now?`Material prices are from ${fmt(M.ts,{weekday:'long',hour:'numeric',minute:'2-digit'})}, so check them again before you buy.`:'Based on the last four days’ prices, so a further fall eats into the profit.'} ${planSecs(q)<90?'Crafting takes about a minute.':`Crafting takes about ${Math.round(planSecs(q)/60)} minutes.`} Sales are at the price expected on the day shown.`:now?`Uses prices from ${fmt(M.ts,{weekday:'long',hour:'numeric',minute:'2-digit'})}, so check them again before you buy. Amounts are what should sell ${gp.by==='day'?'within a day':`in ${hoursToday()} hour${hoursToday()===1?'':'s'} of play`}${cr?`, and crafting takes ${planSecs(q)<90?'about a minute':`about ${Math.round(planSecs(q)/60)} minutes`}`:''}. ${ne?'Neutral prices are asking prices, so start with a few of each. ':''}${gp.by==='day'?'':'Some may still be listed when you stop. '}Gold from a sale usually takes an hour to reach your mailbox.`:cr?`Amounts are for one full day on the auction house, not one play session. To sell while you play, choose “Make gold today” at the top. Based on the last four days’ prices, so a further fall eats into the profit. ${scoped()?'':'Hide recipes you don’t have on the Best crafts tab.'}${ne?' Neutral prices are asking prices, so start with a few of each. Crafts that pay more on your own auction house are left out.':''}`:'These are neutral asking prices, so start with a few of each.'}</p>
      <h3 class="ph2">1. Buy${cr?' materials':''}</h3>${buy}<h3 class="ph2">${cr?3:2}. Sell${ne?' at neutral, in Booty Bay, Gadgetzan or Everlook':''}</h3>${sell}<p class="cap">Times are ${esc(zname())}. Check “Swings and news” for a new hotfix before you buy and again before you sell.</p></section>`;
    bind();
    $('up').onclick=async()=>{$('up').disabled=true;const r=await usePlan(q,ty,$('pnm').value.trim()||planTitle(ty));planList();repList();if($('um')){$('up').disabled=!!r?.ok||!dk.addon;$('um').textContent=r?.ok?'Sent. In the game, type /at and press Sync to load it.':dk.addon?'That didn’t save: '+(r?.error||'try again in a moment')+'.':D?'Saved here. Install the addon on the Characters tab to see it in the game.':'Saved under “Your plans” above.'}};
    $('cpy').onclick=async()=>{const head=[`${mine?ownTitle():PT[ty][0]}: spend ${gold(q.cost)}, expected profit ${gold(q.profit)} after the ${cp}% cut`,`Times are ${zname()}. Data by Umbral Market, https://umbralmarket.com/forever`],t=[...head,...lines].join('\n');let ok=false;
      try{await navigator.clipboard.writeText(t);ok=true}catch{const a=document.createElement('textarea');a.value=t;document.body.append(a);a.select();try{ok=document.execCommand('copy')}catch{}a.remove()}$('cpy').textContent=ok?'Copied':'Copying was blocked'};
    if(!cr)fillHours(q.out.map(c=>c.x.id));
    if(ty==='hold')setTimeout(()=>{if(M!==m)return;const z=m.rtest===undefined?m.rtest=rankTest():m.rtest;if($('pr')&&gp.type==='hold')$('pr').textContent=z?`In a test on the past three weeks, ${Math.round(100*z.win/z.n)}% of the top “Best to hold” picks, which these come from, made gold after the cut. Expect some to lose, which is why the gold is spread out.`:'There isn’t enough history on this auction house to test picks like these.'},60)};
  const run=()=>{if(mine){CL=null;save('plan',gp);detail(ownPlan());return}const g=+gp.gold*1e4;if(!(g>0)){$('pc').innerHTML='';$('po').innerHTML='';return}
    P={};show();CL=null;setTimeout(()=>{if(M!==m||!$('pc'))return;const G=()=>+gp.gold*1e4===g&&now===(gp.goal==='today');
      if(!now)P.hold=make('hold',g);P.craft=make('craft',g);if(!m.nhouse)P.neutral=P.ncraft={out:[]};show();
      if(m.nhouse)neutralAll().then(a=>{if(M===m&&G()&&$('pc')){P.neutral=make('neutral',g,a);P.ncraft=make('ncraft',g);show()}}).catch(()=>{if(M===m&&G()){P.neutral=P.ncraft=null;show()}})},30)};
  $('pb').onclick=()=>{const v=+$('pg').value;gp.gold=v>0?String(v):'';gp.auto=$('pa').checked=$('pa').checked||!$('pk').value;if(gp.auto)$('pk').value='';else gp.k=$('pk').value=clampK($('pk').value);if(!gp.gold)$('pg').focus();run()};$('pk').oninput=()=>{$('pa').checked=!$('pk').value};$('pk').onchange=()=>$('pb').click();$('pa').onchange=()=>{$('pk').value=$('pa').checked?'':clampK(gp.k);$('pb').click()};el.querySelectorAll('[name=goal]').forEach(i=>i.onchange=()=>{gp.goal=i.value;gp.rep='';save('plan',gp);viewPlan();el.querySelector(`[name=goal][value=${i.value}]`).focus()});if(mine){ownBind(run);$('pow2').onchange=e=>{gp.ownw=e.target.value;run()}}$('prep').onchange=e=>{gp.rep=e.target.value;if(mine){const p=plans.find(p=>p.id===gp.rep);if(p?.goal==='own'){ownEdit(p);viewPlan()}else run();return}$('pb').click()};if($('pow'))$('pow').onclick=()=>document.querySelector('[data-t=own]').click();if($('pby'))$('pby').onchange=e=>{gp.by=e.target.value;save('plan',gp);viewPlan()};if($('phr'))$('phr').onchange=e=>{gp.hrs=+e.target.value>0?e.target.value:'';$('pb').click()};$('pn').onchange=()=>{gp.notab=$('pn').checked;save('plan',gp);$('pb').click()};$('pcd').onchange=()=>{gp.nocd=$('pcd').checked;save('plan',gp);$('pb').click()};$('pam').onchange=()=>{gp.amt=$('pam').value;save('plan',gp);resetPlans();$('pb').click()};$('ph2').onchange=e=>{cc.hrs=+e.target.value;save('chars',cc);resetPlans();push();viewPlan()};
  run()}

// ---------- alerts ----------
// Kept per auction house: a target on US Alliance means nothing on EU Horde.
const tidy=c=>c>=1e4?Math.round(c/100)*100:Math.round(c);
const mine=()=>alerts[S.region+M.house]??={};
function checkAlerts(quiet){
  const hit=[];for(const [id,a] of Object.entries(mine())){const x=M.it.get(+id);if(!x||!watch.includes(+id))continue;
    for(const k of['lo','hi'])if(a[k]!=null&&(k==='lo'?x.mkt<=a[k]:x.mkt>=a[k]))hit.push({x,k,at:a[k],key:S.region+M.house+id+k+a[k]})}
  const pl=planAlerts(),all=[...hit,...pl],fresh=all.filter(h=>!fired[h.key]);fired=Object.fromEntries(all.map(h=>[h.key,1]));const pnm=h=>listAnd(h.bad.map(o=>M.it.get(o.r.id)?.name||'An item')),ptx=h=>`${pnm(h)} no longer make${h.bad.length>1?'':'s'} money`;
  const say=h=>h.p?`${ptx(h)}, in your plan ${h.p.title}`:`${h.x.name} is ${gold(h.x.mkt)}, ${h.k==='lo'?'at or below':'at or above'} your ${gold(h.at)} target`;
  $('al').hidden=!all.length;$('al').innerHTML=hit.map(h=>`<p><b>${h.k==='lo'?'Time to buy':'Time to sell'}:</b> <button class="il" data-open="${h.x.id}">${ico(h.x.id)}${esc(h.x.name)}</button> is ${gold(h.x.mkt)}, ${h.k==='lo'?'at or below':'at or above'} your ${gold(h.at)} target.</p>`).join('')+pl.map(h=>`<p><b>Plan check-up:</b> ${esc(ptx(h))}, in “${esc(h.p.title)}”. <button class="il" data-gp="${esc(h.p.id)}">See what to do</button></p>`).join('');
  document.title=(all.length?`(${all.length}) `:'')+'Auction house timing';
  if(fresh.length&&!quiet){beep();try{if(self.Notification&&Notification.permission==='granted')new Notification('Auction house alert',{body:fresh.map(say).join('\n')})}catch{}}}
let ac;const beep=()=>{try{ac??=new AudioContext();for(const [i,f] of[660,880].entries()){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=.08;o.connect(g).connect(ac.destination);o.start(ac.currentTime+i*.18);o.stop(ac.currentTime+i*.18+.15)}}catch{}};
// Look for a new hourly price update while the page is open; reload only when there is one.
setInterval(async()=>{if(!M||document.querySelector('main[aria-busy]')||(!document.hidden&&document.activeElement?.matches('input,select')))return;
  try{const H=await get('/houses?region='+S.region),s=H.sets.find(q=>q.set===S.set);if(s&&s.updated>M.ts)boot()}catch{}},6e5);

function viewNews(){
  const all=[];for(const x of M.it.values())if(liquid(x)&&x.sold>=15)for(const s of shifts(M.days,prices(x.id),.22))if(s.i>=M.N-14)all.push({x,s});
  const big=o=>Math.min(1.2,Math.abs(o.s.d))*Math.sqrt(o.x.sold*o.x.mkt);all.sort((a,b)=>big(b)-big(a)); // size of the swing, weighted by gold traded
  const mine=new Set(watch),rows=[...all.filter(a=>mine.has(a.x.id)),...all.filter(a=>!mine.has(a.x.id))].slice(0,24);
  const list=[...notes.map((n,i)=>({...n,x:n.i?'About: '+n.i:'About: all items',mine:i})),...NEWS].sort((a,b)=>a.d<b.d?1:-1);
  $('p-news').innerHTML=`<h2>Price swings in the last two weeks</h2>${rows.length?`<ul class="sw wide">${rows.map(({x,s})=>`<li><b class="${s.d<0?'dn':'upp'}">${pct(Math.exp(s.d)-1)}</b><span>${il(x.id,x.name)}${mine.has(x.id)?' (watched)':''}<br><small>${day(s.ts)}</small></span><span>${causeText(x,s)}</span></li>`).join('')}</ul>`:'<p>No big swings among well-traded items.</p>'}
  <h2>News that moves prices</h2><p class="cap">Patch notes checked up to ${cal(T(NEWS_CHECKED))} ${NEWS_CHECKED.slice(0,4)}. You can also add your own notes below.</p>
  <form id="nf"><label>Date <input type="date" id="nd" required></label><label>What changed <input id="nt" required maxlength="140" placeholder="Arcane Crystal drops more often"></label><label>Item name contains <input id="ni" maxlength="60" placeholder="blank for all items"></label><button class="btn">Add note</button></form>
  <ul class="nw">${list.map(e=>`<li><time>${cal(T(e.d))}${e.up?'<br>coming up':''}</time><div><h3>${esc(e.t)}</h3><p>${esc(e.x||'')}${e.at?` That is ${fmt(e.at,{weekday:'long',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'})}, ${esc(city(zone()))} time.`:''}</p>${e.src?`<a href="${e.src}" target="_blank" rel="noopener">${esc(e.s)}</a>`:`<button class="txt" data-dn="${e.mine}">Delete note</button>`}</div></li>`).join('')}</ul>`;
  $('nf').onsubmit=e=>{e.preventDefault();notes.push({d:$('nd').value,t:$('nt').value.trim(),i:$('ni').value.trim()});save('notes',notes);render()};
  $('p-news').querySelectorAll('[data-dn]').forEach(b=>b.onclick=()=>{notes.splice(+b.dataset.dn,1);save('notes',notes);render()})}

// ---------- play hours panel ----------
const resetPlans=()=>{canC=CL=null;if(M){M.rank=M.rtest=M.best=M.bestN=M.ncand=M.learn=M.chain=M.tables=M.own=M.advice=M.checks=undefined}};
function viewPlay(){
  const opt=(v,end)=>Array.from({length:24},(_,i)=>end?i+1:i).map(h=>`<option value="${h}" ${h===v?'selected':''}>${h===24?'midnight':h===0?'midnight':h===12?'noon':hr(h)}</option>`).join(''),names=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const row=(k,label,q,del)=>`<div class="pr" data-row="${k}"><label class="chk"><input type="checkbox" data-f="on" ${q?'checked':''}> ${label}</label>${q?`<span class="ft"><select data-f="from" aria-label="${label}, from">${opt(q[0])}</select> to <select data-f="to" aria-label="${label}, to">${opt(q[1],1)}</select>${ANY(q)?' <small>any time</small>':q[1]<=q[0]?' <small>next day</small>':''}</span>`:'<span class="ft">Not playing</span>'}${del?`<button class="txt" data-del="${k}">Remove</button>`:''}</div>`;
  const t=iso(local(Date.now()/1000));for(const k in play.days)if(k<iso(new Date(+local(Date.now()/1000)-864e5)))delete play.days[k];
  const ds=Object.keys(play.days).sort(),nm=k=>new Date(k+'T00:00:00Z').toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric',timeZone:'UTC'});
  $('ph').innerHTML=`<div class="in"><h2>When you can play</h2><p>Every plan then uses only times you can log in, in ${esc(zname())}. For a late night, pick an end time after midnight, such as 6 PM to 1 AM.</p>
   <div class="pg"><div><h3>Most weeks</h3>${[1,2,3,4,5,6,0].map(i=>row(i,names[i],play.week[i])).join('')}<p><button class="txt" id="pm">Use Monday’s hours for Tuesday to Friday</button></p></div>
   <div><h3>Just one day</h3><p>Working late or taking a day off? This replaces the usual hours for that date only.</p>${ds.map(k=>row(k,nm(k),play.days[k],1)).join('')}<form id="pd" onsubmit="return false"><label>Date <input type="date" id="pdd" min="${t}" value="${t}"></label><button class="btn" id="pda">Add this date</button></form></div></div>
   <p><button class="btn" id="px">Done</button> <button class="txt" id="pz">Clear, I can play any time</button></p></div>`;
  const keep=()=>{play.on=Object.keys(play.days).length>0||play.week.some(q=>!ANY(q));save('play',play);resetPlans();viewPlay();phLabel();render()};
  const at=k=>k.length>1?[play.days,k]:[play.week,+k];
  $('ph').querySelectorAll('[data-row]').forEach(d=>d.querySelectorAll('[data-f]').forEach(i=>i.onchange=()=>{const [o,k]=at(d.dataset.row),f=i.dataset.f;if(f==='on')o[k]=i.checked?(o===play.days?[18,23]:[0,24]):null;else o[k][f==='from'?0:1]=+i.value;
    keep();$('ph').querySelector(`[data-row="${d.dataset.row}"] [data-f="${f}"]`)?.focus()}));
  $('ph').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{delete play.days[b.dataset.del];keep()});
  $('pm').onclick=()=>{for(const i of[2,3,4,5])play.week[i]=play.week[1]&&[...play.week[1]];keep()};
  $('pda').onclick=()=>{const k=$('pdd').value;if(k){const u=play.week[new Date(k+'T00:00:00Z').getUTCDay()];play.days[k]=u&&!ANY(u)?[...u]:[18,23];keep()}};
  $('pz').onclick=()=>{play={on:false,week:Array(7).fill(0).map(()=>[0,24]),days:{}};keep()};
  $('px').onclick=()=>{$('ph').hidden=true;$('pbt').setAttribute('aria-expanded',false);$('pbt').focus()}}
const phLabel=()=>{$('pbt').textContent=play.on?'My play hours: on':'Set my play hours'};phLabel();
$('pbt').onclick=()=>{const o=$('ph').hidden;$('ph').hidden=!o;$('pbt').setAttribute('aria-expanded',o);if(o)viewPlay()};

// ---------- controls ----------
function fillSets(s){$('set').innerHTML=s.map(a=>`<option value="${esc(a.set)}">${esc(a.label)}</option>`).join('');$('set').value=S.set}
for(const k of['region','set','faction']){$(k).value=S[k];$(k).onchange=e=>{S[k]=e.target.value;save('settings',S);boot()}}
$('zone').innerHTML=[...new Set([HOME,...ZONES])].map(z=>`<option value="${esc(z)}">${esc(city(z))}${z===HOME?' (this device)':''}</option>`).join('');$('zone').value=zone();
$('zone').onchange=e=>{S.zone=e.target.value===HOME?undefined:e.target.value;resetPlans();if(!$('ph').hidden)viewPlay();if(M){M.hours.clear();$('status').textContent=`Prices from ${fmt(M.ts,{weekday:'long',hour:'numeric',minute:'2-digit'})}, ${zname()}`;render()}};
$('re').onclick=$('again').onclick=boot;
document.querySelectorAll('[role=tab]').forEach(b=>b.onclick=()=>{S.tab=b.dataset.t;render()});
let hi=0,res=[];const q=$('q'),ls=$('ls');
function find(){const v=q.value.trim().toLowerCase(),ws=v.split(/\s+/);res=!v||!M?[]:M.names.filter(x=>{const n=x.name.toLowerCase();return ws.every(w=>n.includes(w))}).sort((a,b)=>b.name.toLowerCase().startsWith(v)-a.name.toLowerCase().startsWith(v)||b.sold-a.sold).slice(0,9);hi=0;draw()}
function draw(){const has=q.value.trim()&&M;ls.hidden=!has;q.setAttribute('aria-expanded',!!has);ls.innerHTML=res.length?res.map((x,i)=>`<li role="option" id="o${i}" aria-selected="${i===hi}" data-i="${i}"><span>${ico(x.id)}${esc(x.name)}</span><span>${gold(x.mkt)}</span></li>`).join(''):'<li class="none">No item with that name is listed on this auction house.</li>';res.length?q.setAttribute('aria-activedescendant','o'+hi):q.removeAttribute('aria-activedescendant')}
const pick=i=>{if(res[i]){const id=res[i].id;q.value='';res=[];draw();q.blur();open(id)}};
q.oninput=find;q.onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();hi=(hi+(e.key==='ArrowDown'?1:-1)+res.length)%(res.length||1);draw()}else if(e.key==='Enter')pick(hi);else if(e.key==='Escape'){q.value='';find()}};
ls.onpointerdown=e=>{const l=e.target.closest('[data-i]');if(l){e.preventDefault();pick(+l.dataset.i)}};q.onblur=()=>{ls.hidden=true};q.onfocus=()=>{if(q.value)find()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(b)open(b.dataset.open)});
for(const t of['pointerover','focusin'])document.addEventListener(t,e=>{const b=e.target.closest?.('.b');if(b){const r=b.getBoundingClientRect();tip(b.dataset.tip,r.left+r.width/2,r.top)}else if(!e.target.closest?.('#ln,.dl'))tip()});
let rw=innerWidth;addEventListener('resize',()=>{if(innerWidth!==rw&&M&&S.tab==='item'&&$('ln')){rw=innerWidth;drawLine($('ln'),M.it.get(S.item))}else if(innerWidth!==rw&&M&&S.tab==='faire'){rw=innerWidth;viewFaire()}});
