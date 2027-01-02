const {app,BrowserWindow,ipcMain,dialog,shell,protocol,net,Menu,session}=require('electron'),path=require('path'),fs=require('fs'),{pathToFileURL}=require('url'),wow=require('./wow');
const HOME='app://auction/',PAGE0=path.join(__dirname,'page','index.html'),ADDON0=path.join(app.isPackaged?process.resourcesPath:__dirname,'addon','AuctionTiming');
let PAGE=PAGE0,ADDON=ADDON0;
if(process.env.AT_DATA)app.setPath('userData',process.env.AT_DATA);
if(!app.requestSingleInstanceLock())app.quit();
app.setAppUserModelId('app.auctiontiming');
protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true}}]);
const CFG=()=>path.join(app.getPath('userData'),'app.json');let cfg={},root=null,win,last='';
const keep=()=>{try{fs.writeFileSync(CFG(),JSON.stringify(cfg))}catch{}};
const state=()=>({app:app.getVersion(),root,addon:root?wow.version(wow.addonDir(root)):null,latest:wow.version(ADDON),saves:root?wow.saves(root):[]});
// An update file replaces the page and the addon files until a newer app is installed.
const buildOf=f=>{try{return +/at-build" content="(\d+)/.exec(fs.readFileSync(f,'utf8').slice(0,2000))?.[1]||0}catch{return 0}},UP=()=>path.join(app.getPath('userData'),'update');
function newest(){const p=path.join(UP(),'page.html');const u=buildOf(p)>buildOf(PAGE0);PAGE=u?p:PAGE0;ADDON=u?path.join(UP(),'AuctionTiming'):ADDON0}
function applyUpdate(file){const bad=Error('That isn’t an Auction Timing update file.');let u;try{u=JSON.parse(fs.readFileSync(file,'utf8'))}catch{throw bad}
  if(u.kind!=='auction-timing-update'||typeof u.page!=='string'||!u.addon?.['AuctionTiming.toc'])throw bad;if(u.build<=buildOf(PAGE))throw Error('You already have this version or a newer one.');
  const d=UP(),a=path.join(d,'AuctionTiming');fs.rmSync(d,{recursive:true,force:true});fs.mkdirSync(path.join(a,'media'),{recursive:true});
  for(const [n,b] of Object.entries(u.addon)){if(!/^(media\/)?\w+\.(lua|toc|tga|ttf|txt)$/.test(n))throw bad;fs.writeFileSync(path.join(a,n),Buffer.from(b,'base64'))}
  fs.copyFileSync(path.join(ADDON0,'AppData.lua'),path.join(a,'AppData.lua'));fs.writeFileSync(path.join(d,'page.html'),u.page);newest()}
const ours=e=>{if(!e.senderFrame?.url.startsWith(HOME))throw Error('blocked')};
const on=(k,f)=>ipcMain.handle(k,async(e,a)=>{ours(e);try{return await f(a)}catch(x){return {error:/EPERM|EACCES/.test(x.code)?'Windows didn’t allow writing to the game folder. Close the game and try again, or run this app once as administrator.':x.message}}});
on('state',state);
on('install',()=>{if(!root)return {error:'Choose your WoW folder first.'};const had=wow.version(wow.addonDir(root));wow.install(root,ADDON);return {state:state(),message:had?'Updated. In the game, type /reload to load it.':'Installed. Start the game, or restart it if it’s already running. Then type /at.'}});
on('choose',async()=>{const r=process.env.AT_PICK?{filePaths:[process.env.AT_PICK]}:await dialog.showOpenDialog(win,{title:'Choose your World of Warcraft folder',properties:['openDirectory'],defaultPath:root||undefined});if(!r.filePaths[0])return {};
  const q=wow.rootFrom(r.filePaths[0]);if(!q)return {error:'There is no _forever_ folder in there. Choose the World of Warcraft folder that WoW: Forever is installed in.'};root=cfg.root=q;keep();last=wow.stamp(root);return {state:state()}});
on('update',async()=>{const r=process.env.AT_UPDATE?{filePaths:[process.env.AT_UPDATE]}:await dialog.showOpenDialog(win,{title:'Choose the update file',properties:['openFile'],filters:[{name:'Auction Timing update',extensions:['json']}]});if(!r.filePaths[0])return {};
  applyUpdate(r.filePaths[0]);setTimeout(()=>win.loadURL(HOME),100);return {ok:1}});
