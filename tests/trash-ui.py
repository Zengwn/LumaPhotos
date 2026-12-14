"""Run with a disposable desktop profile and fake HTML directory handles."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,subprocess,tempfile,time,sys
root=Path(__file__).resolve().parents[1]
single=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'Luma.html'
def check(pw,d,desktop):
 src=d/'src';src.mkdir()
 for n in ['one.png','two.png','three.png','keep.png']:
  (src/n).write_bytes((root/'assets/icon.png').read_bytes())
 entry=d/'run.cjs'
 entry.write_text('''const {app,dialog,BrowserWindow}=require("electron");
 dialog.showOpenDialog=async()=>({canceled:false,filePaths:[process.env.SRC]});
 const answers=[0,1,1];
 dialog.showMessageBox=async(_,options)=>{
   if(options.defaultId!==0 || options.cancelId!==0 || !options.detail.includes(process.env.SRC))throw Error("Unsafe default");
   return {response:answers.shift()};
 };
 let win;
 if(process.env.HTML)app.whenReady().then(()=>{win=new BrowserWindow({width:1250,height:850,minWidth:780,minHeight:580});win.loadFile(process.env.HTML)});
 else require(process.cwd()+"/main.cjs");''')
 env={**os.environ,'SRC':str(src),'HTML':'' if desktop else str(single)}
 log=open(d/'electron.log','w')
 port=9276+int(desktop)
 proc=subprocess.Popen([root/'node_modules/electron/dist/electron','--no-sandbox','--ozone-platform=headless','--disable-gpu','--user-data-dir='+str(d/'data'),'--remote-debugging-port='+str(port),entry],env=env,cwd=root,stderr=log)
 try:
  for _ in range(90):
   try: b=pw.chromium.connect_over_cdp('http://127.0.0.1:'+str(port),timeout=1000);break
   except Exception:time.sleep(.2)
  p=b.contexts[0].pages[0];p.set_default_timeout(10000)
  p.on('pageerror',lambda e:print('error',str(e)[:250]))
  p.on('console',lambda e:print('log',e.text[:200]) if e.type=='error' else None)
  def wait(s):
   for _ in range(150):
    if p.evaluate(s):return
    p.wait_for_timeout(90)
   raise AssertionError(s)
  def click(s):
   print('click',s,flush=True)
   p.locator(s).first.click()
  p.set_viewport_size({'width':1280,'height':840})
  wait('document.querySelector(".shot")!==null')
  if desktop:
   click('[data-do=import]');click('[data-do=link]')
   wait('visible.length===4 && !busyScan')
   p.evaluate('''async()=>{const rows=visible.filter(x=>x.name!=="keep.png");rows.forEach(x=>x.trash=Date.now());await save(rows);go("trash")}''')
   wait('shelf.total===3 && visible.length===3')
   p.evaluate('openViewer(visible[0].id)')
   click('#viewer [data-do=purge]');wait('!deletingTrash')
   assert len(list(src.iterdir()))==4
   click('#viewer [data-do=purge]');wait('!deletingTrash&&shelf.total===2')
   assert len(list(src.iterdir()))==3
   click('[data-do=emptyTrash]');wait('!deletingTrash && shelf.total===0')
   assert [f.name for f in src.iterdir()]==['keep.png']
   print('Native cancel, single deletion and empty passed',flush=True)
  else:
   p.evaluate('''async()=>{
    prefs.demo=false;
    const rows=["first.jpg","second.jpg","other.jpg"].map((name,i)=>({...items[i],demo:false,id:"file"+i,orientation:1,name,folder:"单独导入",thumb:asset(35),trash:Date.now()}));
    items.push(...rows);
    await save(rows);
    await write(rows.map(r=>["media",r.id,new Blob([r.name])]));
    go("trash");
    window.disk=new Map(rows.map(p=>[p.name,p.name]));
    window.showDirectoryPicker=async()=>({name:"Camera",getFileHandle:async name=>({getFile:async()=>new File([disk.get(name)],name,{lastModified:1}),isSameEntry:async()=>true}),removeEntry:async name=>disk.delete(name)});
   }''')
   click('[data-do=emptyTrash]');click('dialog .foot [data-do=close]')
   assert p.evaluate('trashCopies().length===3&&disk.size===3')
   p.evaluate('selecting=true;selected=new Set(["file0","file1"]);render()')
   click('#batch [data-do=purge]');click('dialog [data-do=pickOriginals]')
   wait('document.querySelector("dialog h2")?.textContent.includes("原始文件")')
   assert p.evaluate('disk.size===3')
   click('dialog .foot [data-do=close]');assert p.evaluate('disk.size===3')
   click('#batch [data-do=purge]');click('dialog [data-do=pickOriginals]')
   wait('document.querySelector("dialog h2")?.textContent.includes("原始文件")')
   p.evaluate('disk.set("second.jpg","changed")')
   click('dialog [data-do=confirmTrash]');wait('!deletingTrash')
   assert p.evaluate('!disk.has("first.jpg") && disk.has("second.jpg") && disk.has("other.jpg") && trashCopies().length===2')
   click('dialog .foot [data-do=close]')
   p.evaluate('query.value="other";render()')
   click('[data-do=emptyTrash]');click('dialog [data-do=confirmTrash]');wait('!deletingTrash')
   assert p.evaluate('trashCopies().length===0&&disk.size===2')
   p.reload();wait('typeof db!=="undefined"&&db&&!!document.querySelector("#heading h1")')
   assert p.evaluate('trashCopies().length===0')
   print('Standalone confirmations, changed file, selected originals, copy-only empty and reload passed',flush=True)
 except:
  if 'p' in locals():print(p.locator('body').inner_text()[-450:],flush=True)
  raise
 finally:
  proc.terminate()
  try:proc.wait(timeout=4)
  except subprocess.TimeoutExpired:proc.kill()
with sync_playwright() as pw:
 for desktop in [True,False]:
  with tempfile.TemporaryDirectory() as tmp:check(pw,Path(tmp),desktop)
