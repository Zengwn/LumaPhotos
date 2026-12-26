"""Repackage Luma Photos' own 1.0.1 native bridges with newly compiled assets.
Android 9+ test signing uses APK Signature Scheme v2, with a fresh ephemeral key.
Production builds must use their own signing identity. No secrets in the output.
"""
import datetime,hashlib,io,plistlib,struct,sys,zipfile
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import rsa,padding
def u(n):return struct.pack('<I',n)
def q(n):return struct.pack('<Q',n)
def lp(b):return u(len(b))+b
def read(b,i=0):return struct.unpack_from('<I',b,i)[0]
def sha(b):return hashlib.sha256(b).digest()
def digest(*sections):
 chunks=[sha(b'\xa5'+lp(s[i:i+1048576])) for s in sections for i in range(0,len(s),1048576)]
 return sha(b'\x5a'+u(len(chunks))+b''.join(chunks))
def testid():
 key=rsa.generate_private_key(public_exponent=65537,key_size=3072)
 subject=x509.Name([x509.NameAttribute(x509.oid.NameOID.COMMON_NAME,"Luma Photos 11007 preview")])
 cert=x509.CertificateBuilder().subject_name(subject).issuer_name(subject).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(datetime.datetime(2025,1,1,tzinfo=datetime.timezone.utc)).not_valid_after(datetime.datetime(2045,1,1,tzinfo=datetime.timezone.utc)).sign(key,hashes.SHA256())
 return key,cert.public_bytes(serialization.Encoding.DER)
def sign(b,key,certificate):
 end=b.rindex(b'PK\x05\x06')
 assert end==len(b)-22
 cd=read(b,end+16)
 value=digest(b[:cd],b[cd:end],b[end:])
 alg=u(0x103)
 public=key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
 signed=lp(lp(alg+lp(value)))+lp(lp(certificate))+lp(b'')
 signature=key.sign(signed,padding.PKCS1v15(),hashes.SHA256())
 signer=lp(signed)+lp(lp(alg+lp(signature)))+lp(public)
 v2=u(0x7109871a)+lp(lp(signer))
 pair=q(len(v2))+v2
 n=q(len(pair)+24)
 block=n+pair+n+b'APK Sig Block 42'
 return b[:cd]+block+b[cd:end+16]+u(cd+len(block))+b[end+20:]
def verify(b):
 def field(s,pos=0):
  end=pos+4+read(s,pos)
  assert end<=len(s)
  return s[pos+4:end],end
 def single(s):
  data,end=field(s);assert end==len(s);return data
 end=len(b)-22; cd=read(b,end+16)
 assert b[cd-16:cd]==b'APK Sig Block 42'
 n=struct.unpack_from('<Q',b,cd-24)[0];off=cd-8-n
 assert struct.unpack_from('<Q',b,off)[0]==n and read(b,off+16)==0x7109871a
 signer=single(single(b[off+20:cd-24]))
 signed,pos=field(signer);sigs,pos=field(signer,pos);public=single(signer[pos:])
 digests,pos=field(signed);certs,pos=field(signed,pos);assert not single(signed[pos:])
 cert=x509.load_der_x509_certificate(single(certs))
 assert cert.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)==public
 sig=single(sigs);dg=single(digests)
 assert read(sig)==read(dg)==0x103
 cert.public_key().verify(single(sig[4:]),signed,padding.PKCS1v15(),hashes.SHA256())
 assert single(dg[4:])==digest(b[:off],b[cd:end],b[end:end+16]+u(off)+b[-2:])
 with zipfile.ZipFile(io.BytesIO(b)) as z:
  assert z.testzip() is None
  item=z.getinfo('resources.arsc')
  assert item.compress_type==0 and (item.header_offset+30+len(item.filename)+len(item.extra))%4==0
  assert 'android.permission.INTERNET'.encode('utf-16le') not in z.read('AndroidManifest.xml')
  return cert.fingerprint(hashes.SHA256()).hex()
def replace(b,a,t):
 assert len(a)==len(t) and b.count(a)==1,(a,b.count(a))
 return b.replace(a,t)