// ---- newer versions of the app ----
// The address is build.publish in package.json. Copies already installed keep the address they were built with.
// Each download is checked against the checksum published next to it. AT_FEED points a test at a server on this computer.
const say=m=>{if(win&&!win.isDestroyed())win.webContents.send('updating',m)};let checking=null,news=null;
function updater(){const {NsisUpdater}=require('electron-updater'),t=process.env.AT_FEED,u=new NsisUpdater(/^http:\/\/127\.0\.0\.1:\d+$/.test(t||'')?{provider:'generic',url:t}:undefined);
  u.autoDownload=false;u.autoInstallOnAppQuit=false;u.disableDifferentialDownload=true;u.disableWebInstaller=true;u.logger=null;u.on('error',()=>{});return u}
const whyNot=x=>x.code==='ERR_CHECKSUM_MISMATCH'?'The download was damaged, so nothing was installed. Try again.'
  :x.statusCode>=400&&x.statusCode<500||x.code==='ERR_UPDATER_CHANNEL_FILE_NOT_FOUND'?'The app can’t open the page its updates are kept on. It may be private or have moved. Your version still works. For a newer one, ask whoever gave you the app.'
  :/^(net::|ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN)/.test(x.message)||/^(ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN)/.test(x.code||'')||x.statusCode>=500?'Couldn’t reach the updates. Check your internet connection and try again.':'The update didn’t work: '+String(x.message).split('\n')[0].slice(0,160);
async function check(){if(!app.isPackaged)return {error:'Updates only work in the installed app.'};
  try{const u=updater();say('Checking for updates…');const r=await u.checkForUpdates();if(!r?.isUpdateAvailable)return {message:`You have the newest version, ${app.getVersion()}.`};
    const v=r.updateInfo.version;u.on('download-progress',p=>say(`Downloading version ${v}, ${Math.floor(p.percent)}%`));say(`Downloading version ${v}…`);await u.downloadUpdate();
    if(process.platform!=='win32')return {message:`Version ${v} is downloaded.`};
    say(`Installing version ${v}. The app closes and opens again by itself.`);cfg.from=app.getVersion();keep();setTimeout(()=>u.quitAndInstall(true,true),1500);return {installing:v}}
  catch(x){return {error:whyNot(x)}}}
on('check',()=>checking??=check().finally(()=>checking=null));
on('news',()=>{const n=news;news=null;return n});
// First start after an update: bring an installed addon along, and say what happened.
function afterUpdate(){if(!cfg.from)return;const was=cfg.from,v=app.getVersion();delete cfg.from;keep();
  if(was===v){news={error:'The update didn’t install, so you still have version '+v+'. Try again.'};return}
  let t='';const a=root&&wow.version(wow.addonDir(root)),b=wow.version(ADDON);
  if(a&&a!==b)try{wow.install(root,ADDON);t=' The addon was updated too. If the game is open, type /reload.'}catch{t=' The addon still needs updating: press “Update the addon” on the Characters tab.'}
  news={message:`Updated to version ${v}.${t}`}}
on('write',d=>{if(!root)return {skipped:1};wow.writeData(root,d);return {ok:1}});
function open(){const b=cfg.size||{};win=new BrowserWindow({width:b.width||1240,height:b.height||900,minWidth:420,minHeight:500,backgroundColor:'#0c5a66',autoHideMenuBar:true,show:false,icon:path.join(__dirname,'icon.png'),title:'Auction Timing',
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:false}});
  win.once('ready-to-show',()=>{if(b.max)win.maximize();win.show()});
  win.on('close',()=>{cfg.size={...win.getNormalBounds(),max:win.isMaximized()};keep()});
  const out=u=>{if(/^https:\/\//.test(u))shell.openExternal(u)};
  win.webContents.setWindowOpenHandler(({url})=>{out(url);return {action:'deny'}});win.webContents.on('will-navigate',(e,u)=>{if(!u.startsWith(HOME)){e.preventDefault();out(u)}});
  win.loadURL(HOME)}
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
app.on('window-all-closed',()=>app.quit());
app.whenReady().then(async()=>{try{cfg=JSON.parse(fs.readFileSync(CFG(),'utf8'))}catch{}
  protocol.handle('app',r=>new URL(r.url).pathname==='/'?net.fetch(pathToFileURL(PAGE).href):new Response('',{status:404}));
  session.defaultSession.setPermissionRequestHandler((w,p,ok)=>ok(['notifications','clipboard-sanitized-write'].includes(p)));
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'App',submenu:[{role:'reload'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{type:'separator'},{role:'quit'}]},{role:'editMenu'}]));
  newest();root=await wow.find(process.env.AT_ROOT||cfg.root);afterUpdate();last=wow.stamp(root);open();
  // The game writes its files on logout and on /reload. Check for that every few seconds.
  setInterval(()=>{const s=wow.stamp(root);if(s!==last){last=s;setTimeout(()=>win&&!win.isDestroyed()&&win.webContents.send('state',state()),600)}},3000)});
