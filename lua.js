// Reads the saved-variables files the game writes, and writes the data file the addon loads. Nothing is ever executed.
function parse(src){let i=0;const n=src.length,fail=m=>{throw Error(`${m} at ${i}`)};
  const ws=()=>{for(;;){while(i<n&&/\s/.test(src[i]))i++;if(src.startsWith('--',i)){while(i<n&&src[i]!=='\n')i++}else return}};
  const str=()=>{const q=src[i++];let b=[];for(;;){if(i>=n)fail('unfinished text');let c=src[i++];if(c===q)break;if(c==='\\'){c=src[i++];if(/\d/.test(c)){let d=c;while(d.length<3&&/\d/.test(src[i]))d+=src[i++];b.push(+d);continue}c={n:'\n',t:'\t',r:'\r',a:'\x07',b:'\b',f:'\f',v:'\v'}[c]??c}for(const y of Buffer.from(c))b.push(y)}return Buffer.from(b).toString('utf8')};
  const val=d=>{ws();if(d>40)fail('too deep');const c=src[i];if(c==='"'||c==="'")return str();if(c==='{')return tab(d);
    const m=/^(-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|true|false|nil|-?inf|-?nan(?:\(ind\))?)/.exec(src.slice(i,i+40));if(!m)fail('unexpected text');i+=m[0].length;return m[0]==='true'?true:m[0]==='false'?false:/nil|inf|nan/.test(m[0])?null:+m[0]};
  const tab=d=>{i++;const o=Object.create(null);let k=1;for(;;){ws();if(src[i]==='}'){i++;return o}let key;
      if(src[i]==='['){i++;key=val(d+1);ws();if(src[i++]!==']')fail('expected ]');ws();if(src[i++]!=='=')fail('expected =')}
      else{const m=/^([A-Za-z_]\w*)\s*=/.exec(src.slice(i,i+200));if(m){key=m[1];i+=m[0].length}else key=k++}
      const v=val(d+1);if(v!==null)o[key]=v;ws();if(src[i]===','||src[i]===';')i++;else if(src[i]!=='}')fail('expected , or }')}};
  const out=Object.create(null);for(;;){ws();if(i>=n)return out;const m=/^([A-Za-z_]\w*)\s*=/.exec(src.slice(i,i+200));if(!m)fail('unexpected text');i+=m[0].length;out[m[1]]=val(0)}}
const quote=s=>'"'+String(s).replace(/[\\"]/g,'\\$&').replace(/\r/g,'').replace(/\n/g,'\\n').replace(/\0/g,'')+'"';
function write(v){if(v==null)return 'nil';if(typeof v==='number')return Number.isFinite(v)?String(v):'nil';if(typeof v==='boolean')return String(v);if(typeof v==='string')return quote(v);
  if(Array.isArray(v))return '{'+v.map(write).join(',')+'}';
  return '{'+Object.entries(v).filter(([,x])=>x!=null).map(([k,x])=>`[${/^\d+$/.test(k)?k:quote(k)}]=${write(x)}`).join(',')+'}'}
// Lua 5.1 allows a limited number of constants in one function, so big tables are filled by small functions.
function dataFile(d){const big=['items','recipes'],small=Object.fromEntries(Object.entries(d).filter(([k])=>!big.includes(k)));
  let o='-- Written by the Auction Timing app. Changes made here are lost.\nlocal D = '+write(small)+'\n';
  for(const k of big){o+=`D.${k} = {}\n`;const e=Object.entries(d[k]||{}).filter(([i])=>/^\d+$/.test(i));for(let i=0;i<e.length;i+=500)o+=`do local t = D.${k}; (function()\n`+e.slice(i,i+500).map(([a,b])=>`t[${a}]=${write(b)}`).join('\n')+'\nend)() end\n'}
  return o+'AuctionTimingData = D\n'}
module.exports={parse,write,dataFile};
