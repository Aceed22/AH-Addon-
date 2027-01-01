// node pack.js out.json: one small file with the page and the addon, loaded in the app with "Load an update file"
const fs=require('fs'),path=require('path'),A=path.join(__dirname,'addon/AuctionTiming'),page=fs.readFileSync(path.join(__dirname,'page/index.html'),'utf8'),addon={};
for(const f of fs.readdirSync(A))if(f!=='media'&&f!=='AppData.lua')addon[f]=fs.readFileSync(path.join(A,f)).toString('base64');for(const f of fs.readdirSync(A+'/media'))addon['media/'+f]=fs.readFileSync(path.join(A,'media',f)).toString('base64');
fs.writeFileSync(process.argv[2],JSON.stringify({kind:'auction-timing-update',build:+/at-build" content="(\d+)/.exec(page)[1],page,addon}));
