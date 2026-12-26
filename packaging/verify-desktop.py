import sys,zipfile,tarfile,hashlib,json,struct,plistlib
from pathlib import Path
out=Path(sys.argv[1])
for edition in ('Base','Pro'):
 data=(out/(edition+'.asar')).read_bytes()
 _,offset,_,sz=struct.unpack_from('<4I',data)
 raw=data[16:16+sz]
 header=json.loads(raw)
 digest=hashlib.sha256(raw).hexdigest()
 def check(folder):
  for file,obj in folder.items():
   if 'files' in obj:check(obj['files']);continue
   start=8+offset+int(obj['offset'])
   body=data[start:start+obj['size']]
   assert hashlib.sha256(body).hexdigest()==obj['integrity']['hash']
   if file=='edition.js':assert (b'LUMA_PRO = true' in body)==(edition=='Pro')
 check(header['files'])
 assert ('pro-models.js' in header['files'])==(edition=='Pro')
 root=("Luma Photos Pro" if edition=="Pro" else "Luma Photos")+"/"
 for platform in sys.argv[2:]:
  p=next(out.glob('LumaPhotos'+('-Pro' if edition=='Pro' else '')+'-1.1.0-'+platform+'*'))
  if platform=='Linux':
   with tarfile.open(p,'r|gz') as t:
    seen=set()
    for f in t:
     if f.name==root+'resources/app.asar':
      assert t.extractfile(f).read()==data;seen.add('asar')
     if f.name==root+'luma-local-photos':
      assert f.mode&0o100;seen.add('exe')
    assert len(seen)==2
  else:
   with zipfile.ZipFile(p) as z:
    assert z.testzip() is None
    if platform=='Windows':
     assert z.read(root+'resources/app.asar')==data
     exe=z.read(root+'Luma.exe')
     assert exe.count(digest.encode())==1 and exe.count('1.1.0.0'.encode('utf16')[2:])==2
    else:
     loc=root[:-1]+'.app/Contents/'
     assert z.read(loc+'Resources/app.asar')==data
     assert sum(i.external_attr>>28==10 for i in z.infolist())==14
     assert plistlib.loads(z.read(loc+'Info.plist'))['ElectronAsarIntegrity']['Resources/app.asar']['hash']==digest
     assert struct.unpack_from('<I',z.read(loc+'MacOS/Luma'),4)[0]==(0x100000c if 'AppleSilicon' in platform else 0x1000007)
  print('verified',p.name,digest,flush=True)
