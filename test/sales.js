// Checks the sales count on made-up auctions: node test/sales.js
const assert=require('assert'),{rows,compare,step,summary}=require('../tools/sales.js'),H=3600;
const g=(id,item,n,p,left='VERY_LONG')=>[id,item,n,p,left,1],u=(...a)=>{const r=g(...a);r[5]=0;return r};
const count=(was,now,gap=H)=>{const c=compare(was,now,gap),d=compare(now,now,H,c.later).sum;for(const [i,v] of c.sum){const w=d.get(i)||[0,0,0];d.set(i,w.map((n,k)=>n+v[k]))}return d.get(1)||[0,0,0]};
assert.deepEqual(count([g(1,1,20,100)],[g(1,1,5,100)]),[15,0,0],'a smaller stack');
assert.deepEqual(count([g(1,1,20,100),g(2,1,5,120)],[g(2,1,5,120)]),[0,20,0],'the cheapest is gone');
assert.deepEqual(count([g(1,1,20,100),g(2,1,5,90)],[g(2,1,5,90)]),[0,0,20],'a dearer one is gone: cancelled');
assert.deepEqual(count([g(1,1,20,100)],[g(3,1,20,95)]),[0,0,20],'relisted cheaper');
assert.deepEqual(count([g(1,1,20,100)],[g(3,1,20,150)]),[0,20,0],'a dearer new one is no relisting');
assert.deepEqual(count([g(1,1,20,100,'MEDIUM')],[]),[0,0,0],'may have run out');
assert.deepEqual(count([g(1,1,20,100,'LONG')],[],2.5*H),[0,0,0],'may have run out in a long gap');
assert.deepEqual(count([u(1,1,1,100),u(2,1,1,90)],[u(2,1,1,90)]),[0,1,0],'gear has no fixed order');
// gone and back under the same id is a broken scan
{const a=[g(1,1,20,100),g(9,2,1000,5)];let s=step({},H*1000,a);s=step(s,H*1001,[a[1]]);s=step(s,H*1002,a);s=step(s,H*1003,a);assert.deepEqual(summary(s).items,{});assert.equal(summary(s).hours,3)}
// half the house missing is left out, and the next look is compared with the last good one
{const a=[g(1,1,100,100),g(9,2,100,5)];let s=step({},H*1000,a);s=step(s,H*1001,[g(9,2,100,5)]);assert.equal(s.broken,1);s=step(s,H*1002,[g(1,1,90,100),a[1]]);const o=summary(s);assert.equal(o.hours,2);assert.deepEqual(o.items[1],[120,120]);assert.equal(step(s,H*1002,a),null,'nothing new')}
// a long silence isn't counted, old days go, and weekdays come after two weeks
{const a=n=>[g(1,1,n,100),g(9,2,9e5,5)];let s=step({},0+H,a(9e5)),n=9e5;s=step(s,H*10,a(5));assert.equal(summary(s).hours,0);s=step({},H,a(n));for(let i=2;i<24*40;i++)s=step(s,i*H,a(n-=i%24===5?24:0));const o=summary(s);assert(Object.keys(s.days).length<=29);assert(Math.abs(o.items[1][0]-24)<1.5);assert.equal(o.items[1][2].length,7)}
assert.deepEqual(rows({auctions:[{id:1,item:{id:5},buyout:300,quantity:3,time_left:'LONG'},{id:2,item:{id:5},bid:3,quantity:1,time_left:'LONG'}]},{auctions:[{id:3,item:{id:6},quantity:7,unit_price:9,time_left:'SHORT'}]}),[[1,5,3,100,'LONG',0],[3,6,7,9,'SHORT',1]]);
console.log('sales count ok');
