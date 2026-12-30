// KeyUp TV. D1 handles short-lived encrypted WebRTC signalling only.
const headers = {'cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff','content-security-policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; img-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
export default {
 async fetch(req,env,ctx){
  const u = new URL(req.url);
  if(u.pathname==='/')return new Response(new Blob([Uint8Array.from(atob('HTML_GZIP'),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip')),{headers:{...headers,'content-type':'text/html; charset=utf-8'}});
  const fail=status=>new Response(null,{status,headers});
  if(u.pathname!='/signal')return fail(404);
  if(req.method!=='POST'||req.headers.get('origin')!==u.origin||req.headers.get('content-type')!=='application/json')return fail(403);
  if(+req.headers.get('content-length')>24000)return fail(413);
  let msg;try{msg=await req.json()}catch{return fail(400)}
  const {id,action,value}=msg||{},db=env.ROOMS,now=Date.now();
  if(!/^[a-f0-9]{64}$/.test(id)||typeof id!=='string')return fail(400);
  if(action==='offer'||action==='answer'){
   if(typeof value!=='string'||!/^[A-Za-z0-9+/=]{60,22000}$/.test(value))return fail(400);
   if(action==='offer')ctx.waitUntil(db.prepare('DELETE FROM rooms WHERE expires<=?').bind(now).run());
   const r=action==='offer'?await db.prepare("INSERT OR IGNORE INTO rooms(id,expires,catalog) VALUES(?,?,?)").bind(id,now+180000,value).run():
    await db.prepare("UPDATE rooms SET commands=?,seq=1 WHERE id=? AND expires>? AND seq=0").bind(value,id,now).run();
   return fail(r.meta.changes?204:409);
  }
  if(!['join','poll'].includes(action))return fail(400);
  const r=await db.prepare("SELECT catalog,seq,commands FROM rooms WHERE id=? AND expires>?").bind(id,now).first();
  if(!r)return fail(404);
  if(action==='poll'&&!r.seq)return fail(204);
  return new Response(action==='join'?r.catalog:r.commands,{headers});
 }
}
