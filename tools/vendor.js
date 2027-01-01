// Rebuilds src/vendor.js: what a vendor pays for each item, which sets the auction deposit.
// node tools/vendor.js data.json   (data/json/data.json from the npm package wow-classic-items, MIT licence)
// Only items the price source lists are kept. The addon reads the real prices in the game, and those win.
const fs=require('fs'),path=require('path');
(async()=>{const d=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),on=new Set();
  const r=await fetch('https://umbralmarket.com/api/forever/v1/items?region=us&set=A&faction=alliance');if(!r.ok)throw Error('prices: '+r.status);
  const I=await r.json(),f=Object.fromEntries(I.fields.map((n,i)=>[n,i]));for(const q of I.rows)if(!q[f.bkey])on.add(q[f.id]);
  const o=d.filter(i=>on.has(i.itemId)&&i.sellPrice>0).sort((a,b)=>a.itemId-b.itemId).map(i=>i.itemId+':'+i.sellPrice);
  const lines=[];for(let i=0;i<o.length;i+=20)lines.push(o.slice(i,i+20).join(','));
  fs.writeFileSync(path.join(__dirname,'..','src','vendor.js'),`// Made by tools/vendor.js. Classic vendor prices in copper, by item, from the npm package wow-classic-items (MIT).\nconst VENDOR={\n${lines.join(',\n')}};\n`);console.log(o.length)})();