def android(src,assets,package,ed,zh):
 buf=io.BytesIO()
 with zipfile.ZipFile(src) as old,zipfile.ZipFile(buf,'w',compression=8,compresslevel=3) as z:
  for f in old.infolist():
   n=f.filename
   if n.startswith(('assets/','META-INF/')):continue
   data=old.read(f)
   if n in ('AndroidManifest.xml','resources.arsc'):
    data=replace(data,'studio.luma.photos.direct'.encode('utf-16le'),package.encode('utf-16le'))
   if n=='AndroidManifest.xml':
    data=replace(data,'1.0.1'.encode('utf-16le'),'1.1.0'.encode('utf-16le'))
    data=replace(data,u(10101),u(11007))
   if n=='resources.arsc':
    oldzh='光屿相册本地版'.encode();labelzh='光屿相册'+zh;newzh=labelzh.encode()
    data=replace(data,bytes([7,len(oldzh)])+oldzh+b'\0',(bytes([len(labelzh),len(newzh)])+newzh+b'\0').ljust(len(oldzh)+3,b'\0'))
    label=(('Luma Photos'+zh)).encode()
    data=replace(data,b'\x11\x11Luma Photos Local\0',(bytes([len(label)])*2+label+b'\0').ljust(20,b'\0'))
   meta=zipfile.ZipInfo(n);meta.compress_type=f.compress_type
   if meta.compress_type==0:
    extra=-(buf.tell()+30+len(n))%4
    if extra:meta.extra=struct.pack('<HH',0xabad,extra)+bytes(extra)
   z.writestr(meta,data)
  for f in sorted(assets.rglob('*')):
   if f.is_file():z.write(f,'assets/'+f.relative_to(assets).as_posix())
 return buf.getvalue()
def ios(src,assets,package,ed,zh,dest):
 base='Payload/LumaPhotos.app/'
 with zipfile.ZipFile(src) as old,zipfile.ZipFile(dest,'w',compression=8,compresslevel=3) as z:
  for f in old.infolist():
   n=f.filename
   if n.startswith(base+'Shared/') or '_CodeSignature' in n or n.endswith('mobileprovision'):continue
   data=old.read(f)
   if n==base+'Info.plist':
    raw=plistlib.loads(data)
    raw.update(CFBundleIdentifier=package,CFBundleDisplayName=('Luma Photos'+zh),CFBundleVersion='11007',CFBundleShortVersionString='1.1.0')
    data=plistlib.dumps(raw,fmt=plistlib.FMT_BINARY)
   if n.endswith('InfoPlist.strings'):
    lang='zh-Hans' if 'zh-Hans' in n else 'en'
    text=Path('mobile/ios',lang+'.lproj/InfoPlist.strings').read_text(encoding='utf8')
    data=text.replace('Luma Photos Local',('Luma Photos'+zh)).replace('光屿相册本地版','光屿相册'+zh).encode('utf-16')
   z.writestr(f,data)
  for f in sorted(assets.rglob('*')):
   if f.is_file():z.write(f,base+'Shared/'+f.relative_to(assets).as_posix())
if __name__=='__main__':
 base,variants,out=map(Path,sys.argv[1:]);key,cert=testid()
 for ed,suffix,zh in [('Base','std115',''),('Pro','pro115',' Pro')]:
  package='studio.luma.photos.'+suffix
  assets=variants/ed/'mobile/Shared';prefix='LumaPhotos'+('-Pro' if ed=='Pro' else '')+'-1.1.0'
  apk=out/(prefix+'-Android.apk');ipa=out/(prefix+'-iOS-Unsigned.ipa')
  payload=sign(android(next(base.rglob('*Android-Local.apk')),assets,package,ed,zh),key,cert)
  print('v2',package,verify(payload),flush=True)
  apk.write_bytes(payload)
  ios(next(base.rglob('*iOS-Local-Unsigned.ipa')),assets,package,ed,zh,ipa)
  with zipfile.ZipFile(ipa) as i,zipfile.ZipFile(apk) as a:
   assert i.testzip() is None
   assert plistlib.loads(i.read('Payload/LumaPhotos.app/Info.plist'))['CFBundleIdentifier']==package
   for f in assets.rglob('*'):
    if f.is_file():
     name=f.relative_to(assets).as_posix()
     assert a.read('assets/'+name)==i.read('Payload/LumaPhotos.app/Shared/'+name)==f.read_bytes()
   assert ('assets/pro-models.js' in a.namelist())==(ed=='Pro')
  print('OK',ed,flush=True)
