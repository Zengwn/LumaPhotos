"""Test a renamed photo across two user profiles and standalone HTML."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,subprocess,tempfile,time,sys
root=Path(__file__).resolve().parents[1]
single=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'Luma.html'
def check(pw,d,desktop,first):
 src=d/'src';src.mkdir()
 for n in ['one.png' if first else 'renamed.png']:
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
  p.on('console',lambda e:print('log',e.text[:200]) if e.type in ['error','warning'] else None)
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
   wait('visible.length===1 && !busyScan')
  else:
   p.locator('#files').set_input_files(str(src/'renamed.png'))
   wait('visible.length===1 && !importing')
  if first:
   p.evaluate('''async()=>{
   const x=visible[0];
   Object.assign(x,{labels:["旅行"],faces:["人物 ABC-01"],tags:["来源"],analyzed:true,note:"源备注",fav:true,adj:[5,0,0]});
   await save([x]);albums.push({name:"测试相册",root:linked,ids:[x.id],rule:"",id:uid()});
   prefs.theme="dark";await save();window.download=async url=>{window.backed=await (await fetch(url)).text()};settings();
   }''')
   click('[data-do=makeBackup]');wait('!!window.backed')
   backup.write_text(p.evaluate('window.backed'))
   assert str(src) not in backup.read_text()
  else:
   p.evaluate('''async()=>{const x=visible[0];x.note="本地备注";x.tags=["本地"];await save([x]);settings();}''')
   with p.expect_file_chooser() as fc:click('[data-do=loadBackup]')
   fc.value.set_files(str(backup))
   wait('!!document.querySelector("#restorePrefs")')
   print(p.locator('dialog').inner_text(),flush=True)
   assert '匹配 1 / 1' in p.locator('dialog').inner_text()
   click('[data-do=applyBackup]');wait('!dialog.open && visible.some(p=>p.name==="renamed.png") && prefs.theme==="dark"');p.reload()
   wait('typeof visible!=="undefined" && visible.some(p=>p.name==="renamed.png")')
   print(p.evaluate('[prefs.theme,visible.find(p=>p.name==="renamed.png").tags,visible.find(p=>p.name==="renamed.png").note,visible.find(p=>p.name==="renamed.png").labels,visible.find(p=>p.name==="renamed.png").faces]'))
   assert p.evaluate('''prefs.theme==="dark"&&visible.find(p=>p.name==="renamed.png").tags.length===2&&visible.find(p=>p.name==="renamed.png").note==="本地备注"&&visible.find(p=>p.name==="renamed.png").labels[0]==="旅行"&&visible.find(p=>p.name==="renamed.png").faces[0]==="人物 ABC-01"&&visible.find(p=>p.name==="renamed.png").fav&&visible.find(p=>p.name==="renamed.png").adj[0]===5&&albums.find(a=>a.name==="测试相册").ids.includes(visible.find(p=>p.name==="renamed.png").id)''')
 finally:
  proc.terminate()
  try:proc.wait(timeout=4)
  except subprocess.TimeoutExpired:proc.kill()
with sync_playwright() as pw,tempfile.TemporaryDirectory() as base:
 backup=Path(base)/"sample.json"
 for desktop,first in [(True,True),(True,False),(False,False)]:
  with tempfile.TemporaryDirectory() as tmp:check(pw,Path(tmp),desktop,first)
 print("Backup and restore passed")
