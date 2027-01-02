// ---------- Darkmoon decks: what to buy before the Faire and when to sell ----------
// Each deck is made from eight cards, Ace to Eight, and is handed in at the Faire for a trinket. Cards drop from monsters; nobody crafts them.
const DECKS=[
{s:'Warlords',deck:19257,cards:[19258,19259,19260,19261,19262,19263,19264,19265],to:'Heroism'},
{s:'Beasts',deck:19228,cards:[19227,19230,19231,19232,19233,19234,19235,19236],to:'Blue Dragon'},
{s:'Elementals',deck:19267,cards:[19268,19269,19270,19271,19272,19273,19274,19275],to:'Maelstrom'},
{s:'Portals',deck:19277,cards:[19276,19278,19279,19280,19281,19282,19283,19284],to:'Twisting Nether'}];
const DM=new Map(DECKS.flatMap(d=>[d.deck,...d.cards].map(i=>[i,d])));
// Decks could first be handed in on 9 December 2026, so the November Faire says nothing about prices.
const HANDIN=T('2026-12-09'),FAIRE_SRC='https://www.wowhead.com/forever/guide/darkmoon-faire-event-overview-guide';
// The Faire opens on the Monday after the month's first Friday and closes that Sunday evening. Odd months are in Elwynn Forest, even ones in Mulgore.
// Closing at about 10 PM server time comes from Wowhead's timer for December.
function faire(y,m){const d=new Date(Date.UTC(y,m,1)),first=1+(5-d.getUTCDay()+7)%7,mon=Date.UTC(y,m,first+3)/1000,us=S.region==='us';
  return {mon,sun:mon+6*DAY,open:mon+(us?5:-1)*3600,close:mon+6*DAY+(us?27:21)*3600,at:new Date(mon*1000).getUTCMonth()%2?'Mulgore':'Elwynn Forest'}}
function faires(from,n){const d=new Date(from*1000),o=[];for(let i=-1;o.length<n&&i<n+3;i++){const f=faire(d.getUTCFullYear(),d.getUTCMonth()+i);if(f.close>from)o.push(f)}return o}
// A deck's daily prices. The long history takes over once the shared one no longer reaches back to the first Faires.
const deckDays=id=>{const o=M.raw?.get([id,M.house,'all'].join())?.v;return o?o.map(q=>[Math.floor(q[0]/DAY)*DAY,q[2]||null]):M.allDays.map((t,i)=>[t,prices(id,true)?.[i]??null])};
// What each past Faire did to one deck: the highest day while it was open, and the lowest day in the two weeks after.
function faireRuns(id,now){const v=deckDays(id).filter(q=>q[1]!=null),o=[];
  for(const f of faires(HANDIN-DAY,60)){if(f.close>now)break;const a=v.filter(q=>q[0]>=f.mon&&q[0]<=f.sun);if(!a.length)continue;
    const hi=a.reduce((x,y)=>y[1]>x[1]?y:x),b=v.filter(q=>q[0]>f.sun&&q[0]<=f.sun+14*DAY),lo=now>f.close+5*DAY&&b.length?b.reduce((x,y)=>y[1]<x[1]?y:x):null;
    o.push({f,hi:hi[1],hd:(hi[0]-f.mon)/DAY,lo:lo?.[1],ld:lo&&(lo[0]-f.sun)/DAY})}
  return o}
const FALL=3; // days after closing in which prices were still falling in December
function faireNow(now=Date.now()/1000){
  const [f,g]=faires(now,2),last=faires(now-45*DAY,3).filter(q=>q.close<=now).at(-1),since=last?(now-last.close)/DAY:99;
  return {f,g,last,phase:now>=f.open?'open':since<FALL?'after':'before',left:(f.close-now)/DAY,until:(f.open-now)/DAY}}
