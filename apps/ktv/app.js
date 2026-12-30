'use strict';
const $=id=>document.getElementById(id), txt=(id,v)=>$(id).textContent=v, on=(id,f)=>$(id).onclick=f;
const dialog=$('modal'),panel=$('panel'),stage=$('stage'),main=document.querySelector('main');
const el=(tag,label,cb)=>{let e=document.createElement(tag);e.textContent=label;if(cb)e.onclick=cb;return e};
let noteTimer,cleanup;
function note(s){clearTimeout(noteTimer);txt('toast',s);noteTimer=setTimeout(()=>txt('toast',''),3500)}
function pop(title){if(dialog.open)dialog.close();txt('caption',title);panel.replaceChildren();dialog.showModal()}
function closeModal(){cleanup?.();cleanup=null;dialog.close()}
on('close',closeModal);dialog.oncancel=e=>{e.preventDefault();closeModal()};
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const demos=[
['Afterglow',220,[0,7,4,9],['Follow the light','Over the hill','Hold on to the night','Till the sky stands still','Let the last train go','Take the long way home','In the afterglow','We are not alone']],
['晚風',196,[0,5,9,7],['晚風吹過海岸','月光落在手上','你說路還很長','我說慢慢走吧','遠方亮起了燈','照著回家的船','聽見你的歌聲','我就不怕天暗']],
['Blue Hour',246.94,[0,4,5,7],['Turn the radio low','Hear the city breathe','Every open window','Has a tune for me','Blue above the rooftops','Gold upon the street','Every little footstep','Falling on the beat']]];
let songs=demos.map(([title],i)=>({title,id:'d'+i,artist:'KeyUp Studio',duration:32})),selected=songs[0],queue=[],files=new Map(),peers=new Set(),remote=null,source=null,mode='screen',current=null,paused=true,revision=0,loading=false,ctx,node,t0=0,elapsed=0,chart=[],duration=0;
const send=(d,m)=>{if(d?.readyState==='open')d.send(JSON.stringify(m))};
function sync(){for(const d of peers)if(d.role==='remote')send(d,{type:'state',songs:songs.map(({id,title,artist,duration})=>({id,title,artist,duration})),queue,current:current?.id,paused,selected:selected.id})}
function action(op,id=selected.id){
 if(mode==='remote'){send(remote,{type:'control',op,id});return}
 const s=songs.find(x=>x.id===id);if(!s)return;
 if(op==='play'){select(s);play(s)}
 if(op==='add'){if(queue.length>=60)return note('Queue full');queue.push(id);note('Queued • '+s.title)}
 if(op==='pause')toggle();
 if(op==='stop')stop();
 if(op==='restart'&&current)play(current);
 if(op==='next'){const n=queue.shift();if(n)action('play',n);else stop()}
 update();sync()
}
function select(s){selected=s;txt('title',s.title);txt('artist',s.artist+' · '+fmt(s.duration));txt('eyebrow',(s.id.startsWith('d')?'Original demo':'KeyUp library')+' • '+String(songs.indexOf(s)+1).padStart(2,'0'));$('hero').querySelector('svg').style.filter='hue-rotate('+songs.indexOf(s)*72+'deg)'}
function update(){txt('queue','Queue · '+queue.length);txt('pause',paused?'Play':'Pause');txt('device',mode==='remote'?'Phone remote':mode==='source'?'Sharing with TV':peers.size?'Connected · '+peers.size:'Home karaoke');txt('status',source?'Windows library connected':mode==='screen'?'Select a song to start • '+songs.length+' tracks':mode==='remote'?'Connected to screen':'Keep this tab open while sharing')}
function draw(q=''){
 $('list').replaceChildren();
 for(const s of songs.filter(s=>(s.title+' '+s.artist).toLowerCase().includes(q.toLowerCase()))){
  const b=el('button','',()=>{select(s);action('play',s.id)}),pic=el('span',''),info=el('span','');
  b.onfocus=()=>select(s);pic.className='cover';pic.style.filter='hue-rotate('+songs.indexOf(s)*72+'deg)';info.className='info';info.append(el('b',s.title),el('small',s.artist+' · '+fmt(s.duration)));b.append(pic,info);
  if(mode==='remote'){
    const row=el('div',''),plus=el('button','＋',()=>{action('add',s.id);note('Added • '+s.title)});
    plus.setAttribute('aria-label','Queue '+s.title);row.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px';row.append(b,plus);$('list').append(row)
  }else $('list').append(b)
 }
 if(!$('list').children.length)txt('list','No songs found. Try another search.');
 txt('heading',q?'Results • '+q:'Song library');update()
}
on('queue',()=>{pop('Up next');if(!queue.length)panel.append(el('p','Choose a song and press + Queue to add it here.'));
 queue.forEach((id,i)=>{const s=songs.find(s=>s.id===id);if(s)panel.append(el('p',(i+1)+' · '+s.title))});
 if(queue.length)panel.append(el('button','Play next',()=>{closeModal();action('next')}))});
