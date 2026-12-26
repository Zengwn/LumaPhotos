"""Bundle a local single-file version with no remote dependencies."""
from pathlib import Path
from base64 import b64encode
import re,os
from hashlib import sha256
from html.parser import HTMLParser
def encoded(f):
    return b64encode(f.read_bytes()).decode('ascii')
class LocalScripts(HTMLParser):
    """Locate local script elements without rewriting unrelated HTML."""
    def __init__(self, page):
        super().__init__()
        self.page = page
        self.lines = [0] + [m.end() for m in re.finditer('\n', page)]
        self.parts = []
        self.hashes = []
        self.cursor = 0
        self.src = None

    def page_offset(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        if tag != 'script':
            return
        if len(attrs) != 1 or attrs[0][0] != 'src' or not attrs[0][1]:
            raise ValueError('Expected a local script with only a src attribute')
        path = Path(attrs[0][1]).resolve(strict=True)
        if not path.is_relative_to(Path.cwd()) or path.suffix != '.js':
            raise ValueError('Expected a project JavaScript file')
        self.parts.append(self.page[self.cursor:self.page_offset()])
        self.src = path

    def handle_endtag(self, tag):
        if tag != 'script' or self.src is None:
            return
        source = self.src.read_text(encoding='utf-8')
        source = re.sub(r'</(?=script)', lambda _: r'<\/', source, flags=re.I) + '\n'
        digest = b64encode(sha256(source.encode('utf-8')).digest()).decode('ascii')
        self.hashes.append(f"'sha256-{digest}'")
        self.parts.extend(('<script>', source, '</script>'))
        self.cursor = self.page.index('>', self.page_offset()) + 1
        self.src = None

    def bundle(self):
        self.feed(self.page)
        self.close()
        if self.src is not None or not self.hashes:
            raise ValueError('Missing or incomplete script elements')
        self.parts.append(self.page[self.cursor:])
        return ''.join(self.parts).replace("script-src 'self'", "script-src " + ' '.join(self.hashes), 1)

if __name__ == "__main__":
    os.chdir(Path(__file__).resolve().parent)
    s=Path('index.html').read_text(encoding="utf-8").replace('assets/icon.svg','data:image/svg+xml;base64,'+encoded(Path('assets/icon.svg')))
    s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+Path('style.css').read_text(encoding="utf-8")+'</style>')
    s=LocalScripts(s).bundle()
    s+='\n<!--\n'+'\n'.join(Path(f).read_text(encoding="utf-8") for f in ['CREDITS.txt','vendor/exifr.LICENSE','vendor/lucide.LICENSE','vendor/Apache-2.0.txt','vendor/face.LICENSE','vendor/atlas.LICENSE','vendor/heif-js.LICENSE','vendor/heif.LICENSE']).replace('--','—')+'\n-->'
    Path('Luma.html').write_text(s,encoding='utf-8')
