const {contextBridge,ipcRenderer:i}=require('electron');
contextBridge.exposeInMainWorld('desktop',{state:()=>i.invoke('state'),install:()=>i.invoke('install'),choose:()=>i.invoke('choose'),update:()=>i.invoke('update'),write:d=>i.invoke('write',d),onState:f=>{i.on('state',(_,s)=>f(s))}});
