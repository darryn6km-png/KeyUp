import http.server,threading,json,time,os,wave,struct,math
from pathlib import Path
from playwright.sync_api import sync_playwright
rooms={}
class Handler(http.server.BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(Path('index.html').read_text().replace('/*QRLIB*/',Path('qr.js').read_text()).replace('/*APP*/',Path('app.js').read_text()).replace('/*ENGINE*/',Path('engine.js').read_text()).encode())
 def do_POST(self):
  m=json.loads(self.rfile.read(int(self.headers['Content-Length'])));k=m['id'];a=m['action']
  r=rooms.setdefault(k,{})
  if 'value'in m:r[a]=m['value']
  s=r.get({'join':'offer','poll':'answer'}.get(a),'')
  self.send_response(200 if s else 204);self.end_headers();self.wfile.write(s.encode())
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
path=Path('/tmp/library/track');path.mkdir(parents=True,exist_ok=True)
(path/'song.json').write_text(json.dumps(dict(title="Live test",artist="KeyUp",stems={'instrumental':{'path':'instrumental.wav'}},duration_ms=8000)))
(path/'chart.json').write_text(json.dumps(dict(offset_ms=0,lines=[dict(end_ms=8000,tokens=[dict(text='Hello',start_ms=0)])])))
with wave.open(str(path/'instrumental.wav'),'wb')as w:
 w.setparams((1,2,44100,0,'NONE',''));w.writeframes(b''.join(struct.pack('h',int(3000*math.sin(i/30)))for i in range(44100*8)))
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
 def page(width,height):
  x=b.new_page(viewport={'width':width,'height':height});x.set_default_timeout(8000);x.on('pageerror',lambda e:print('ERROR',e));x.goto('http://127.0.0.1:'+str(server.server_port));return x
 tv=page(1440,810);tv.screenshot(path='/tmp/tv.png')
 tv.keyboard.press('ArrowRight');assert tv.locator('#add:focus').count()==1;tv.keyboard.press('ArrowLeft');tv.keyboard.press('Enter');tv.wait_for_timeout(500);print(tv.locator('#sung').inner_text());tv.keyboard.press('Escape')
 def pair(role):
  tv.click('#pair');tv.wait_for_selector('canvas');code=tv.locator('#panel b').inner_text()
  x=page(390,844);x.click('#connect');x.fill('#panel input',code);x.keyboard.press('Enter');x.get_by_text(role).click();tv.wait_for_selector('dialog',state='hidden');return x
 ph=pair('Use as remote');ph.screenshot(path='/tmp/phone.png');ph.get_by_text('晚風',exact=True).click();tv.wait_for_selector('#stage');print(tv.inner_text('#playing'));ph.get_by_text('Play / pause').click();tv.wait_for_timeout(300);assert tv.inner_text('#pause')=='Play';ph.get_by_text('Stop',exact=True).click();tv.wait_for_selector('#stage',state='hidden')
 pc=pair('Share Windows library');print(pc.locator('#folder').count(),pc.url)
 pc.click('#import')
 with pc.expect_file_chooser() as chosen:
  pc.get_by_text('Choose folder',exact=True).click()
 # Chrome's headless picker cannot confirm a directory upload. Supply synthetic browser files.
 import base64
 fixture=[(f.name,base64.b64encode(f.read_bytes()).decode()) for f in path.iterdir()]
 pc.evaluate("""async files=>{
 const data=files.map(([name,value])=>{
   const file=new File([Uint8Array.from(atob(value),c=>c.charCodeAt(0))],name);
   Object.defineProperty(file,'webkitRelativePath',{value:'library/track/'+name}); return file;
 });
 await document.getElementById('folder').onchange({target:{files:data}})
 }""",fixture)
 print(pc.locator('#status').inner_text())
 ph.get_by_text('Live test',exact=True).click();tv.get_by_text("Hello",exact=True).wait_for();print('PASS file and lyrics')
 pc2=page(1440,810)
 pc2.click('#youtube')
 pc2.locator('#panel input[type=file]').set_input_files({'name':'fake.exe','mimeType':'application/octet-stream','buffer':b'not an installer'})
 pc2.get_by_text('Does not match',exact=False).wait_for()
 addr=pc2.get_by_label('KeyUp PC address')
 for bad in ['localhost','10.0.0.1:7800@evil.test','192.168.01.1','8.8.8.8','192.168.0.1:80','192.168.2.9/foo']:
  addr.fill(bad);addr.press('Enter')
  assert addr.is_visible()
 addr.fill('192.168.100.30:7800/r/123456');addr.press('Enter')
 pc2.get_by_text('iPhone QR',exact=True).click()
 pc2.wait_for_selector('canvas')
 iphone=page(390,844)
 iphone.goto(iphone.url+'?home#pc=192.168.100.30:7800/r/123456')
 iphone.get_by_text('Use this PC',exact=True).click()
 iphone.get_by_label('Song or artist').fill('晚風 & Moon')
 targets=[]
 def local(route):
  targets.append(route.request.url)
  route.fulfill(body='Local KeyUp fixture',content_type='text/plain')
 iphone.context.route('http://192.168.100.30:7800/**',local)
 for label in ['Join KeyUp room ↗','Search in KeyUp ↗','Live queue ↗','Windows stage ↗']:
  with iphone.context.expect_page() as dest:
   iphone.get_by_text(label,exact=True).click()
  dest.value.wait_for_load_state()
 assert targets==['http://192.168.100.30:7800/r/123456','http://192.168.100.30:7800/?q=%E6%99%9A%E9%A2%A8+%26+Moon','http://192.168.100.30:7800/queue','http://192.168.100.30:7800/stage'],targets
 print('PASS LAN address, QR, iPhone query, live queue and stage handoff')
