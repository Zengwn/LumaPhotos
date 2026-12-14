"""Run with Python 3 and Pandoc. Inline both guides, screenshots and local links."""
from pathlib import Path
import subprocess,html,sys,re,base64,mimetypes,posixpath
root=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'LumaPhotos-README-Preview.html'
files=['README.md','README.zh-CN.md','docs/desktop.md','docs/desktop.zh-CN.md',
       'mobile/README.md','mobile/README.zh-CN.md','packaging/README.md',
       'SHA256SUMS.txt','mobile/SHA256SUMS.txt','CREDITS.txt','mobile/Shared/CREDITS.txt']
def data(name):
 f=root/name
 return 'data:'+mimetypes.guess_type(name)[0]+';base64,'+base64.b64encode(f.read_bytes()).decode('ascii')
def local(match):
 attr,url=match.groups()
 if url.startswith(('https://','http://','mailto:','#')):return match.group()
 target=posixpath.normpath(posixpath.join(posixpath.dirname(name),html.unescape(url)))
 assert (root/target).is_file(),target
 if attr=='src':return 'src="'+data(target)+'"'
 if target not in files:files.append(target)
 return 'href="#p'+str(files.index(target))+'"'
sections=[]
for i,name in enumerate(files):
 lang='zh-CN' if 'zh-CN' in name or name=='packaging/README.md' else 'en'
 if name.endswith('.md'):
  body=subprocess.check_output(['pandoc','-f','gfm','-t','html5','--wrap=none','--no-highlight',str(root/name)],text=True)
  body=re.sub(r'(src|href)="([^"]+)"',local,body)
 elif name.endswith('.txt'):
  body='<h1>'+html.escape(name)+'</h1><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+html.escape((root/name).read_text())+'</pre>'
 else:
  body='<img src="'+data(name)+'" alt="'+html.escape(Path(name).stem)+'">'
 if i>1:body='<p><a href="#p0">← Luma Photos</a> · <a href="#p1">中文首页</a></p>'+body
 cls=' class="home"' if i==0 else ''
 sections.append(f'<section id="p{i}" lang="{lang}"{cls}>'+body+'</section>')
doc='''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Luma Photos 1.0.1 · README</title><style>'''+(root/'tools/preview.css').read_text()+'''</style></head>
<body><main class="markdown-body">'''+''.join(sections[1:])+sections[0]+'</main></body></html>'
assert all(link in doc for link in ['1960','EXIF','Empty Trash','清空回收站','永久删除原件和副本'])
assert all('id="'+key+'"' in doc for key in re.findall('href="#([^"]+)"',doc))
assert 'src="http' not in doc
out.write_text(doc,encoding='utf-8')
print(out,len(sections),'sections',doc.count('<img '),'images')
