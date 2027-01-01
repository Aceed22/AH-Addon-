// node test/smoke.js "<path to Auction Timing.exe>": starts the built app with a made-up game folder,
// checks the page opens, installs the addon, and reads back a saved character. Doesn't need live prices.
const {_electron}=require('playwright-core'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert');
const exe=path.resolve(process.argv[2]),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'at-')),game=path.join(tmp,'World of Warcraft'),root=path.join(game,'_forever_');
const sv=path.join(root,'WTF','Account','123#1','SavedVariables'),addon=path.join(root,'Interface','AddOns','AuctionTiming');
fs.mkdirSync(sv,{recursive:true});
fs.writeFileSync(path.join(sv,'AuctionTiming.lua'),`AuctionTimingDB = {\r\n["v"] = 1,\r\n["chars"] = {\r\n["Testchar-R"] = { ["name"]="Testchar", ["realm"]="Realm 12", ["faction"]="Alliance", ["class"]="MAGE", ["level"]=60, ["seen"]=${Math.floor(Date.now()/1000)}, ["profs"]={}, ["cd"]={}, ["bags"]={} },\r\n},\r\n}\r\n`);
let app,win;
(async()=>{
  app=await _electron.launch({executablePath:exe,args:process.platform==='linux'?['--no-sandbox']:[],timeout:60000,env:{...process.env,AT_DATA:path.join(tmp,'data'),AT_ROOT:game}});
  win=await app.firstWindow();const errors=[];win.on('pageerror',e=>errors.push(e.message));
  await win.waitForSelector('[data-t=chars]',{timeout:60000});
  const shown=()=>app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isVisible());
  for(let i=0;i<40&&!await shown();i++)await win.waitForTimeout(500);
  assert(await shown(),'the window never appeared');
  const s=await win.evaluate(()=>window.desktop.state());
  assert.equal(path.resolve(s.root),root);assert(s.latest,'the packaged app has no addon in it');
  assert.equal(s.saves[0]?.db?.chars?.['Testchar-R']?.name,'Testchar','the saved character was not read');
  const r=await win.evaluate(()=>window.desktop.install());assert(!r.error,r.error);
  for(const f of fs.readdirSync(path.join(__dirname,'..','addon','AuctionTiming'),{recursive:true}))assert(fs.existsSync(path.join(addon,f)),'not installed: '+f);
  assert.equal(r.state.addon,s.latest);
  await win.waitForTimeout(3000);await win.screenshot({path:'smoke.png'});
  assert.deepEqual(errors,[]);
  console.log(`OK: app started on ${process.platform}, addon ${s.latest} installed, saved character read`);
  await app.close()})().catch(async e=>{console.error('FAILED',e.message);try{await win?.screenshot({path:'smoke.png'})}catch{}try{app?.process().kill()}catch{}process.exit(1)});
