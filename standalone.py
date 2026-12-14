"""Bundle a local single-file version with no remote dependencies."""
from pathlib import Path
from base64 import b64encode
import re,os
os.chdir(Path(__file__).parent)
def encoded(f):
    return b64encode(f.read_bytes()).decode('ascii')
def script(m):
    f=Path(m[1])
    source=f.read_text(encoding="utf-8")
    return '<script>'+source.replace('</script','<\\/script')+'\n</script>'
s=Path('index.html').read_text(encoding="utf-8").replace('assets/icon.svg','data:image/svg+xml;base64,'+encoded(Path('assets/icon.svg')))
s=s.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+Path('style.css').read_text(encoding="utf-8")+'</style>')
s=re.sub(r'<script src="([^"]+)"></script>',script,s)
s+='\n<!--\n'+'\n'.join(Path(f).read_text(encoding="utf-8") for f in ['CREDITS.txt','vendor/exifr.LICENSE','vendor/lucide.LICENSE','vendor/Apache-2.0.txt','vendor/face.LICENSE','vendor/atlas.LICENSE','vendor/heif-js.LICENSE','vendor/heif.LICENSE']).replace('--','—')+'\n-->'
Path('Luma.html').write_text(s,encoding='utf-8')