function deckRow(d,F=faireNow(),now=Date.now()/1000){
  const x=M.it.get(d.deck),cs=d.cards.map(i=>M.it.get(i)),listed=y=>y&&y.qty>0&&y.minp>0,gone=cs.filter(y=>!listed(y)),cards=gone.length?null:cs.reduce((t,y)=>t+y.minp,0),deck=listed(x)?x.minp:null;
  const runs=x?faireRuns(d.deck,now):[],hi=runs.length?median(runs.map(r=>r.hi)):null,ways=[cards,deck].filter(v=>v!=null),cost=ways.length?Math.min(...ways):null;
  const net=p=>x&&p?p*(1-cutFor(x,false,p)):null,gain=hi!=null&&cost!=null?net(hi)-cost:null,make=cards!=null&&deck!=null?net(deck)-cards:null,vol=x?volume(x,null):null;
  // Selling over the last three days, without buying out the cards.
  const few=vol?Math.max(1,Math.floor(Math.min(vol.n*3,cards!=null&&cards<=deck?Math.min(...cs.map(y=>y.qty))*.3:(x.qty||0)*.3))):0;
  const r=gain!=null?gain/cost:null;let act,why,c='';
  if(cost==null){act='Not listed';why='Neither the deck nor a full set of cards is for sale.'}
  else if(F.phase==='after'){act='Wait';why='Prices are still falling after the Faire.'}
  else if(hi==null){act='Not known yet';why='No past Faire to compare with.'}
  else if(F.phase==='open'&&F.left<2){act='Sell';why='The Faire is about to close. Don’t buy to resell.';c='s'}
  else if(r>=.2){act=F.phase==='open'||F.until<10?'Small gamble':'Buy';why=`Up to ${few} deck${few>1?'s':''}, with the ${cards!=null&&cards<=(deck??Infinity)?'8 cards':'finished deck'}.`;c='b'}
  else if(r>0){act='Skip';why='Too little to gain for the risk.'}
  else{act='Don’t buy';why='Already dearer than a past Faire would pay.'}
  return {d,x,cs,gone,cards,deck,cost,runs,hi,gain,r,make,few,act,why,c}}
// The days to buy for a Faire (after the one before it) and to sell, from when past Faires had their lowest and highest days.
function faireDates(rows,prev,f){const l=rows.flatMap(r=>r.runs.map(q=>q.ld).filter(v=>v!=null)),h=rows.flatMap(r=>r.runs.map(q=>q.hd)),m=l.length?Math.max(FALL,Math.floor(median(l))):FALL,k=h.length?Math.min(5,Math.max(1,Math.round(median(h))-1)):5;
  return {buy:[prev.sun+m*DAY,prev.sun+(m+3)*DAY],sell:[f.mon+k*DAY,f.sun]}}
const dm=(t,o)=>new Date(t*1000).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC',...o}),dspan=([a,b])=>new Date(a*1000).getUTCMonth()===new Date(b*1000).getUTCMonth()?`${dm(a)} to ${new Date(b*1000).getUTCDate()}`:`${dm(a)} to ${dm(b)}`;
const inDays=v=>v<1?'in less than a day':`in ${Math.round(v)} day${Math.round(v)===1?'':'s'}`;
const faireBands=(X,t0,t1,a,b)=>faires(t0,40).filter(f=>f.open<t1).map(f=>{const l=X(Math.max(t0,f.open)),r=X(Math.min(t1,f.close));return `<rect class="fb" x="${l}" y="${a}" width="${Math.max(1,r-l)}" height="${b-a}"/>${r-l>34?`<text class="fbt" x="${(l+r)/2}" y="${a+14}" text-anchor="middle">Faire</text>`:''}`}).join('');
function drawDeck(svg,r){
  const W=svg.clientWidth,H=170,L=52,R=10,A=8,B=22;if(!W)return;const v=deckDays(r.d.deck).filter(q=>q[0]>=T('2026-11-29')&&q[1]!=null).slice(-180);if(v.length<2){svg.innerHTML='';return}
  const F=faireNow(),t0=v[0][0],t1=Math.max(v.at(-1)[0]+DAY,F.until<21?F.f.close:0),most=Math.max(...v.map(q=>q[1])),mag=10**Math.floor(Math.log10(most/3)),step=[1,2,5,10].map(k=>k*mag).find(s=>most/s<=4)||10*mag,top=step*Math.ceil(most/step);
  const X=t=>L+(t-t0)/(t1-t0)*(W-L-R),Y=p=>A+(1-p/top)*(H-A-B),n=Math.round((t1-t0)/DAY),gap=[7,14,28,56].find(g=>n/g<=(W-L-R)/70)||91,mid=q=>X(q[0]+DAY/2);
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=faireBands(X,t0,t1,A,H-B)+Array.from({length:Math.round(top/step)+1},(_,k)=>k*step).map(k=>`<line class="gr" x1="${L}" x2="${W-R}" y1="${Y(k)}" y2="${Y(k)}"/><text x="${L-6}" y="${Y(k)+4}" text-anchor="end">${k?gold(k):'0'}</text>`).join('')
    +Array.from({length:Math.floor(n/gap)+1},(_,k)=>t0+k*gap*DAY).filter(t=>X(t)<W-R-42).map(t=>`<text x="${X(t)}" y="${H-5}">${dm(t)}</text>`).join('')
    +(r.hi?`<line class="hl" x1="${L}" x2="${W-R}" y1="${Y(r.hi)}" y2="${Y(r.hi)}"/>`:'')+`<path class="ln" d="M${v.map(q=>mid(q).toFixed(1)+' '+Y(q[1]).toFixed(1)).join('L')}"/><circle class="cd" r="5" visibility="hidden"/>`;
  const cd=svg.querySelector('.cd');svg.onpointermove=e=>{const b=svg.getBoundingClientRect(),q=v.reduce((a,c)=>Math.abs(mid(c)-e.clientX+b.left)<Math.abs(mid(a)-e.clientX+b.left)?c:a);cd.setAttribute('cx',mid(q));cd.setAttribute('cy',Y(q[1]));cd.setAttribute('visibility','visible');tip(`${day(q[0])}: ${gold(q[1])}`,b.left+mid(q),b.top+Y(q[1]))};
  svg.onpointerleave=()=>{cd.setAttribute('visibility','hidden');tip()}}
