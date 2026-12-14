"""Build script-free macOS flat installer packages from prepared, locally signed bundles."""
import os,sys,subprocess,hashlib,math,struct,zlib,shutil
from pathlib import Path
from datetime import datetime, timezone
from xml.etree import ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
stage,out=map(lambda x:Path(x).resolve(),sys.argv[1:3])
ver='1.0.1'
app='Luma Photos.app'
pkg='LumaPhotos.pkg'
identifier='studio.luma.localphotos'
def run(args,**kwargs):
    subprocess.run(args,check=True,**kwargs)
def sha1(b):return hashlib.sha1(b).digest()
def xar(root,dest):
    # XAR 1.0. Store already compressed cpio streams directly, with both checksums.
    tree=ET.Element('xar')
    toc=ET.SubElement(tree,'toc')
    stamp=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    ET.SubElement(toc,'creation-time').text=stamp
    check=ET.SubElement(toc,'checksum',style='sha1')
    ET.SubElement(check,'offset').text='0'
    ET.SubElement(check,'size').text='20'
    nodes={root:toc}
    files=[]
    offset=20
    for n,p in enumerate(sorted(root.rglob('*')),1):
        e=ET.SubElement(nodes[p.parent],'file',id=str(n))
        nodes[p]=e
        attrs={'name':p.name,'type':'directory' if p.is_dir() else 'file','mode':'0755' if p.is_dir() else '0644','uid':'0','gid':'0','user':'root','group':'wheel','mtime':stamp}
        for k,v in attrs.items():ET.SubElement(e,k).text=v
        if p.is_dir():continue
        d=ET.SubElement(e,'data')
        size=p.stat().st_size
        with p.open('rb') as src:digest=hashlib.file_digest(src,'sha1').hexdigest()
        for k,v in [('length',size),('offset',offset),('size',size)]:ET.SubElement(d,k).text=str(v)
        ET.SubElement(d,'encoding',style='application/octet-stream')
        for k in ['archived-checksum','extracted-checksum']:ET.SubElement(d,k,style='sha1').text=digest
        offset+=size
        files.append(p)
    xml=ET.tostring(tree,encoding='utf-8',xml_declaration=True)
    compressed=zlib.compress(xml,9)
    with dest.open('wb') as f:
        f.write(struct.pack('>4sHHQQI',b'xar!',28,1,len(compressed),len(xml),1))
        f.write(compressed); f.write(sha1(compressed))
        for p in files:
            with p.open('rb') as src:shutil.copyfileobj(src,f,2**20)
def build(spec):
    directory,arch,name=spec
    base=stage/directory
    payload=stage/('root-'+arch)
    payload.mkdir(exist_ok=True)
    if not (payload/app).exists():os.rename(base/app,payload/app)
    assert (payload/app/'Contents/_CodeSignature/CodeResources').is_file()
    root=stage/('xar-'+arch)
    component=root/pkg
    component.mkdir(parents=True,exist_ok=True)
    listing=['.']+['./'+p.relative_to(payload).as_posix() for p in sorted(payload.rglob('*'))]
    size=math.ceil(sum((payload/p).lstat().st_size for p in listing)/1024)
    run(['mkbom','-u','0','-g','0',str(payload),str(component/'Bom')])
    with (component/'Payload').open('wb') as dest:
        with subprocess.Popen(['gzip','-5','-n'],stdin=subprocess.PIPE,stdout=dest) as gzip:
            run(['cpio','--null','--renumber-inodes','-o','-H','odc','--owner=0:0','--quiet'],input=('\x00'.join(listing)+'\x00').encode(),cwd=payload,stdout=gzip.stdin)
            gzip.stdin.close()
            assert gzip.wait()==0
    (component/'PackageInfo').write_text(f'''<?xml version="1.0" encoding="utf-8"?>
<pkg-info format-version="2" identifier="{identifier}" version="{ver}" install-location="/Applications" auth="root" relocatable="false" overwrite-permissions="true">
  <payload numberOfFiles="{len(listing)}" installKBytes="{size}"/>
  <bundle-version><bundle id="{identifier}" path="./{app}" CFBundleShortVersionString="{ver}" CFBundleVersion="{ver}"/></bundle-version>
  <upgrade-bundle><bundle id="{identifier}"/></upgrade-bundle>
  <update-bundle/>
  <atomic-update-bundle/>
  <strict-identifier/>
  <relocate/>
</pkg-info>''')
    (root/'Distribution').write_text(f'''<?xml version="1.0" encoding="utf-8"?>
<installer-gui-script minSpecVersion="2">
  <title>APP_TITLE</title>
  <options customize="never" require-scripts="false" hostArchitectures="{arch}"/>
  <domains enable_anywhere="false" enable_currentUserHome="false" enable_localSystem="true"/>
  <volume-check><allowed-os-versions><os-version min="13.0"/></allowed-os-versions></volume-check>
  <choices-outline><line choice="default"><line choice="{identifier}"/></line></choices-outline>
  <choice id="default" title="APP_TITLE"/>
  <choice id="{identifier}" visible="false" title="APP_TITLE"><pkg-ref id="{identifier}"/></choice>
  <pkg-ref id="{identifier}" version="{ver}" installKBytes="{size}" onConclusion="none">#{pkg}</pkg-ref>
</installer-gui-script>''')
    for lang,title in [('en','Luma Photos'),('zh_CN','光屿相册'),('zh-Hans','光屿相册'),('zh_TW','光嶼相冊'),('zh-Hant','光嶼相冊')]:
        p=root/'Resources'/(lang+'.lproj')/'Localizable.strings'
        p.parent.mkdir(parents=True,exist_ok=True)
        p.write_text(f'"APP_TITLE" = "{title}";\n',encoding='utf-16')
    dest=out/f'LumaPhotos-{ver}-macOS-{name}.pkg'
    xar(root,dest)
    print(name,len(listing),dest.stat().st_size)
with ThreadPoolExecutor(2) as pool:
    list(pool.map(build,[('mac-arm64','arm64','AppleSilicon'),('mac','x86_64','Intel')]))
