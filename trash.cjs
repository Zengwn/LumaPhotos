// The worker resolves paths from its own index. Only the main process may
// approve a frozen plan, and each plan can be consumed exactly once.
const fs = require("node:fs");
const {randomUUID} = require("node:crypto");
function trashStore(db, resolve, scanning) {
  const one = db.prepare("SELECT * FROM media WHERE id=? AND root=? AND present=1 AND trash>0");
  const all = db.prepare("SELECT * FROM media WHERE root=? AND present=1 AND trash>0 ORDER BY id");
  const drop = db.prepare("DELETE FROM media WHERE id=? AND root=? AND trash=?");
  const shared = db.prepare("SELECT id FROM media WHERE root=? AND id!=? AND present=1 AND live=? LIMIT 1");
  let pending;
  function files(row) {
    return (row.live ? [true,false] : [false]).map(motion=>{
      const file=resolve("r"+row.id,motion), s=fs.lstatSync(file);
      if (!s.isFile() || (!motion && (s.size!==row.size || s.mtimeMs!==row.mtime)))
        throw Error("文件已变化");
      return [file,s.dev,s.ino,s.size,s.mtimeMs,s.ctimeMs,s.birthtimeMs];
    });
  }
  const identity = row => JSON.stringify(files(row));
  function checked(row) {
    if (!row || (row.live && shared.get(row.root,row.id,row.live))) throw Error("实况文件共享或缺失");
    const stamp=identity(row), saved=JSON.parse(row.meta).trashIdentity;
    if (saved!==undefined && stamp!==saved) throw Error("原件已变化");
    return stamp;
  }
  function prepareTrash({root,ids,empty}) {
    if (scanning() || !Number.isSafeInteger(root)) throw Error("请等待扫描结束");
    const dir=db.prepare("SELECT dir FROM roots WHERE id=?").get(root)?.dir;
    if (!dir) throw Error("目录不可用");
    let rows;
    if (empty===true && ids===undefined) rows=all.all(root);
    else {
      if (!Array.isArray(ids) || !ids.length) throw Error("请选择项目");
      rows=[...new Set(ids)].map(id=>{
        if (typeof id!=="string" || !/^r[1-9]\d*$/.test(id)) throw Error("无效项目");
        return one.get(Number(id.slice(1)),root);
      });
    }
    const entries=[], failures=[], token=randomUUID();
    for (const row of rows) {
      try {
        const stamp=checked(row);
        entries.push({id:row.id,trash:row.trash,relative:row.relative,live:row.live,stamp});
      } catch { failures.push(row?.relative || "项目已变化"); }
    }
    pending={token,root,entries,failures};
    return {token,dir,count:entries.length,clips:entries.filter(e=>e.live).length,
      examples:entries.slice(0,4).flatMap(e=>e.live?[e.relative,e.live]:[e.relative]),
      skipped:failures.length,failures:failures.slice(0,5)};
  }
  function commitTrash(token,confirmed) {
    if (!pending || pending.token!==token) throw Error("确认已失效");
    const {root,entries,failures}=pending;
    pending=null;
    if (confirmed!==true) return {cancelled:true};
    if (scanning()) throw Error("正在扫描");
    const removed=[];
    let partial=0;
    for (const e of entries) {
      let count=0;
      try {
        const row=one.get(e.id,root);
        if (!row || row.trash!==e.trash || row.relative!==e.relative || row.live!==e.live ||
            checked(row)!==e.stamp) throw Error("文件有变化");
        for (const [file] of JSON.parse(e.stamp)) {
          fs.unlinkSync(file);
          count++;
        }
        drop.run(e.id,root,e.trash);
        removed.push("r"+e.id);
      } catch {
        if (count) partial++;
        failures.push(e.relative);
      }
    }
    return {removed,skipped:failures.length,failures:failures.slice(0,5),partial};
  }
  return {identity,prepareTrash,commitTrash};
}
function register({ipcMain,dialog,BrowserWindow},invoke) {
  let busy=false;
  ipcMain.handle("purge-trash",async(event,request)=>{
    const win=BrowserWindow.fromWebContents(event.sender);
    if (!win || busy || event.senderFrame!==event.sender.mainFrame) throw Error("操作不可用");
    busy=true;
    let plan;
    try {
      plan=await invoke("prepareTrash",request);
      if (!plan.count) return {removed:[],skipped:plan.skipped,failures:plan.failures};
      const {response}=await dialog.showMessageBox(win,{
        type:"warning",title:request.empty?"清空回收站":"删除原件",
        message:"永久删除 "+plan.count+" 项，共 "+(plan.count+plan.clips)+" 个原始文件？",
        detail:[plan.dir,
          request.empty?"包括此关联目录所有回收站页面及被搜索或筛选隐藏的项目。":"仅处理所选回收站项目。",
          plan.clips?"包含 "+plan.clips+" 个配对 MOV 文件。":"",
          plan.examples.join("\n")+(plan.count>4?"\n…":""),
          plan.skipped?"另有 "+plan.skipped+" 个无法核对的项目将被跳过。":"",
          "将直接从磁盘删除，不经过系统回收站。此操作无法撤销。"
        ].filter(Boolean).join("\n\n"),
        buttons:["取消","永久删除原件"],defaultId:0,cancelId:0,noLink:true
      });
      const confirm=response===1 && !win.isDestroyed() && !event.sender.isDestroyed();
      const token=plan.token;
      plan=null;
      return await invoke("commitTrash",token,confirm);
    } finally {
      if (plan) await invoke("commitTrash",plan.token,false).catch(()=>{});
      busy=false;
    }
  });
}
module.exports={trashStore,register};