let faireOpen=null;
function viewFaire(){
  const el=$('p-faire'),F=faireNow(),f=F.f,rows=DECKS.map(d=>deckRow(d,F)).filter(r=>r.x).sort((a,b)=>(b.r??-9)-(a.r??-9)),reg=S.region==='us'?'US':'EU';
  if(!rows.length){el.innerHTML='<h2>Darkmoon decks</h2><p>No Darkmoon decks are listed on this auction house yet.</p>';return}
  const n=Math.max(0,...rows.map(r=>r.runs.length)),now=Date.now()/1000,pre=F.last&&faireDates(rows,F.last,f),cur=pre||faireDates(rows,f,f),late=F.phase==='open'||!pre||now>pre.buy[1]+DAY,nx=late?faireDates(rows,f,F.g):pre,forF=late?F.g:f;
  const word=F.phase==='open'?'Open now':F.until<1.5?'Opens tomorrow':`Opens ${inDays(F.until)}`,best=rows.filter(r=>r.c==='b'),made=rows.filter(r=>r.make>0).sort((a,b)=>b.make-a.make),has=CH.length?allOwned():new Map();
  const own=r=>{const k=has.get(r.d.deck)||0,c=r.d.cards.filter(i=>has.get(i)).length;if(!k&&!c)return '';const miss=r.cs.filter(y=>!y||!has.get(y.id)),sum=miss.reduce((t,y)=>t+(y?.qty>0?y.minp:NaN),0);
    return `<p class="vd">You have ${[k?`${k} finished deck${k>1?'s':''}`:'',c?`${c} of the 8 cards`:''].filter(Boolean).join(' and ')}.${c&&c<8?` The missing ${8-c} ${isNaN(sum)?'aren’t all listed':`cost${8-c===1?'s':''} ${gold(sum)}`}.`:c===8?' That makes a deck.':''}</p>`};
  el.innerHTML=`<h2>Darkmoon decks</h2><p>Buy decks or their cards while they are cheap, and sell them while the Darkmoon Faire is open and players can hand them in.</p>
  <div class="verdict"><div class="now"><h3>Next Faire</h3><p class="big">${word}</p><p>${f.at}, ${cal(f.mon)} to ${cal(f.sun)}, ${reg} time. Closes around ${wday(f.close,'long')}, ${fmt(f.close,{month:'short',day:'numeric',hour:'numeric'})}, ${esc(zname())}.</p></div>
   <div class="sell"><h3>Sell</h3><p class="big">${dspan(cur.sell)}</p><p>The last weekend, ${reg} days, before it closes. Prices dropped by about half in the days after the December Faire, so don’t hold past it.</p></div>
   <div class="buy"><h3>Buy for ${new Date(forF.mon*1000).toLocaleDateString('en-US',{month:'long',timeZone:'UTC'})}</h3><p class="big">${dspan(nx.buy)}</p><p>Likely the cheapest days, for the Faire on ${dspan([forF.mon,forF.sun])}.</p></div></div>
  <p class="why"><span class="lv ${n>=4?'strong':n>1?'fair':'weak'}">${n>=4?'Good evidence':n>1?'Some evidence':'Thin evidence'}</span> ${n===0?'No past Faire to learn from yet.':n===1?'This rests on one Faire, in December. Hand-ins were only switched on during it, in the week raids opened, so that jump may not repeat.':`This rests on the last ${n} Faires.`} Prices are what sellers asked, not confirmed sales.</p>
  <h3 class="ph2">${best.length?`Worth a look now: ${best.map(r=>r.d.s).join(' and ')}`:F.phase==='after'?'Wait before buying':'Nothing worth buying to resell right now'}</h3>
  <div class="scroll"><table class="stack"><thead><tr><th>Deck</th><th>8 cards</th><th>Finished deck</th><th>${n>1?'Usual Faire high':'Last Faire’s high'}</th><th>Profit at that price</th><th>Advice</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="name" data-l="Deck">${il(r.d.deck,r.x.name)}</td><td data-l="8 cards"><span>${r.cards==null?`${r.gone.length} not listed`:r.cards<=(r.deck??Infinity)?`<b>${gold(r.cards)}</b>`:gold(r.cards)}</span></td><td data-l="Finished deck"><span>${r.deck==null?'Not listed':r.deck<(r.cards??Infinity)?`<b>${gold(r.deck)}</b>`:gold(r.deck)}</span></td><td data-l="Faire high">${gold(r.hi)}</td><td data-l="Profit each"><b class="${r.gain>0?'up2':'dn2'}">${r.gain==null?'–':gold(r.gain)}</b></td><td data-l="Advice"><span><b class="sig ${r.c}">${r.act}</b><br><small>${r.why}</small></span></td></tr>`).join('')}</tbody></table></div>
  <p class="cap">Profit is for one deck, bought the cheaper way (in bold) and sold at the deck’s highest daily price from a past Faire, after the ${Math.round(M.cut*100)}% auction cut and the deposits you can expect to lose. Buying several sets pushes the card prices up.</p>
  ${made.length?`<h3 class="ph2">Put cards together and sell today</h3><p>No waiting for the Faire: buy the 8 cheapest cards, combine them and list the deck at today’s lowest price.</p><ul class="mk">${made.map(r=>`<li><b>${r.x.name}</b>: cards ${gold(r.cards)}, deck ${gold(r.deck)}, leaves about <b class="up2">${gold(r.make)}</b>. ${soldHere(r.x).replace(/^a/,'A')}.</li>`).join('')}</ul>`:''}
  <p class="cap" style="margin-top:22px">In the charts, the shaded days are Faires and the dashed line is the ${n>1?'usual Faire high':'last Faire’s high'}.</p>
  ${rows.map(r=>`<section class="dk"><h3>${ico(r.d.deck)}${esc(r.x.name)} <small>gives Darkmoon Card: ${r.d.to}</small></h3>${own(r)}<svg class="dl" data-dk="${r.d.deck}" height="170" role="img" aria-label="Price of the ${esc(r.x.name)} since December, with Faires shaded"></svg>
   <details data-s="${r.d.s}" ${faireOpen===r.d.s?'open':''}><summary>The 8 cards${r.cards==null?'':`, ${gold(r.cards)} in all`}</summary><div class="scroll"><table><thead><tr><th>Card</th><th>Cheapest</th><th>Listed</th>${CH.length?'<th>You have</th>':''}</tr></thead><tbody>${r.cs.map((y,i)=>`<tr><td>${y?il(y.id,y.name):'Card '+(i+1)}</td><td>${y?.qty>0?gold(y.minp):'Not listed'}</td><td>${(y?.qty||0).toLocaleString()}</td>${CH.length?`<td>${has.get(r.d.cards[i])||0}</td>`:''}</tr>`).join('')}</tbody></table></div></details></section>`).join('')}
  <section><h3>Coming Faires</h3><div class="scroll"><table><thead><tr><th>Faire</th><th>Where</th><th>Buy before it</th><th>Sell</th></tr></thead><tbody>${faires(now,4).map((q,i,a)=>{const p=i?a[i-1]:F.last,z=p&&faireDates(rows,p,q);return `<tr><td>${dspan([q.mon,q.sun])}</td><td>${q.at}</td><td>${z?dspan(z.buy):'–'}</td><td>${dspan((z||cur).sell)}</td></tr>`}).join('')}</tbody></table></div>
  <p class="cap">Dates are ${reg} days, from <a href="${FAIRE_SRC}" target="_blank" rel="noopener">Wowhead’s Faire guide</a> and the monthly pattern it describes. Blizzard can change them, so check the in-game calendar. The cards drop from monsters and bosses and can’t be crafted, so there are no materials to buy. The trinket itself can’t be sold.</p></section>`;
  const draw=()=>el.querySelectorAll('svg.dl').forEach(s=>drawDeck(s,rows.find(r=>r.d.deck===+s.dataset.dk)));draw();
  el.querySelectorAll('details').forEach(d=>d.ontoggle=()=>{if(d.open)faireOpen=d.dataset.s;else if(faireOpen===d.dataset.s)faireOpen=null});
  if(M.allDays[0]>HANDIN-2*DAY&&!M.dmAll){M.dmAll=1;const m=M;Promise.all(rows.map(r=>pointsOf(r.d.deck,M.house,'all').p)).then(()=>{if(M===m&&S.tab==='faire')viewFaire()},()=>{})}}
