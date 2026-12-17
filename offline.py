"""Run after editing the site, before publishing to GitHub Pages."""
from pathlib import Path
import hashlib,json
paths=['index.html','flutter_bootstrap.js','main.dart.js','canvaskit/canvaskit.js','canvaskit/canvaskit.wasm','manifest.json','favicon.png','version.json']
for folder in ['icons','assets','canvaskit/chromium']:
    paths.extend(sorted(str(p) for p in Path(folder).rglob('*') if p.is_file() and not p.name.endswith('.symbols') and not p.name.startswith('.')))
def priority(p):
    if not p.startswith('assets/'): return 0
    if '/art/' in p: return 2
    if any(x in p for x in ['/food/','/badges','/seasonal/']): return 3
    return 1
files={p:[Path(p).stat().st_size,hashlib.sha256(Path(p).read_bytes()).hexdigest()] for p in sorted(paths,key=priority)}
# Flutter's pinned fallback font. Download direct from the original host at runtime.
files['https://fonts.gstatic.com/s/roboto/v32/KFOmCnqEu92Fr1Me4GZLCzYlKw.woff2']=[63464,'35b02ca266b79eb4996590f15817425a1ce9ebf48f84471843233ff614656bf2']
body='const library='+json.dumps(files,separators=(',',':'))+';\n'
Path('library.js').write_text(body)
rev=hashlib.sha256(body.encode()).hexdigest()[:12]
p=Path('pocket.js')
s=p.read_text().split('// Offline revision\n')[-1]
p.write_text("const revision='"+rev+"';\n// Offline revision\n"+s)
print(rev,len(files),sum(x[0] for x in files.values()))
