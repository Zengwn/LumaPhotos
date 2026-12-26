// Test the glue code, not the security or behavior of a real OS keychain.
const assert=require("node:assert/strict"), fs=require("node:fs"), os=require("node:os"), path=require("node:path");
const profile=fs.mkdtempSync(path.join(os.tmpdir(),"luma-vault-"));
const wc={mainFrame:{},ipc:{handle(name,fn){wc.call=(...args)=>fn({senderFrame:wc.mainFrame},...args)}}};
const fake={isEncryptionAvailable:()=>false,getSelectedStorageBackend:()=>"gnome_libsecret",
 encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()};
try {
  require("../face-store.cjs")({app:{getPath:()=>profile},safeStorage:fake},wc);
  assert.throws(()=>wc.call("save","copy",[]));
  assert.deepEqual(fs.readdirSync(profile),[]);
  fake.isEncryptionAvailable=()=>true;
  const entries=[{mean:Array(128).fill(.25),n:2,name:"人物 ABCD-01"}];
  wc.call("save","copy",entries);
  assert.deepEqual(wc.call("load","copy"),entries);
  assert.deepEqual(wc.call("load","root-1"),[]);
  assert.throws(()=>wc.call("load","../copy"));
  assert.throws(()=>wc.call("save","copy",[{mean:[NaN],n:1,name:"人物 ABCD-02"}]));
  wc.call("clear","copy");
  assert.deepEqual(wc.call("load","copy"),[]);
  console.log("PASS mock vault isolation and opt-in storage");
} finally {fs.rmSync(profile,{force:true,recursive:true});}
