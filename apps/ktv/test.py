import http.server,threading,json,time,os,wave,struct,math
from pathlib import Path
from playwright.sync_api import sync_playwright
rooms={}
class Handler(http.server.BaseHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(Path('index.html').read_text().replace('/*QRLIB*/',Path('qr.js').read_text()).replace('/*APP*/',Path('app.js').read_text()).encode())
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