function promptBox(title,label,fn){pop(title);const input=el('input','');input.placeholder=label;input.maxLength=72;const go=()=>{closeModal();fn(input.value.trim())};input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();go()}};panel.append(input,el('button','Continue',go));input.focus()}
on('search',()=>promptBox('Find a song','Title or artist',q=>{draw(q);$('list').querySelector('button')?.focus()}));
for(const [id,op] of Object.entries({play:'play',add:'add',pause:'pause',restart:'restart',skip:'next',back:'stop'}))on(id,()=>action(op));
function audio(){if(!ctx)ctx=new AudioContext();ctx.resume().catch(()=>{})}
function silence(){if(node){node.onended=null;try{node.stop()}catch{}node.disconnect();node=null}}
function stop(){revision++;silence();loading=false;paused=true;current=null;stage.hidden=true;main.hidden=false;$('play').focus();update();sync()}
function demo(i){
 const [,base,roots,lyrics]=demos[i],rate=ctx.sampleRate,buf=ctx.createBuffer(1,rate*32,rate),out=buf.getChannelData(0);
 function tone(at,n,len,vol){let f=2*Math.PI*base*2**(n/12);for(let k=0;k<len*rate;k++){let t=k/rate;out[Math.round(at*rate)+k]+=vol*Math.min(t*45,1)*Math.exp(-4*t/len)*(Math.sin(t*f)+.13*Math.sin(t*f*2))}}
 for(let b=0;b<16;b++){let r=roots[b%4];tone(b*2,r-12,2,.24);tone(b*2+1,r-12,.85,.14);for(let n=0;n<8;n++)tone(b*2+n*.25,r+[0,7,12,7,3,7,12,15][n],.66,n%2?.08:.13)}
 chart=lyrics.map((line,j)=>{const words=i===1?[...line]:line.match(/\S+\s*/g);return {end:(j+1)*4,tokens:words.map((text,k)=>({text,time:j*4+k*3.7/words.length}))}});return buf
}
function lines(raw){return (raw?.lines||[]).filter(l=>!l.background).map(l=>({end:(l.end_ms+(raw.offset_ms||0))/1000,tokens:l.tokens.map(w=>({text:w.text,time:(w.start_ms+(raw.offset_ms||0))/1000}))}))}
async function play(s){
 audio();const rev=++revision;silence();current=s;loading=true;paused=true;elapsed=0;duration=0;chart=[];main.hidden=true;stage.hidden=false;txt('playing',s.title+' · '+s.artist);txt('sung','');txt('words','Loading…');txt('next','');txt('clock','');$('meter').value=0;$('pause').focus();update();sync();
 try{
 let buf;
 if(s.id.startsWith('d'))buf=demo(+s.id.slice(1));
 else{
 const data=files.has(s.id)?await localSong(s.id):await requestFile(s.id);if(rev!==revision)return;
 chart=lines(data.chart);buf=await ctx.decodeAudioData(data.bytes)
 }
 if(rev!==revision)return;loading=false;duration=buf.duration;
 node=ctx.createBufferSource();node.buffer=buf;node.connect(ctx.destination);node.onended=()=>{if(rev===revision)action('next')};t0=ctx.currentTime;node.start();paused=ctx.state!=='running';update();sync()
 }catch(e){if(rev===revision){stop();note('Cannot play • '+e.message)}}
}
async function toggle(){if(!node||loading)return;if(ctx.state==='running')await ctx.suspend();else await ctx.resume();paused=ctx.state!=='running';update();sync()}
setInterval(()=>{if(!current||loading||!node)return;elapsed=Math.max(0,ctx.currentTime-t0);$('meter').value=elapsed/duration;txt('clock',fmt(elapsed)+' / '+fmt(duration));const idx=chart.findIndex(l=>l.end>elapsed),line=chart[idx],words=line?.tokens||[];
 const join=a=>a.map(w=>w.text).join('');txt('sung',join(words.filter(w=>w.time<=elapsed)));txt('words',line?join(words.filter(w=>w.time>elapsed)):'♫');txt('next',idx>=0?join(chart[idx+1]?.tokens||[]):'')
},85);
async function localSong(id){const f=files.get(id);return {chart:f.chart?JSON.parse(await f.chart.text()):null,bytes:await f.audio.arrayBuffer()}}
on('import',()=>{pop('Open a KeyUp library');panel.append(el('p','On your Windows PC, select the KeyUp library folder containing song.json and instrumental.flac. Only prepared tracks are supported. Audio stays on your devices.'),el('button','Choose folder',()=>{closeModal();$('folder').click()}))});
$('folder').onchange=async e=>{
 try{
 const map=new Map([...e.target.files].map(f=>[f.webkitRelativePath,f]));let n=0;
 for(const [path,f] of map){
 if(!path.endsWith('/song.json')||f.size>2000000||songs.length>=150)continue;
 try{const dir=path.slice(0,-9),s=JSON.parse(await f.text()),track=s.stems?.instrumental?.path||'instrumental.flac',a=map.get(dir+track),c=map.get(dir+'chart.json');
 if(!/^[\w.-]+\.(flac|wav|m4a|mp3)$/i.test(track)||!a||a.size>120000000||c?.size>3000000||s.confirmed===false||s.temporary)continue;
 const id='f'+files.size;files.set(id,{audio:a,chart:c});songs.push({id,title:String(s.title||'Untitled').slice(0,80),artist:String(s.artist||'Unknown').slice(0,60),duration:Math.round((+s.duration_ms||0)/1000)});n++
 }catch{}}
 draw();sync();share();note(n?n+' songs added':'No prepared songs found. Select the KeyUp library folder.')
 }catch{note('Could not read folder')}
};
const wait=ms=>new Promise(r=>setTimeout(r,ms)),enc=new TextEncoder(),dec=new TextDecoder();
const rnd=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>x.toString(16).padStart(2,'0')).join('');
async function signal(code,action,description){
 const secret=await crypto.subtle.digest('SHA-256',enc.encode('key:'+code)),key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt','decrypt']);
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode('room:'+code))),x=>x.toString(16).padStart(2,'0')).join('');
 let value;
 if(description){let iv=crypto.getRandomValues(new Uint8Array(12)),data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(description)));value=btoa(String.fromCharCode(...iv,...new Uint8Array(data)))}
 const r=await fetch('/signal',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,id,value})});
 if(!r.ok)throw Error('Pairing expired or unavailable. Create a new code.');if(r.status===204)return null;
 const bytes=Uint8Array.from(atob(await r.text()),c=>c.charCodeAt(0));return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))))
}
async function gather(p,desc){
 await p.setLocalDescription(desc);
 for(let k=0;k<50&&p.iceGatheringState!=='complete';k++)await wait(100);
 return p.localDescription.toJSON()
}
function codeCanvas(url){
 const q=new QR(5,1);q.addData(url);q.make();const can=el('canvas',''),n=q.getModuleCount();can.width=can.height=(n+8)*10;const c=can.getContext('2d');c.fillStyle='white';c.fillRect(0,0,can.width,can.height);c.fillStyle='#0a1020';for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))c.fillRect((j+4)*10,(i+4)*10,10,10);
 return can
}
function qr(code){
 const can=codeCanvas(location.origin+'/#join='+code);
 panel.replaceChildren(can,el('b',code.match(/.{4}/g).join(' ')),el('p','Scan with iPhone Camera, or open '+location.host+' on the PC and choose Join screen. One device per code • 3 minutes.'))
}
async function pair(code){
 const host=!code;let active=true,p;
 if(host){audio();code=rnd()}
 pop(host?'Pair a device':'Connecting to screen');panel.append(el('p','Connecting on your home network…'));
 function fail(message){if(!active)return;active=false;p?.close();panel.replaceChildren(el('p',message));if(!host)panel.append(el('button','Start over',()=>location.reload()))}
 cleanup=()=>{if(active){active=false;p?.close()}};
 try{
 p=new RTCPeerConnection({iceServers:[]});
 const init=d=>{
 d.binaryType='arraybuffer';
 d.onopen=()=>{if(!active)return;active=false;cleanup=null;closeModal();d.peer=p;peers.add(d);if(!host){remote=d;send(d,{type:'hello',role:mode});if(mode==='source')share()}update();note('Connected')};
 d.onclose=()=>{peers.delete(d);if(source===d){source=null;songs=songs.filter(s=>!s.id.startsWith('p'));queue=queue.filter(id=>!id.startsWith('p'));select(songs[0]);draw();sync()}
 if(remote===d){remote=null;location.reload()}update()};
 d.onmessage=e=>receive(d,e.data,host).catch(()=>note('Connection interrupted • pair again'))
 };
 p.onconnectionstatechange=()=>{if(p.connectionState==='failed'){if(active)fail('Cannot connect. Use the same home network and allow local connections.');else p.close()}};
 if(host){
 init(p.createDataChannel('keyup'));const offer=await gather(p,await p.createOffer());if(!active)return;await signal(code,'offer',offer);if(!active)return;qr(code);
 for(let k=0;k<177&&active;k++){await wait(950);if(!active)return;const a=await signal(code,'poll');if(a){await p.setRemoteDescription(a);break}}
 }else{
 p.ondatachannel=e=>init(e.channel);const offer=await signal(code,'join');await p.setRemoteDescription(offer);const a=await gather(p,await p.createAnswer());await signal(code,'answer',a)
 }
 setTimeout(()=>fail('Connection timed out. Use a new code on the same home network.'),15000)
 }catch(e){fail(e.message+' • WebRTC and local network access are required.')}
}
function join(code){
 code=code.toLowerCase().replace(/\s/g,'');if(!/^[a-f0-9]{20}$/.test(code))return note('Enter all 20 characters from the screen');
 pop('Join this screen');
 for(const [m,label] of [['remote','Use as remote'],['source','Share Windows library']])panel.append(el('button',label,()=>{
 closeModal();stop();mode=m;
 $('connect').hidden=$('pair').hidden=true;
 $('import').hidden=m==='remote';if(m==='source'){$('hero').hidden=true;$('queue').hidden=true;$('search').hidden=true}
 const leave=el('button','Disconnect',()=>location.reload());document.querySelector('header nav').append(leave);
 if(m==='remote'){
 const nav=el('nav','');for(const [op,name] of [['pause','Play / pause'],['next','Next'],['stop','Stop']])nav.append(el('button',name,()=>action(op)));$('hero').after(nav)
 }
 pair(code)
 }))
}
function share(){if(mode==='source'&&remote)send(remote,{type:'catalog',songs:songs.filter(s=>files.has(s.id))})}
let pending,transfer;
function requestFile(id){
 if(!source)throw Error('Connect the PC first');
 if(pending)pending.reject(Error('Cancelled'));
 return new Promise((resolve,reject)=>{const token=rnd();pending={token,resolve,reject,parts:[],size:0};send(source,{type:'get',id:id.slice(1),token});setTimeout(()=>{if(pending?.token===token){pending=null;reject(Error('PC transfer timed out'))}},90000)})
}
async function receive(d,raw,host){
 if(typeof raw!=='string'){
 if(host&&d===source&&pending&&pending.token===transfer){
 pending.size+=raw.byteLength;if(pending.size>124000000){pending.reject(Error('File too large'));pending=null;return}pending.parts.push(raw)
 }return
 }
 const m=JSON.parse(raw);
 if(host){
 if(m.type==='hello'&&!d.role){d.role=m.role==='source'?'source':'remote';sync()}
 if(d.role==='remote'&&m.type==='control'&&['play','pause','add','next','stop','restart'].includes(m.op))action(m.op,m.id);
 if(d.role==='source'&&m.type==='catalog'&&(!source||source===d)){
 source=d;songs=songs.filter(s=>!s.id.startsWith('p')).concat(m.songs.slice(0,150).filter(s=>/^f\d+$/.test(s.id)).map(s=>({...s,id:'p'+s.id})));draw();sync()
 }
 if(d===source&&m.type==='start')transfer=m.token;
 if(d===source&&m.type==='end'&&pending?.token===m.token&&pending){
 const job=pending;pending=null;const all=await new Blob(job.parts).arrayBuffer();
 try{job.resolve({chart:JSON.parse(dec.decode(all.slice(0,m.split))),bytes:all.slice(m.split)})}catch{job.reject(Error('Invalid song data'))}
 }
 }else if(mode==='source'&&m.type==='get'&&files.has(m.id)){
 const {bytes,chart}=await localSong(m.id),info=enc.encode(JSON.stringify(chart)),token=m.token;
 d.sending=token;send(d,{type:'start',token});
 for(const data of [info,new Uint8Array(bytes)])for(let i=0;i<data.length;i+=16384){
 while(d.bufferedAmount>524288&&d.readyState==='open')await wait(12);
 if(d.sending!==token||d.readyState!=='open')return;d.send(data.subarray(i,i+16384))
 }send(d,{type:'end',token,split:info.length})
 }else if(mode==='remote'&&m.type==='state'){
 const changed=JSON.stringify(m.songs)!==JSON.stringify(songs);
 songs=m.songs;queue=m.queue;current=null;
 if(changed||!$('list').querySelector('[aria-label]')){select(songs.find(s=>s.id===selected.id)||songs[0]);draw()}
 update();const playing=songs.find(s=>s.id===m.current);txt('status',playing?(m.paused?'Paused • ':'Playing • ')+playing.title:'Connected to screen');
 txt('play','▶　Play on TV')
 }
}
on('pair',()=>pair());on('stagePair',()=>pair());on('connect',()=>promptBox('Join screen','Enter pairing code',join));
document.addEventListener('keydown',e=>{
 if(e.target.tagName==='INPUT')return;
 if(['Escape','Backspace','BrowserBack'].includes(e.key)){if(dialog.open){e.preventDefault();closeModal()}else if(current){e.preventDefault();stop()}return}
 if(['MediaPlayPause','MediaPlay','Pause'].includes(e.key)){e.preventDefault();action('pause');return}
 const scope=dialog.open?dialog:stage.hidden?main:stage,buttons=[...scope.querySelectorAll('button,input')].filter(b=>b.getClientRects().length&&!b.disabled);
 if(['Select','OK'].includes(e.key)){e.preventDefault();document.activeElement.click();return}
 if(!e.key.startsWith('Arrow'))return;e.preventDefault();
 const a=document.activeElement;if(!buttons.includes(a)){buttons[0]?.focus();return}
 const pos=b=>{const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]},[x,y]=pos(a);
 let best,score=Infinity;
 for(const b of buttons){const [cx,cy]=pos(b),dx=cx-x,dy=cy-y;const [along,across]={ArrowRight:[dx,dy],ArrowLeft:[-dx,dy],ArrowUp:[-dy,dx],ArrowDown:[dy,dx]}[e.key];if(along<6)continue;
 const s=along+Math.abs(across)*2.7;if(s<score){score=s;best=b}}
 best?.focus()
});
draw();$('play').focus({preventScroll:true});
if(location.hash.startsWith('#join=')){const code=location.hash.slice(6);history.replaceState(null,'','/');join(code)}
