// node test/update.js "<path to the app>" [folder with a newer build]: presses "Check for updates" against a small server on this computer.
// Checks what the app says when updates can't be reached, when it is up to date and when a download is damaged.
// With a newer build on Windows it then really updates the installed app and its addon.
const {_electron}=require('playwright-core'),fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert'),http=require('http'),crypto=require('crypto'),{execFileSync}=require('child_process');
const exe=path.resolve(process.argv[2]),next=process.argv[3],now=require('../package.json').version,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'at-')),game=path.join(tmp,'World of Warcraft'),toc=path.join(game,'_forever_','Interface','AddOns','AuctionTiming','AuctionTiming.toc');
fs.mkdirSync(path.join(game,'_forever_'),{recursive:true});
const files={},wait=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const f=files[q.url.split('?')[0].slice(1).replace('latest-linux','latest')];r.writeHead(f?200:404,{'content-length':f?f.length:0});r.end(f)});
const yml=(v,b,sum=b)=>Buffer.from(`version: ${v}\nfiles:\n  - url: Setup.exe\n    sha512: ${crypto.createHash('sha512').update(sum).digest('base64')}\n    size: ${b.length}\npath: Setup.exe\nsha512: ${crypto.createHash('sha512').update(sum).digest('base64')}\nreleaseDate: '2027-01-02T00:00:00.000Z'\n`);
let port;const start=async()=>{const app=await _electron.launch({executablePath:exe,args:process.platform==='linux'?['--no-sandbox']:[],timeout:60000,env:{...process.env,AT_DATA:path.join(tmp,'data'),AT_ROOT:game,AT_FEED:`http://127.0.0.1:${port}`}}),win=await app.firstWindow();await win.waitForSelector('#cfu:visible',{timeout:60000});return {app,win}};
(async()=>{
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));port=srv.address().port;let {app,win}=await start();
  const press=async()=>{await win.click('#cfu');await win.waitForFunction(()=>!document.getElementById('cfu').disabled,null,{timeout:60000});return win.textContent('#updt')};
  assert.match(await press(),/private or have moved/);
  files['latest.yml']=yml(now,Buffer.from('x'));assert.equal(await press(),`You have the newest version, ${now}.`);
  files['Setup.exe']=Buffer.from('broken');files['latest.yml']=yml('98.0.0',files['Setup.exe'],Buffer.from('good'));assert.match(await press(),/damaged/);
  srv.close();srv.closeAllConnections();assert.match(await press(),/internet connection/);
  if(next&&process.platform==='win32'){
    await new Promise(r=>srv.listen(port,'127.0.0.1',r));files['Auction-Timing-Setup.exe']=fs.readFileSync(path.join(next,'Auction-Timing-Setup.exe'));files['latest.yml']=fs.readFileSync(path.join(next,'latest.yml'));
    assert(!(await win.evaluate(()=>desktop.install())).error);fs.writeFileSync(toc,fs.readFileSync(toc,'utf8').replace(/(## Version: ).*/,'$10.0.1'));
    const ps=c=>execFileSync('powershell',['-NoProfile','-Command',c]).toString().trim(),ver=()=>{try{return ps(`(Get-Item '${exe}').VersionInfo.ProductVersion`)}catch{return ''}},runs=()=>+ps("@(Get-Process 'Auction Timing' -ErrorAction SilentlyContinue).Count");
    const gone=new Promise(r=>app.process().once('exit',r));await win.click('#cfu');await Promise.race([gone,wait(120000).then(()=>{throw Error('the app did not close to update')})]);
    let k=0;while(!/^99\.0\.0/.test(ver())&&k++<60)await wait(2000);assert.match(ver(),/^99\.0\.0/,'the newer version was not installed');
    k=0;while(!runs()&&k++<30)await wait(1000);assert(runs()>0,'the app did not open again');await wait(3000);ps("Get-Process 'Auction Timing' -ErrorAction SilentlyContinue | Stop-Process -Force");await wait(2000);
    ({app,win}=await start());await win.waitForFunction(()=>/Updated to version 99\.0\.0/.test(document.getElementById('updt').textContent),null,{timeout:20000});assert.match(await win.textContent('#updt'),/addon was updated too/);assert(!/Version: 0\.0\.1/.test(fs.readFileSync(toc,'utf8')));
    console.log('Updated itself from '+now+' to 99.0.0, addon included')}
  await app.close();srv.close();srv.closeAllConnections();console.log('Update button OK on '+process.platform)})().catch(e=>{console.error('FAILED',e);process.exit(1)});
