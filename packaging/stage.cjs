// Run in the project root. 'dist' holds the four unpacked Electron shells.
const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto"),assert=require('node:assert/strict');
const asar = require("@electron/asar"), R = require("resedit"), PE = require("pe-library");
const pkg = require("../package.json");
const base = path.resolve(process.argv[2]);
const target = path.join(base, "app");
const checksum = file => crypto.createHash("sha256").update(asar.getRawHeader(file).headerString).digest("hex");
async function build() {
  fs.mkdirSync(target,{recursive:true});
  for(const f of fs.readdirSync('.').filter(f=>/\.(js|css|cjs)$|^index\.html$|^CREDITS.txt$|^(assets|vendor)$/.test(f))) fs.cpSync(f,path.join(target,f),{recursive:true});
  const {scripts,build:config,devDependencies,...production}=pkg;
  fs.writeFileSync(path.join(target,"package.json"),JSON.stringify(production,null,2));
  const archive=path.join(base,"new.asar");
  await asar.createPackage(target,archive);
  const hash=checksum(archive);
  fs.writeFileSync(path.join(base,"hash"),hash);
  for(const platform of ["Luma-Linux","Luma-Windows","mac","mac-arm64"]){
    const root=path.join(base,platform);
    const mac=platform.startsWith('mac');
    fs.cpSync(path.join("dist",platform), root, {recursive:true,verbatimSymlinks:true});
    if(mac)fs.renameSync(path.join(root,"Luma.app"),path.join(root,"Luma Photos.app"));
    const destination=path.join(root,mac?"Luma Photos.app/Contents/Resources":"resources","app.asar");
    fs.copyFileSync(archive,destination);
    fs.copyFileSync("QuickStart.txt",path.join(root,"QuickStart.txt"));
    assert.equal(checksum(destination),hash);
  }
  const root=path.join(base,"Luma-Windows");
  const old=path.join(root,"Luma.exe"),file=path.join(root,"Luma Photos.exe");
  const exe=PE.NtExecutable.from(fs.readFileSync(old),{ignoreCert:true});
  const res=PE.NtExecutableResource.from(exe);
  const info=entries=>entries.find(e=>e.type==="INTEGRITY"&&e.id==="ELECTRONASAR");
  const integ=info(res.entries), vals=JSON.parse(Buffer.from(integ.bin));
  vals[0].value=hash;
  integ.bin=Uint8Array.from(Buffer.from(JSON.stringify(vals))).buffer;
  for(const v of R.Resource.VersionInfo.fromEntries(res.entries)){
    const lang={lang:1033,codepage:1200}, orig=v.getStringValues(lang);
    for(const [id,label] of [[1033,'Luma Photos'],[2052,'光屿相册']]){
      v.setStringValues({lang:id,codepage:1200},{...orig,ProductName:label,FileDescription:label,OriginalFilename:'Luma Photos.exe',InternalName:'Luma Photos',FileVersion:pkg.version+'.0',ProductVersion:pkg.version});
    }
    v.setFileVersion(1,0,1,0,1033);v.setProductVersion(1,0,1,0,1033);
    v.outputToResourceEntries(res.entries)
  }
  res.outputResource(exe);
  fs.writeFileSync(file,Buffer.from(exe.generate()));fs.unlinkSync(old);
  const back=PE.NtExecutableResource.from(PE.NtExecutable.from(fs.readFileSync(file)));
  assert.equal(JSON.parse(Buffer.from(info(back.entries).bin))[0].value,hash);
  console.log('Prepared',pkg.productName,pkg.version,hash)
}
build().catch(e=>{console.error(e);process.exitCode=1});
