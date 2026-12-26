"""Produce self-contained source trees for the two independent builds."""
from pathlib import Path
from weights import build
import sys, shutil,json
target=Path(sys.argv[1]).resolve()
root=Path.cwd()
assert root not in target.parents and target!=root
for edition in ['Standard','Enhanced']:
 pro=edition=='Enhanced'
 dest=target/edition
 dest.mkdir(exist_ok=False,parents=True)
 for p in root.iterdir():
  if p.name in ('assets','vendor','mobile','packaging','tests') and p.is_dir():
   shutil.copytree(p,dest/p.name,ignore=shutil.ignore_patterns('__pycache__','pro-models.js'))
  elif p.is_file() and p.name!='pro-models.js' and (p.suffix in ('.js','.cjs','.css','.json','.html') or p.name in ('QuickStart.txt','CREDITS.txt','standalone.py')):
   shutil.copy2(p,dest/p.name)
 pc=dest/'package.json'
 pkg=json.loads(pc.read_text(encoding='utf8'))
 pkg['productName']='Luma Photos '+edition
 pkg['build']['appId']='studio.luma.localphotos.'+edition.lower()
 pc.write_text(json.dumps(pkg,ensure_ascii=False,indent=2),encoding='utf8')
 for base in (dest,dest/'mobile/Shared'):
  flag=base/'edition.js'
  flag.write_text('const LUMA_PRO = '+str(pro).lower()+';\n'+flag.read_text(encoding='utf8').split(';\n',1)[1],encoding='utf8')
  if pro:
   build(root/'enhanced',base/'pro-models.js')
   shutil.copy2(root/'enhanced/face-api.LICENSE',base/'vendor/face-api.LICENSE')
   with open(base/'CREDITS.txt','a',encoding='utf8') as f:f.write((root/'enhanced/NOTICE.txt').read_text(encoding='utf8'))
  assert (base/'pro-models.js').exists()==pro
 print(edition,dest)
