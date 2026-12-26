"""Build the offline desktop preview using unmodified input Luma 1.0.1 portable folders.
Run in the project root with python packaging/portable.py WINDOWS_DIR LINUX_DIR OUT_DIR.
This particular Windows resource migration is for the original unsigned x64 shell only.
"""
from pathlib import Path
import hashlib,json,struct,sys,tarfile,zipfile,io
win,linux,out=map(Path,sys.argv[1:])
out.mkdir(exist_ok=True,parents=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
pkg=json.loads(Path("package.json").read_text(encoding="utf8"))
ver=pkg["version"]
assert ver=="1.1.0"
header={"files":{}}
content=bytearray()
bs=4194304
for p in sorted(Path(".").rglob("*")):
    if not p.is_file(): continue
    if p.parts[0] not in ("assets","vendor") and not (len(p.parts)==1 and
        (p.suffix in (".js",".cjs",".css") or p.name in ("package.json","index.html","CREDITS.txt"))): continue
    data=p.read_bytes() if p.name!="package.json" else json.dumps({k:v for k,v in pkg.items()
        if k not in ("build","devDependencies","scripts")},ensure_ascii=False).encode()
    folder=header
    for s in p.parts[:-1]: folder=folder["files"].setdefault(s,{"files":{}})
    folder["files"][p.name]={"offset":str(len(content)),"size":len(data),
        "integrity":{"algorithm":"SHA256","hash":sha(data),"blockSize":bs,
                     "blocks":[sha(data[i:i+bs]) for i in range(0,len(data),bs)] or [sha(b"")]}}
    content.extend(data)
raw=json.dumps(header,separators=(",",":")).encode()
padded=(len(raw)+3)&~3
archive=struct.pack("<4I",4,8+padded,4+padded,len(raw))+raw.ljust(padded,b"\0")+content
digest=sha(raw).encode()
def archivehash(blob):
    length=struct.unpack_from("<I",blob,12)[0]
    return sha(blob[16:16+length]).encode()
assert archivehash(archive)==digest
def windowsExe():
    exe=(win/"Luma.exe").read_bytes()
    old=archivehash((win/"resources/app.asar").read_bytes())
    assert exe.count(old)==1 and exe[:2]==b"MZ"
    pe=struct.unpack_from("<I",exe,60)[0]
    assert struct.unpack_from("<H",exe,pe+4)[0]==0x8664
    assert struct.unpack_from("<II",exe,pe+24+112+8*4)==(0,0), "signed runtime not supported"
    exe=exe.replace(old,digest)
    a=struct.pack("<6I",0xFEEF04BD,65536,65536,65536,65536,65536)
    b=struct.pack("<6I",0xFEEF04BD,65536,65537,0,65537,0)
    assert exe.count(a)==1
    exe=exe.replace(a,b)
    a,b=[s.encode("utf-16le") for s in ("1.0.1.0","1.1.0.0")]
    assert exe.count(a)==2
    return exe.replace(a,b)
def entries(root):
    for p in sorted(root.rglob("*")):
        if p.is_file() and p.parts[len(root.parts)]!="resources" and p.name not in ("Luma.exe","QuickStart.txt"):
            yield p.relative_to(root).as_posix(),p
    yield "QuickStart.txt",Path("QuickStart.txt")
    yield "resources/app.asar",archive
edition="Pro" if pkg["productName"].endswith(" Pro") else "Base"
assert edition in ("Base","Pro")
prefix="LumaPhotos"+("-Pro" if edition=="Pro" else "")+"-"+ver+""
(out/(edition+".asar")).write_bytes(archive)
with zipfile.ZipFile(out/(prefix+"-Windows-x64.zip"),"w",compression=zipfile.ZIP_DEFLATED,compresslevel=2) as z:
    for name,value in entries(win):
        if isinstance(value,Path):z.write(value,("Luma Photos Pro" if edition=="Pro" else "Luma Photos")+"/" + name)
        else:z.writestr(("Luma Photos Pro" if edition=="Pro" else "Luma Photos")+"/" + name,value)
    z.writestr(("Luma Photos Pro" if edition=="Pro" else "Luma Photos")+"/Luma.exe",windowsExe())
    z.write("packaging/OfflineFirewall.ps1",("Luma Photos Pro" if edition=="Pro" else "Luma Photos")+"/OfflineFirewall.ps1")
print("Windows",digest.decode(),flush=True)
with tarfile.open(out/(prefix+"-Linux-x64.tar.gz"),"w:gz",compresslevel=2) as tar:
    for name,value in entries(linux):
        if isinstance(value,Path):tar.add(value,("Luma Photos Pro" if edition=="Pro" else "Luma Photos")+"/" + name)
        else:
            info=tarfile.TarInfo(("Luma Photos Pro" if edition=="Pro" else "Luma Photos")+"/" + name)
            info.size=len(value)
            tar.addfile(info,io.BytesIO(value))
print("Linux",digest.decode())
