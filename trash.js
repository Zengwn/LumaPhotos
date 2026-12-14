// Confirm a fixed set of records. Navigation or a later change of selection
// must not expand a pending deletion.
let deletingTrash=false;
function trashCopies() {
  return items.filter(p=>p.trash && (!p.demo || prefs.demo));
}
function trashList(names) {
  return '<ul class="trash-list">'+names.map(n=>"<li>"+esc(n)+"</li>").join("")+"</ul>";
}
function trashConfirm(title,detail,label,confirm,pick) {
  modal(title,detail+'<div class="foot trash-foot">'+textbtn("close","取消","btn")+
    (pick?textbtn("pickOriginals","选择原件目录…","btn danger"):"")+
    textbtn("confirmTrash",label,"btn erase")+"</div>");
  dialog.querySelector(".foot [data-do=close]").focus();
  function bind(id,run) {
    const button=dialog.querySelector("[data-do="+id+"]");
    button.onclick=async event=>{
      event.stopPropagation();
      if (!dialog.open || !button.isConnected || deletingTrash) return;
      deletingTrash=true;
      button.disabled=true;
      try { await run(); }
      catch(error) {
        if (error.name!=="AbortError") {
          console.warn(error);
          modal("未能完成删除","请检查原目录、文件权限和可用空间，核对原件与回收站中的项目。");
        }
      } finally { deletingTrash=false; button.disabled=false; }
    };
  }
  bind("confirmTrash",confirm);
  if (pick) bind("pickOriginals",pick);
}
function trashBusy(title) {
  dialog.innerHTML='<div class="modal"><h2>'+esc(title)+'</h2><p class="note">请保持窗口开启。</p></div>';
}
async function finishRemoval(result,root,kind) {
  const gone=new Set(result.removed);
  if (gone.size) {
    const next=albums.map(a=>a.ids?{...a,ids:a.ids.filter(id=>!gone.has(id))}:a);
    const changes=[["config","state",{prefs,albums:next}]];
    for(const id of gone) {
      if (root) changes.push(["thumbs",id]);
      else changes.push(["photos",id],["media",id],["media",id+":live"]);
    }
    await write(changes);
    albums=next;
    if (!root) items=items.filter(p=>!gone.has(p.id));
    for (const id of gone) {
      if (thumbURLs.has(id)) URL.revokeObjectURL(thumbURLs.get(id));
      thumbURLs.delete(id);
    }
    if (root) { ++requestId; displayKey=""; shelf={}; }
    if (active) exitViewer();
    finish();
  }
  dialog.close();
  const summary="已删除"+kind+" "+gone.size+" 项";
  if (result.skipped) {
    modal(summary+"，跳过 "+result.skipped+" 项",
      '<p class="note">未完成的项目已保留。请检查文件变化、目录权限及配对文件。</p>'+
      (result.partial?'<p class="danger">有 '+result.partial+' 项只删除了部分文件，请核对原目录。</p>':"")+
      trashList(result.failures || [])+'<div class="foot">'+textbtn("close","知道了")+"</div>");
  } else notify(summary);
}
async function sameContents(a,b) {
  if (!a || !b || !a.size || a.size!==b.size) return false;
  const block=1024*1024;
  for (let i=0;i<a.size;i+=block) {
    const [x,y]=await Promise.all([a,b].map(f=>f.slice(i,i+block).arrayBuffer()));
    const left=new Uint8Array(x),right=new Uint8Array(y);
    for (let j=0;j<left.length;j++) if (left[j]!==right[j]) return false;
  }
  return true;
}
// File inputs supply copies, never write access. Only inspect the explicitly
// selected directory. Do not search for lookalike files or recurse on delete.
async function matchOriginals(dir,p) {
  if (p.demo || !p.trash) throw Error("非回收站原件");
  let parent=dir;
  const parts=p.folder && p.folder!=="单独导入"?p.folder.split("/"):[];
  if (parts.length && parts.shift()!==dir.name) throw Error("目录不符");
  for(const part of parts) parent=await parent.getDirectoryHandle(part);
  const files=[];
  for(const motion of p.live?[true,false]:[false]) {
    const name=motion?p.clipName:p.name;
    if (!name || /[\\/]/.test(name) || name==="." || name==="..") throw Error("文件名不符");
    const handle=await parent.getFileHandle(name), file=await handle.getFile();
    if (file.name!==name || !await sameContents(file,await original(p,motion))) throw Error("内容不符");
    files.push({parent,handle,name,modified:file.lastModified,path:[dir.name,...parts,name].join("/")});
  }
  return files;
}
async function chooseOriginals(records) {
  const dir=await window.showDirectoryPicker({mode:"readwrite"});
  if (!dialog.open) return;
  trashBusy("正在核对文件路径和内容…");
  const verified=[],failures=[];
  for(const p of records) {
    try { verified.push({p,files:await matchOriginals(dir,p)}); }
    catch { failures.push(p.name); }
  }
  if (!verified.length) {
    modal("没有可安全删除的原件","请选择导入时的目录。文件名、相对路径和内容必须完全一致。未删除任何文件。");
    return;
  }
  const names=verified.flatMap(v=>v.files.map(f=>f.path));
  trashConfirm("永久删除 "+names.length+" 个原始文件？",
    '<p class="danger">下列磁盘文件及其图库副本将永久删除，无法撤销。</p>'+
    trashList(names)+(failures.length?'<p class="note">未匹配的 '+failures.length+' 项将保留。</p>':""),
    "永久删除原件和副本",async()=>{
      trashBusy("正在删除已确认的原件…");
      const removed=[];
      let partial=0;
      for(const {p,files} of verified) {
        let count=0;
        try {
          const saved=await read("photos",p.id);
          if (saved?.trash!==p.trash) throw Error("已恢复");
          const fresh=await matchOriginals(dir,p);
          if (fresh.length!==files.length) throw Error();
          for(let i=0;i<fresh.length;i++) {
            if (fresh[i].path!==files[i].path || fresh[i].modified!==files[i].modified ||
                !await fresh[i].handle.isSameEntry(files[i].handle)) throw Error("已变化");
          }
          for(const f of fresh) {
            await f.parent.removeEntry(f.name,{recursive:false});
            count++;
          }
          removed.push(p.id);
        } catch {
          if (count) partial++;
          failures.push(p.name);
        }
      }
      await finishRemoval({removed,skipped:failures.length,failures,partial},0,"原件和副本");
    });
}
async function requestRemoval(rows,empty=false) {
  if (deletingTrash || copying || busyScan || importing || aiBusy) return notify("请等待当前任务结束");
  if (empty && route.page!=="trash") return;
  slide(false);
  const root=linked;
  if (root) {
    const request=empty?{root,empty:true}:{root,ids:rows.filter(p=>p.trash).map(p=>p.id)};
    if (!empty && !request.ids.length) return;
    deletingTrash=true;
    try {
      const result=await localFiles.purgeTrash(request);
      if (result.cancelled) return;
      if (!result.removed.length && !result.skipped) return notify("回收站是空的");
      await finishRemoval(result,root,"原件");
    } catch (e) {
      console.warn(e);
      displayKey="";
      render();
      notify("删除未完成，请刷新目录核对原件和权限");
    } finally {deletingTrash=false;}
    return;
  }
  const records=empty?trashCopies():rows.filter(p=>p.trash);
  if (!records.length) return notify("回收站是空的");
  const real=records.some(p=>!p.demo);
  const canPick=real && typeof window.showDirectoryPicker==="function";
  const removed=records.map(p=>p.id);
  trashConfirm((empty?"清空回收站":"删除所选项目")+" · "+records.length+" 项",
    (empty?"<p>包含当前图库回收站所有页面及被筛选隐藏的项目。</p>":"")+
    trashList(records.map(p=>p.name))+
    (real?'<p class="note">仅删除副本会永久移除图库内的文件和整理信息，保留磁盘原件。</p>'+
      (canPick?'<p class="note">如需同时删除原件，请选择导入时的目录。核对内容后还需再次确认。</p>':
        '<p class="note">当前环境无法获得原件目录写权限，只能删除副本。</p>')
      :"<p>将永久移除所选示例及其整理信息，不涉及磁盘原件。</p>"),
    real?"仅删除副本":"删除示例",
    async()=>{trashBusy("正在清理图库…");await finishRemoval({removed},0,real?"副本":"示例");},
    canPick?()=>chooseOriginals(records):null);
}
