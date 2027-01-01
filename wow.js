// Finds the game, installs the addon and reads what it saved. Only ever touches the addon's own folder.
const fs=require('fs'),path=require('path'),{execFile}=require('child_process'),lua=require('./lua');
const NAME='AuctionTiming',FLAVOUR='_forever_',is=p=>{try{return fs.statSync(p).isDirectory()}catch{return false}};
// Accepts the World of Warcraft folder, the _forever_ folder, or anything inside it.
function rootFrom(p){for(let q=path.resolve(p||'.'),i=0;i<8;i++){if(path.basename(q).toLowerCase()===FLAVOUR&&is(q))return q;if(is(path.join(q,FLAVOUR)))return path.join(q,FLAVOUR);const u=path.dirname(q);if(u===q)break;q=u}return null}
const reg=()=>new Promise(ok=>{if(process.platform!=='win32')return ok([]);const keys=['HKLM\\SOFTWARE\\WOW6432Node\\Blizzard Entertainment\\World of Warcraft','HKLM\\SOFTWARE\\Blizzard Entertainment\\World of Warcraft'];
  Promise.all(keys.map(k=>new Promise(r=>execFile('reg',['query',k,'/v','InstallPath'],{windowsHide:true,timeout:4000},(e,o)=>r(/REG_SZ\s+(.+)/.exec(o||'')?.[1].trim()))))).then(a=>ok(a.filter(Boolean)))});
async function find(saved){const l=[saved,...await reg()];if(process.platform==='win32')for(const d of 'CDEFGHIJKLMNOPQRSTUVWXYZ')for(const p of ['Program Files (x86)\\World of Warcraft','Program Files\\World of Warcraft','World of Warcraft','Games\\World of Warcraft','Battle.net\\World of Warcraft','Blizzard\\World of Warcraft'])l.push(`${d}:\\${p}`);
  for(const p of l){const r=p&&(is(p)?rootFrom(p):null);if(r)return r}return null}
const addonDir=root=>path.join(root,'Interface','AddOns',NAME);
const version=dir=>{try{return /^## Version:\s*(\S+)/m.exec(fs.readFileSync(path.join(dir,NAME+'.toc'),'utf8'))?.[1]||null}catch{return null}};
function install(root,from){const to=addonDir(root);fs.mkdirSync(to,{recursive:true});
  for(const e of fs.readdirSync(from,{withFileTypes:true})){const a=path.join(from,e.name),b=path.join(to,e.name);
    if(e.isDirectory()){fs.mkdirSync(b,{recursive:true});for(const f of fs.readdirSync(a))fs.writeFileSync(path.join(b,f),fs.readFileSync(path.join(a,f)))}
    else if(e.name!=='AppData.lua'||!fs.existsSync(b))fs.writeFileSync(b,fs.readFileSync(a))}}
function saveFiles(root){const base=path.join(root,'WTF','Account'),o=[];if(!is(base))return o;for(const a of fs.readdirSync(base)){const f=path.join(base,a,'SavedVariables',NAME+'.lua');if(fs.existsSync(f))o.push({account:a,file:f})}return o}
function saves(root){return saveFiles(root).map(s=>{try{const db=lua.parse(fs.readFileSync(s.file,'utf8')).AuctionTimingDB;return db?{account:s.account,mtime:fs.statSync(s.file).mtimeMs,db}:null}catch(e){return {account:s.account,error:e.message}}}).filter(Boolean)}
const stamp=root=>root?saveFiles(root).map(s=>{try{return s.file+fs.statSync(s.file).mtimeMs}catch{return ''}}).join('|'):'';
function writeData(root,d){const dir=addonDir(root);if(!is(dir))throw Error('the addon isn’t installed');const f=path.join(dir,'AppData.lua'),t=f+'.new';fs.writeFileSync(t,lua.dataFile(d));fs.renameSync(t,f)}
module.exports={rootFrom,find,addonDir,version,install,saves,stamp,writeData};
