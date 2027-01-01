// Starts the packaged app against a made-up game folder and checks the whole round trip:
// find the game, install the addon, read two characters, combine their cooldowns, write the plan.
// node test/app.js [path to the app]   (without a path it runs the source with Electron)
const {_electron}=require('playwright-core'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert');
const T=fs.mkdtempSync(path.join(os.tmpdir(),'at-')),WOW=path.join(T,'World of Warcraft'),W=path.join(WOW,'_forever_'),AD=path.join(W,'Interface','AddOns','AuctionTiming'),SV=path.join(W,'WTF','Account','123#1','SavedVariables');
const exe=process.argv[2],API='https://umbralmarket.com/api/forever/v1/recipes';
function save(R){const now=Math.floor(Date.now()/1000),sp=n=>R.find(r=>r.name===n).spell,A=sp('Transmute: Arcanite'),F=sp('Flask of Distilled Wisdom');
  const ch=(n,l,cd,bags)=>`["${n}-R"] = { ["name"]="${n}", ["realm"]="Realm 12", ["faction"]="Alliance", ["class"]="MAGE", ["level"]=60, ["seen"]=${now}, ["profs"]={["alchemy"]={["name"]="Alchemy",["skill"]=300,["n"]=${l.length},["recipes"]={${l.map(x=>`[${x}] = true`)}}}}, ["cd"]={${cd}}, ["bags"]={${bags}} },\n`;
  fs.mkdirSync(SV,{recursive:true});fs.writeFileSync(path.join(SV,'AuctionTiming.lua'),`\nAuctionTimingDB = {\n["v"] = 1,\n["chars"] = {\n${ch('Brewina',[A,F],`[${A}]=0`,'[13463]=40')}${ch('Leafalt',[A],`[${A}]=0`,'')}},\n}\n`)}
(async()=>{fs.mkdirSync(W,{recursive:true});let R=null;try{const r=await fetch(API);if(r.ok)R=(await r.json()).recipes}catch{}if(R)save(R);
  const px=process.env.HTTPS_PROXY?['--proxy-server='+process.env.HTTPS_PROXY]:[],lin=process.platform==='linux'?['--no-sandbox']:[];
  const a=await _electron.launch({executablePath:exe||require('electron'),args:[...(exe?[]:[path.join(__dirname,'..')]),...lin,...px],env:{...process.env,AT_DATA:path.join(T,'data'),AT_ROOT:WOW}}),errs=[];
  const p=await a.firstWindow();p.on('pageerror',e=>errs.push(e.message));assert.equal(await p.innerText('h1'),'Auction house timing');await p.waitForLoadState('domcontentloaded');assert.deepEqual(await p.evaluate(()=>[S.region,S.set,S.faction]),['us','A','alliance'],'default auction house');
  const st=await p.evaluate(()=>desktop.state());assert(st.root.endsWith('_forever_'),'finds the game folder');assert.equal(st.addon,null);assert(st.latest,'addon is packed with the app');
  if(!R){console.log('Price service not reachable from here: checked start-up only');await a.close();return}
  await p.waitForSelector('#w',{timeout:60000});await p.click('[data-t=chars]');await p.click('#ai');await p.waitForFunction(()=>/Installed\./.test(document.getElementById('am').textContent));assert(fs.existsSync(path.join(AD,'media','Title.ttf')),'addon files copied');
  const cap=await p.evaluate(()=>{const u=()=>craftCands().find(c=>/Arcanite/.test(c.P.r.name))?.cap,x=u();cc.off[CH.find(c=>c.name==='Leafalt').key]=1;resetPlans();const y=u();cc.off={};resetPlans();return [x,y]});assert.deepEqual(cap,[6,3],'two alchemists make twice the bars');
  const ln=await p.evaluate(()=>{const r=n=>RC.recipes.find(q=>q.name===n),A=r('Transmute: Arcanite'),T=r('Flask of the Titans');return {a:learners(A).now.length,t:learners(T).now.map(c=>c.name),c:learnCost(A),n:learnRank().rows.some(o=>who(o.r).length&&!o.P.cool)}});
  assert.equal(ln.a,0,'both know it already');assert.deepEqual(ln.t,['Brewina','Leafalt'],'both could learn it');assert(ln.c.c>0&&ln.c.c<=50000,'never dearer than the vendor');assert.equal(ln.n,false,'nothing already known');
  await p.click('[data-t=learn]');await p.waitForSelector('#lb .cap');await p.click('[data-t=plan]');await p.fill('#pg','800');await p.click('#pb');await p.waitForFunction(()=>!/Working/.test(document.getElementById('pc').innerText),null,{timeout:60000});await p.click('[data-pt=craft]');await p.click('#up');
  await p.waitForFunction(()=>/Sent/.test(document.getElementById('um')?.textContent),null,{timeout:60000});assert(/Written by the Auction Timing app/.test(fs.readFileSync(path.join(AD,'AppData.lua'),'utf8')),'plan written for the game');
  const f=path.join(SV,'AuctionTiming.lua');fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace('["name"]="Leafalt"','["name"]="Newname"'));await p.waitForFunction(()=>CH.some(c=>c.name==='Newname'),null,{timeout:20000});
  if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});await a.close();assert.deepEqual(errs,[]);console.log('App OK on '+process.platform)})().catch(e=>{console.error('FAILED',e);process.exit(1)});
