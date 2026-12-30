// YouTube requests use KeyUp's own room membership and online-import permissions.
// Never proxy the desktop's loopback privileges or store its PIN in the Worker.
const savedKey='keyup.lan.v1';
function engineAddr(value){
 const match=/^(?:http:\/\/)?((?:\d{1,3}\.){3}\d{1,3})(?::([1-9]\d{0,4}))?\/?$/i.exec(value.trim());
 if(!match)return '';
 const ip=match[1].split('.').map(Number),port=Number(match[2]||7800);
 if(ip.join('.')!==match[1]||ip.some(v=>v>255)||port>65535||port<1024)return '';
 if(!(ip[0]===10||ip[0]===192&&ip[1]===168||ip[0]===172&&ip[1]>=16&&ip[1]<=31))return '';
 return match[1]+':'+port
}
function getEngine(){try{return engineAddr(localStorage.getItem(savedKey)||'')}catch{return ''}}
function saveEngine(a){try{if(a)localStorage.setItem(savedKey,a);else localStorage.removeItem(savedKey)}catch{}}
function engineLink(addr,path,query){
 const a=engineAddr(addr);
 if(!a||!['/','/stage','/queue'].includes(path))throw Error('Check the KeyUp address');
 const u=new URL('http://'+a+path);
 if(query)u.searchParams.set('q',query.trim().slice(0,200));
 return u.href
}
function engineField(label,placeholder){
 const x=el('input','');x.placeholder=placeholder;x.setAttribute('aria-label',label);x.autocomplete='off';x.spellcheck=false;return x
}
function engineStart(){
 const a=getEngine();if(a)return engineHome(a);
 pop('YouTube with KeyUp');
 const setup=el('p','On the Windows PC, start KeyUp in Living Room mode. Enable local network access and online imports. Enter the PC address from KeyUp’s network settings.');
 const address=engineField('KeyUp PC address','192.168.1.20:7800');
 const hint=el('p','Use the same trusted Wi-Fi. The PC address is saved only in this browser.');
 function proceed(){
 const value=engineAddr(address.value);
 if(!value){hint.textContent='Enter a private IPv4 address and the KeyUp port. No passwords, paths or public domains.';address.focus();return}
 saveEngine(value);engineHome(value)
 }
 address.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();proceed()}};
 const ready=el('button','Continue',proceed);ready.className='primary';
 const release=el('a','Official Windows release ↗');release.href='https://github.com/owenliu0924/KeyUp/releases/tag/v0.3.4';release.rel='noopener noreferrer';release.target='_blank';release.className='mint';
 const picker=el('input','');picker.type='file';picker.accept='.exe';picker.hidden=true;
 const result=el('p','');result.setAttribute('role','status');
 picker.onchange=async()=>{
  const file=picker.files[0];if(!file)return;
  if(file.size>60000000){result.textContent='Unexpected file size. Do not open it.';return}
  result.textContent='Checking locally…';
  try{
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
   result.textContent=digest==='afe7cdfd5408fe73c1fe58288d1f74dd61e1d3477db5d73c94e10ef137ff9175'?'Matches the official v0.3.4 x64 installer. It is unsigned. A match only confirms file integrity.':'Does not match the published 0.3.4 x64 installer. Do not run this file.';
  }catch{result.textContent='Could not verify the file.'}
 };
 const check=el('button','Verify installer',()=>picker.click());check.className='compact';
 panel.append(setup,address,hint,ready,el('br',''),release,check,picker,result)
}
function engineHome(addr,verify=false){
 if(!engineAddr(addr))return engineStart();
 pop(verify?'Confirm your Windows PC':'YouTube requests');
 const label=el('p','KeyUp • '+addr);label.className='mint';
 if(verify){
 panel.append(label,el('p','Only continue if this matches the address shown by KeyUp on your own PC. Use trusted home Wi-Fi. The local KeyUp page uses HTTP.'),el('button','Use this PC',()=>{saveEngine(addr);engineHome(addr)}));return
 }
 const q=engineField('Song or artist','Song, artist or YouTube link');q.maxLength=200;q.type='search';
 function open(path,query){window.open(engineLink(addr,path,query),'_blank','noopener,noreferrer')}
 const submit=()=>open('/',q.value);
 q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit()}};
 const search=el('button','Search in KeyUp ↗',submit);search.className='primary';
 panel.append(label,q,search,el('p','Select a YouTube result in KeyUp to queue it on the Windows stage. This queue is separate from the web demos. Use only authorised media.'),el('button','Windows stage ↗',()=>open('/stage')),el('button','Live queue ↗',()=>open('/queue')),el('button','iPhone QR',()=>{
 pop('Scan with your iPhone');panel.append(codeCanvas(location.origin+'/#pc='+addr),el('b',addr),el('p','Use the same home Wi-Fi. Confirm the address on your iPhone to search and request songs.'),el('button','Back',()=>engineHome(addr)))
 }),el('button','Forget PC',()=>{saveEngine('');engineStart()}))
}
on('youtube',engineStart);
if(location.hash.startsWith('#pc=')){
 const addr=engineAddr(location.hash.slice(4));history.replaceState(null,'','/');
 if(addr)engineHome(addr,true);else note('Invalid PC address')
}else if(location.hash==='#youtube')engineStart()
