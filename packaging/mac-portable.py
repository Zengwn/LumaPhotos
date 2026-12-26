"""Preserve native architecture, Mach-O binaries, permissions and framework symlinks."""
import zipfile,sys,hashlib,struct,plistlib
from pathlib import Path
base,out=map(Path,sys.argv[1:])
for ed in ('Base','Pro'):
 data=(out/(ed+'.asar')).read_bytes()
 length=struct.unpack_from('<I',data,12)[0]
 digest=hashlib.sha256(data[16:16+length]).hexdigest()
 for arch,cpu in [('AppleSilicon',0x100000c),('Intel',0x1000007)]:
  appname="Luma Photos"+(" Pro" if ed=="Pro" else "")
  with zipfile.ZipFile(next(base.rglob('Luma-1.0.1-macOS-'+arch+'.zip'))) as src,zipfile.ZipFile(out/('LumaPhotos'+('-Pro' if ed=='Pro' else '')+'-1.1.0'+'-macOS-'+arch+'.zip'),'w',compression=zipfile.ZIP_DEFLATED,compresslevel=2) as dest:
   for item in src.infolist():
    name=item.filename
    if name=='QuickStart.txt':buf=(Path('..')/ed/'QuickStart.txt').read_bytes()
    elif name=='Luma.app/Contents/Resources/app.asar':buf=data
    else:buf=src.read(item)
    if name=='Luma.app/Contents/MacOS/Luma':
     assert struct.unpack_from('<I',buf,4)[0]==cpu
    if name=='Luma.app/Contents/Info.plist':
     plist=plistlib.loads(buf)
     plist.update(CFBundleShortVersionString='1.1.0',CFBundleVersion='11007',
      CFBundleIdentifier='studio.luma.localphotos.'+ed.lower(),CFBundleName=appname,CFBundleDisplayName=appname)
     plist["ElectronAsarIntegrity"]["Resources/app.asar"]["hash"]=digest
     buf=plistlib.dumps(plist,fmt=plistlib.FMT_BINARY if buf[:6]==b'bplist' else plistlib.FMT_XML)
    item.filename=name.replace('Luma.app/',appname+'.app/',1)
    dest.writestr(item,buf,compress_type=zipfile.ZIP_DEFLATED if not name.endswith('/') else zipfile.ZIP_STORED,compresslevel=2)
  print(arch,ed,digest,flush=True)
