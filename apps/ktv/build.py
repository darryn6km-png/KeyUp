from pathlib import Path
import gzip,base64
html=Path('index.html').read_text().replace('/*QRLIB*/',Path('qr.js').read_text()).replace('/*APP*/',Path('app.js').read_text()).replace('/*ENGINE*/',Path('engine.js').read_text())
Path('dist.js').write_text(Path('worker.js').read_text().replace('HTML_GZIP',base64.b64encode(gzip.compress(html.encode(),mtime=0)).decode()))
