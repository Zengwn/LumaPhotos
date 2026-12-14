"""Exercise the offline map and focus controls in a temporary profile."""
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
 port=9322+int(desktop)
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
  p.evaluate("go('map')")
  wait('!!document.querySelector(".marker")')
  print(p.evaluate('[atlasView.zoom,atlasView.x,atlasView.y]'))
  assert p.evaluate('atlasView.zoom>1')
  click('[data-do=mapReset]')
  assert p.evaluate('atlasView.zoom===1')
  click('[data-do=mapFocus]')
  assert p.evaluate('atlasView.zoom>1')
  p.evaluate('visible=[{lat:0,lon:0,demo:35}];atlas()')
  assert p.evaluate('atlasView.zoom===16 && document.querySelectorAll(".marker").length===1')
  p.evaluate('visible=[];atlas()')
  assert "还没有定位信息" in p.locator('#wall').inner_text()
  print("Map UI passed")
 finally:
  proc.terminate()
  try:proc.wait(timeout=4)
  except subprocess.TimeoutExpired:proc.kill()
with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
 check(pw,Path(tmp),False,False)
