// Portable, versioned annotation backups. Local IDs are only used after matching.
const userBackup=(()=>{
  const hash=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),
    v=>v.toString(16).padStart(2,"0")).join("");
  const checksum=s=>hash(new TextEncoder().encode(s));
  async function fingerprint(blob){
    if(!blob?.size)return null;
    let parts="";
    for(let i=0;i<blob.size;i+=4194304)
      parts+=await hash(await blob.slice(i,i+4194304).arrayBuffer());
    return checksum(parts);
  }
  const lists=["labels","faces","tags","people"];
  const string=x=>typeof x==="string";
  const check=x=>{if(!x)throw Error("备份格式或校验值不正确");};
  function fields(p){
    const v={fav:!!p.fav,analyzed:!!p.analyzed,note:p.note||"",place:p.place||"",
      lat:p.lat??null,lon:p.lon??null,adj:p.adj??null};
    for(const k of lists){
      v[k]=p[k]??[];
      check(Array.isArray(v[k])&&v[k].every(string));
    }
    v.fixedLabels=!!p.fixedLabels; v.fixedFaces=!!p.fixedFaces;
    v.sceneVersion=[1,2,3].includes(p.sceneVersion)?p.sceneVersion:0;
    v.faceVersion=[1,2,3,4,5].includes(p.faceVersion)?(p.faceVersion>=4?4:Math.min(p.faceVersion,2)):0;
    v.visual=null;
    if(p.visual){
      const {code,colors,hints}=p.visual;
      check(string(code)&&/^[A-Za-z0-9+/]{1366}==$/.test(code));
      for(const arr of [colors,hints])check(Array.isArray(arr)&&arr.length<=10&&arr.every(x=>string(x)&&x.length<100));
      v.visual={code,colors,hints};
      if(p.visual.objects) {
        check(Array.isArray(p.visual.objects)&&p.visual.objects.length<=24&&p.visual.objects.every(a=>Array.isArray(a)&&a.length===3&&a.every(t=>string(t)&&t.length<40)));
        v.visual.objects=p.visual.objects;
      }
    }
    check(string(v.note)&&string(v.place));
    check(v.adj===null||(Array.isArray(v.adj)&&v.adj.length===3&&v.adj.every(x=>Number.isFinite(x)&&Math.abs(x)<=100)));
    for(const k of ["lat","lon"])check(v[k]===null||(Number.isFinite(v[k])&&Math.abs(v[k])<=(k==="lat"?90:180)));
    if(p.timeSource==="manual"){
      check(string(p.date)&&/^\d{4}-\d\d-\d\d$/.test(p.date)&&!CaptureTime.future(p.date));
      check(!p.time||string(p.time)&&/^\d\d:\d\d(:\d\d)?$/.test(p.time));
      Object.assign(v,{timeSource:"manual",date:p.date,time:p.time||""});
    }
    return v;
  }
  function options(p){
    const out={};
    for(const [k,allowed] of Object.entries({matchLevel:[".42",".46",".50"],theme:["dark","light","system"],view:["flow","grid"],
      nameMode:["system","zh","en"],gpu:["cpu","low-power","high-performance","default"],
      demo:[true,false],memories:[true,false]}))if(allowed.includes(p[k]))out[k]=p[k];
    if(Number.isInteger(p.cols)&&p.cols>=2&&p.cols<=16)out.cols=p.cols;
    return out;
  }
  let busy=false;
  function progress(label){
    modal(label,'<p class="note" id="backupStatus">正在核对文件内容，请保持原盘连接。关闭此窗口可取消。</p>');
    return $("#backupStatus");
  }
  async function inventory(status){
    const rows=[];
    function tick(){
      if(!dialog.open||!status.isConnected)throw new DOMException("取消","AbortError");
      status.textContent="已核对 "+rows.length+" 项 · 关闭窗口可取消";
    }
    for(const p of items){
      if(p.demo)continue;
      tick();
      rows.push({...p,digest:await fingerprint(await original(p))});
    }
    if(window.localFiles){
      let after=0;
      for(;;){
        tick();
        const batch=await remote("backupPage",{after});
        rows.push(...batch);
        if(batch.length<64)break;
        after=+batch.at(-1).id.slice(1);
      }
    }
    tick();
    return rows;
  }
  async function exportData(){
    const status=progress("正在准备备份");
    const rows=await inventory(status);
    const data={format:"Luma.personal",version:1,created:new Date().toISOString(),
      prefs:options(prefs),root:linked,
      albums:albums.filter(a=>!a.demo).map(a=>({name:a.name,root:a.root||0,rule:a.rule||"",ids:a.ids||[]})),
      rows:rows.map(p=>({id:p.id,root:p.root||0,digest:p.digest,name:p.name,...fields(p)}))};
    const payload=JSON.stringify(data);
    const blob=new Blob([JSON.stringify({payload,sha256:await checksum(payload)})],{type:"application/json"});
    if(!status.isConnected||!dialog.open)return;
    const url=URL.createObjectURL(blob);
    download(url,"Luma-personal-"+data.created.replace(/[:.]/g,"-")+".json");
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    const missing=rows.filter(p=>!p.digest).length;
    modal("备份已生成","共 "+rows.length+" 项，含 "+rows.filter(p=>p.analyzed).length+" 项智能整理结果、"+data.albums.length+" 本相册。"+
      (missing?"有 "+missing+" 项原件离线或已变化，无法自动匹配。请连接并刷新后重新备份。":"")+
      '<p class="note">请妥善保存下载的 JSON 文件。备份未加密，不含原件、目录路径或删除状态。</p>');
  }
  function plan(data,local){
    const groups=new Map(),byId=new Map(),used=new Set(),mapping=new Map(),updates=[];
    for(const p of local)if(p.digest){
      if(!groups.has(p.digest))groups.set(p.digest,[]);
      groups.get(p.digest).push(p);
    }
    for(const r of data.rows){
      check(string(r.id)&&!byId.has(r.id)&&string(r.name));
      byId.set(r.id,r);
      const candidates=groups.get(r.digest)||[];
      const match=candidates.length>1?candidates.filter(p=>p.name===r.name):candidates;
      if(match.length!==1||used.has(match[0].id))continue;
      const p=match[0];
      used.add(p.id);
      const root=p.root||0;
      if(!mapping.has(r.root))mapping.set(r.root,new Set());
      mapping.get(r.root).add(root);
      updates.push({p,r,v:fields(r)});
    }
    const target=new Map(updates.map(({p,r})=>[r.id,p]));
    const incoming=[];
    for(const a of data.albums){
      check(string(a.name)&&string(a.rule)&&Array.isArray(a.ids));
      const members=a.ids.map(id=>target.get(id)).filter(Boolean);
      const dest=members.length?new Set(members.map(p=>p.root||0)):mapping.get(a.root);
      if(a.ids.length&&!members.length&&!a.rule)continue;
      for(const root of dest||(!a.root?[0]:[])){
        incoming.push({root,name:a.name,rule:a.rule,ids:members.filter(p=>(p.root||0)===root).map(p=>p.id)});
      }
    }
    return {updates,incoming,mapping};
  }
  async function apply(data,job,overwrite,settings){
    const changes=job.updates.map(({p,v})=>{
      const patch={...v};
      if(!overwrite){
        for(const k of lists)patch[k]=[...new Set([...(p[k]||[]),...v[k]])];
        for(const k of ["fav","analyzed","adj","note","fixedLabels","fixedFaces","sceneVersion","faceVersion","visual"])patch[k]=p[k]||v[k];
        if(p.place||p.lat!=null)for(const k of ["place","lat","lon"])delete patch[k];
        if(p.timeSource==="manual")for(const k of ["timeSource","date","time"])delete patch[k];
      }
      return {...p,...patch};
    });
    const next=albums.slice();
    for(const a of job.incoming){
      const i=next.findIndex(x=>!x.demo&&(x.root||0)===a.root&&x.name===a.name&&(x.rule||"")===a.rule);
      if(i<0)next.push({...a,id:uid()});
      else next[i]={...next[i],ids:[...new Set([...next[i].ids,...a.ids])]};
    }
    const config={...prefs,...(settings?options(data.prefs):{})};
    const dest=job.mapping.get(data.root);
    if(settings&&dest?.size===1)config.root=[...dest][0];
    const linkedRows=changes.filter(p=>p.linked);
    if(linkedRows.length)await remote("update",linkedRows);
    await write([["config","state",{prefs:config,albums:next}],...changes.filter(p=>!p.linked).map(p=>["photos",p.id,p])]);
    const byKey=new Map(changes.filter(p=>!p.linked).map(p=>[p.id,p]));
    items=items.map(p=>byKey.get(p.id)||p);
    Object.assign(prefs,config);
    albums=next;
    applyName();
    dialog.close();
    await switchLibrary(config.root||0);
    notify("已恢复 "+changes.length+" 项个人数据");
  }
  async function restore(file){
    const status=progress("正在检查备份");
    const envelope=JSON.parse(await file.text());
    check(string(envelope.payload)&&await checksum(envelope.payload)===envelope.sha256);
    const data=JSON.parse(envelope.payload);
    check(data.format==="Luma.personal"&&data.version===1&&Array.isArray(data.rows)&&Array.isArray(data.albums)&&data.prefs);
    const job=plan(data,await inventory(status));
    const n=job.updates.length;
    modal("确认恢复备份",
      '<div class="inset"><b>匹配 '+n+' / '+data.rows.length+' 项</b><p class="note">可复用 '+job.updates.filter(x=>x.v.analyzed).length+' 项智能结果，合并 '+job.incoming.length+' 本相册。未匹配或重复的项目会跳过。</p></div>'+
      '<label><input type="checkbox" checked id="restorePrefs"> 同时恢复外观与应用设置</label>'+
      '<label><input type="checkbox" id="overwriteMarks"> 用备份覆盖匹配照片的标注和调整</label>'+
      '<p class="note">默认合并标签、人物、收藏和相册，保留本地已有备注、位置、修图与手动时间。不会移动或删除原件。恢复后自动刷新。</p>'+
      '<div class="foot">'+textbtn("close","取消")+textbtn("applyBackup","确认恢复","primary")+'</div>');
    $("#restorePrefs").checked=true;
    dialog.querySelector("[data-do=applyBackup]").onclick=async e=>{
      e.stopPropagation();
      if(busy||!dialog.open)return;
      busy=true;
      const overwrite=$("#overwriteMarks").checked,settings=$("#restorePrefs").checked;
      dialog.innerHTML="<h2>正在恢复，请勿关闭程序…</h2>";
      try{await apply(data,job,overwrite,settings);}
      catch(err){console.warn(err);modal("恢复未完成","请刷新目录并检查存储空间。已写入的标注可再次合并。");}
      finally{busy=false;}
    };
  }
  async function run(file){
    if(busy||aiBusy||busyScan||importing||deletingTrash)return notify("请等待当前任务完成");
    busy=true;
    try{if(file)await restore(file);else await exportData();}
    catch(e){if(e.name!=="AbortError"){console.warn(e);modal("无法完成操作","请检查备份文件是否完整，或检查原件访问权限。");}}
    finally{busy=false;}
  }
  function start(act){
    if(act==="makeBackup")return run();
    const input=document.createElement("input");
    input.type="file";input.accept=".json";
    input.onchange=()=>{if(input.files[0])run(input.files[0]);};
    input.click();
  }
  return {start,run};
})();
