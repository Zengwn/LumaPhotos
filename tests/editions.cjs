// Run via Electron. Only the bundled samples and an isolated profile are used.
const {app,session}=require("electron"), assert=require("node:assert/strict");
const fs=require("node:fs"), path=require("node:path");
const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"luma-check-"));
app.commandLine.appendSwitch("user-data-dir",dir);
const log=path.join(dir,"netlog.json");
app.once("ready",()=>session.defaultSession.netLog.startLogging(log));
app.once("browser-window-created",(_,win)=>{
  const c=win.webContents;
  c.setBackgroundThrottling(false);
  c.on("console-message",(_,level,msg)=>{if(level>1)console.log(String(msg).slice(0,200))});
  c.once("did-finish-load",async()=>{
    try {
      const run=fn=>c.executeJavaScript("("+fn.toString()+")()");
      const ui=await run(async()=>{
        while(!document.querySelector(".shot")) await new Promise(r=>setTimeout(r,40));
        prefs.gpu="cpu";
        settings();
        const result=[editionName(),!!$('[data-do="discover"]'),!!$("#edition"),LUMA_PRO];
        dialog.close();
        return result;
      });
      console.log("edition",ui);
      assert.deepEqual(ui,[ui[3]?"光屿相册 Pro":"光屿相册",true,false,ui[3]]);
      assert.equal(session.defaultSession.isSpellCheckerEnabled(),false);
      const result=await run(async()=>{
        const rows=[byId("d129"),byId("d35"),byId("d42")];
        aiDialog(); visible=rows.slice(); await analyze();
        const vectors=rows.map(p=>p.visual?.code?.length);
        const labels=rows[0].labels;
        const hits=(await rankPhotos("帮我找一只汪星人的照片")).rows;
        const matches=(await rankPhotos("",rows[1].visual.code)).rows;
        const prev=smart.predict; let calls=0;
        smart.predict=async()=>{calls++;throw Error("unexpected inference")};
        aiDialog();visible=rows.slice();await analyze(); smart.predict=prev;
        const copy=await read("photos","d129");
        return {objects:rows[0].visual?.objects,vectors,labels,calls,textHit:hits[0]?.id,imageHit:matches[0]?.id,
          persisted:copy.visual.code===rows[0].visual.code,store:await desktop.faceStore("available","copy")};
      });
      console.log("rank",result);
      assert.deepEqual(result.vectors,[1368,1368,1368]);
      assert.equal(result.calls,0);
      assert.equal(Array.isArray(result.objects),ui[3]);
      assert.ok(result.persisted && result.labels.includes("狗"));
      assert.equal(result.textHit,"d129");
      assert.equal(result.imageHit,"d35");
      const faces=await run(async()=>{
        const centers=[], groups=[];
        for (const id of [35,42]) {
          const {vectors}=await analyzeImage(byId("d"+id),false,true,true);
          const v=vectors[0];
          if(!v) throw Error("face missing "+id);
          groups.push(cluster(v,centers,"TEST"));
          if(id===35) groups.push(cluster(v,centers,"TEST"));
        }
        const used=new Set(), test=[];
        const v=centers[0].mean;
        return [groups,cluster(v,test,"T",used)!==cluster(v,test,"T",used)];
      });
      console.log("faces",faces);
      assert.equal(faces[0][0],faces[0][1]);assert.notEqual(faces[0][1],faces[0][2]);assert.ok(faces[1]);
      await session.defaultSession.netLog.stopLogging();
      const trace=JSON.parse(fs.readFileSync(log,"utf8"));
      const types=trace.constants.logEventTypes;
      assert.ok(types.UDP_CONNECT!==undefined);
      assert.equal(trace.events.filter(e=>/^https?:/.test(e.params?.url||"")).length,0);
      for (const name of ["TCP_CONNECT_ATTEMPT","UDP_CONNECT","UDP_BYTES_SENT","SOCKET_BYTES_SENT","HOST_RESOLVER_MANAGER_DNS_TASK"]) {
        if(types[name]===undefined) continue;
        const count=trace.events.filter(e=>e.type===types[name]).length;
        console.log(name,count);
        assert.equal(count,0);
      }
      const denied=await session.defaultSession.fetch("https://offline-test.invalid/").then(()=>false,e=>String(e));
      console.log("network policy",denied);
      assert.match(denied,/BLOCKED_BY_CLIENT|ERR_ABORTED/);
      console.log("PASS"); app.exit(0);
    }catch(e){console.error(String(e).slice(0,500));app.exit(1)}
  });
});
app.on("quit",()=>fs.rmSync(dir,{force:true,recursive:true,maxRetries:2}));
require("../main.cjs")
