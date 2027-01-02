// node build.js [output file]: joins the source files next to this script into one page
const fs=require('fs'),path=require('path'),r=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
let h=r('page.html');for(const [k,f] of [['ENGINE','engine.js'],['NEWS','news.js'],['APP','app.js'],['TABLES','tables.js'],['VENDOR','vendor.js'],['OWN','own.js'],['DESK','desk.js'],['PLANS','plans.js'],['COSTS','costs.js'],['LEARN','learn.js'],['FAIRE','faire.js'],['CHECK','check.js']])h=h.replace(`/*${k}*/`,()=>r(f));
h=h.replace('<meta charset','<meta name="at-build" content="'+Math.floor(Date.now()/1000)+'"><meta charset');
const out=process.argv[2]||path.join(__dirname,'..','page','index.html');fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,h);
