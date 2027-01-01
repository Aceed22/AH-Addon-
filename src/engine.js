// ---------- price maths (no page code in here) ----------
const DAY=86400, WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const median=a=>{const b=a.filter(v=>v!=null&&isFinite(v)).sort((x,y)=>x-y),n=b.length;return n?(b[(n-1)>>1]+b[n>>1])/2:null};
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const wdOf=ts=>new Date(ts*1000).getUTCDay();

// One bad scan can multiply a day's average. Pull back any day far from both neighbours.
function despike(p){
  return p.map((v,i)=>{
    if(v==null)return null;
    const near=[p[i-2],p[i-1],p[i+1],p[i+2]].filter(x=>x!=null);
    if(near.length<3)return v;
    const m=median(near),spread=Math.max(...near)/Math.min(...near);
    return (spread<1.6&&(v>m*1.6||v<m/1.6))?m:v;
  });
}
// Least squares by normal equations, small ridge on chosen columns.
function solve(A,b){
  const n=b.length,M=A.map((r,i)=>[...r,b[i]]);
  for(let c=0;c<n;c++){
    let p=c;for(let r=c+1;r<n;r++)if(Math.abs(M[r][c])>Math.abs(M[p][c]))p=r;
    [M[c],M[p]]=[M[p],M[c]];
    if(Math.abs(M[c][c])<1e-12)M[c][c]=1e-12;
    for(let r=0;r<n;r++)if(r!==c){const f=M[r][c]/M[c][c];if(f)for(let k=c;k<=n;k++)M[r][k]-=f*M[c][k]}
  }
  return M.map((r,i)=>r[n]/r[i]);
}
// Sudden lasting shifts: three days before against three days after the turn.
function shifts(days,p,min=.2){
  const y=p.map(v=>v?Math.log(v):null),s=[];
  for(let i=3;i<y.length-2;i++){
    const a=y.slice(i-3,i).filter(v=>v!=null),b=y.slice(i,i+3).filter(v=>v!=null);
    if(a.length<2||b.length<2)continue;
    s.push({i,ts:days[i],d:median(b)-median(a)});
  }
  const out=[];
  for(const c of s.filter(c=>Math.abs(c.d)>=min).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d)))
    if(!out.some(o=>Math.abs(o.i-c.i)<4))out.push(c);
  return out.sort((a,b)=>a.i-b.i);
}
// Weekday effect as log change from the item's own trend. Steps at `breaks` are fitted
// separately, so a hotfix that lands on a Friday isn't mistaken for a cheap Friday.
function weekday(days,price,breaks=[]){
  const p=despike(price),rows=[];
  let first=p.findIndex(v=>v!=null);
  if(first<0)return null;
  first=Math.max(first,p.length-70);
  const bi=breaks.map(ts=>days.findIndex(d=>d>=ts)).filter(i=>i>first+4&&i<p.length-3);
  for(let i=first;i<p.length;i++)if(p[i]&&!bi.includes(i))rows.push(i);
  const span=p.length-first;
  if(rows.length<21)return null;
  const K=Math.max(2,Math.round(span/9)+1),step=(span-1)/(K-1),nb=bi.length,N=K+nb+6;
  const X=rows.map(i=>{
    const r=Array(N).fill(0),t=(i-first)/step,k=Math.min(K-2,Math.floor(t));
    r[k]=1-(t-k);r[k+1]=t-k;
    bi.forEach((b,j)=>{r[K+j]=i>=b?1:0});
    const w=wdOf(days[i]);
    if(w<6)r[K+nb+w]=1;else for(let j=0;j<6;j++)r[K+nb+j]=-1;
    return r});
  const y=rows.map(i=>Math.log(p[i]));let w=rows.map(()=>1),b;
  for(let it=0;it<4;it++){
    const A=[...Array(N)].map(()=>Array(N).fill(0)),v=Array(N).fill(0);
    X.forEach((r,q)=>{for(let a=0;a<N;a++)if(r[a]){v[a]+=w[q]*r[a]*y[q];for(let c=0;c<N;c++)A[a][c]+=w[q]*r[a]*r[c]}});
    for(let a=0;a<N;a++)A[a][a]+=1e-6;
    b=solve(A,v);
    const res=X.map((r,q)=>y[q]-r.reduce((s,x,a)=>s+x*b[a],0)),sc=1.5*median(res.map(Math.abs))||.01;
    w=res.map(e=>{const u=Math.abs(e)/(3*sc);return u>=1?.02:Math.max(.02,(1-u*u)**2)});
    var resid=res;
  }
  const e=b.slice(K+nb);e.push(-e.reduce((s,v)=>s+v,0));
  // week-by-week view: trend and steps removed, weekday left in
  const clean=rows.map((i,q)=>({ts:days[i],v:resid[q]+e[wdOf(days[i])]}));
  return {e,clean,weeks:Math.floor(rows.length/7)};
}
// Pick days from a 7-value profile, and count in how many past weeks that pair paid.
function pickDays(fit,prior,can=null){ // can: weekdays the player can reach
  const w=prior?.55:1,e=fit.e.map((v,j)=>w*v+(prior?(1-w)*prior[j]:0));
  const ok=[0,1,2,3,4,5,6].filter(j=>!can||can[j]),use=ok.length>1?ok:[0,1,2,3,4,5,6];
  const buy=use.reduce((a,b)=>e[b]<e[a]?b:a),sell=use.reduce((a,b)=>e[b]>e[a]?b:a),wk={};
  for(const c of fit.clean){const k=Math.floor((c.ts/DAY+4-buy)/7);(wk[k]??={})[wdOf(c.ts)]=c.v}
  let n=0,hit=0;
  for(const k in wk){const a=wk[k][buy],b=wk[k][sell];if(a!=null&&b!=null){n++;if(b>a)hit++}}
  const gap=Math.exp(e[sell]-e[buy])-1,r=n?hit/n:0;
  // Trust a pair only if similar items (same item group) show the same lean.
  const agree=prior?prior[sell]-prior[buy]:0;
  const level=n>=4&&r>=.8&&gap>=.06&&agree>=.04?'strong':n>=4&&r>=.7&&gap>=.04&&agree>=.015?'fair':'weak';
  return {e,buy,sell,gap,n,hit,level};
}
// Hour effect: each hour against the 24 hours around it, smoothed over three hours.
function hours(points,shift=()=>0){
  const x=new Map(points.filter(p=>p[2]>0).map(p=>[Math.floor(p[0]/3600),Math.log(p[2])])),b=[...Array(24)].map(()=>[]);
  const ds=new Set();
  for(const [t,v] of x){
    let s=0,n=0;for(let u=t-12;u<t+12;u++)if(x.has(u)){s+=x.get(u);n++}
    if(n>=16){const lt=t+Math.floor(shift(t*3600)); // local hour, so daylight saving changes line up
      b[((lt%24)+24)%24].push({v:v-s/n,d:Math.floor(lt/24)});ds.add(Math.floor(lt/24))}
  }
  if(b.some(a=>a.length<3))return null;
  const r=b.map(a=>median(a.map(o=>o.v))),m=mean(r),e=r.map((_,j)=>(r[(j+23)%24]+r[j]+r[(j+1)%24])/3-m);
  const buy=e.indexOf(Math.min(...e)),sell=e.indexOf(Math.max(...e)),at=h=>{const o={};for(const k of[h+23,h,h+1])for(const q of b[k%24])(o[q.d]??=[]).push(q.v);return o};
  const A=at(buy),B=at(sell);let n=0,hit=0;
  for(const d in A)if(B[d]){n++;if(mean(B[d])>mean(A[d]))hit++}
  const gap=Math.exp(e[sell]-e[buy])-1;
  return {e,buy,sell,gap,n,hit,days:ds.size,level:n>=5&&hit/n>=.8&&gap>=.04?'strong':n>=4&&hit/n>=.65&&gap>=.02?'fair':'weak'};
}
