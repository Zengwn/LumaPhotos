"""Exercise the desktop UI with a disposable profile, temporary photos and native file copying."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,time,tempfile,os
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
 d=Path(tmp)
 src=d/'2020年8月15日'
 src.mkdir()
 dest=d/'output';dest.mkdir()
 icon=(root/'assets/icon.png').read_bytes()
 for i in range(205):(src/f'IMG_20240401_121100_{i:04}.png').write_bytes(icon)
 harness=d/'test.cjs'
 harness.write_text("""const {dialog,clipboard,app}=require('electron');
 dialog.showOpenDialog=async(_,options)=>({canceled:false,filePaths:[options.title.includes("复制")?process.env.DEST:process.env.SRC]});
 const originalWrite=clipboard.write.bind(clipboard);
 clipboard.write=async (...args)=>{
   await originalWrite(...args);
   const result=await clipboard.read();
   const type=result[0].types.find(t=>t.includes("text/uri-list"));
   if(!type)throw Error("File selection missing from clipboard: "+result[0].types.join(","));
   const uris=await (await result[0].getType(type)).text();
   require("fs").writeFileSync(process.env.CLIP,uris);
 };
 require(process.cwd()+'/main.cjs');
 """)
 env={**os.environ,'SRC':str(src),'DEST':str(dest),'CLIP':str(d/'clip.txt')}
 log=open(d/'electron.log','w')
 el=subprocess.Popen([root/'node_modules/electron/dist/electron','--no-sandbox','--ozone-platform=x11' if os.environ.get('LUMA_X11_TEST') else '--ozone-platform=headless','--disable-gpu','--user-data-dir='+str(d/'data'),'--remote-debugging-port=9263',harness],cwd=root,env=env,stderr=log)
 try:
  for i in range(55):
   try:b=pw.chromium.connect_over_cdp('http://127.0.0.1:9263',timeout=1000);break
   except Exception:
    if i==54:raise
    time.sleep(.2)
  p=b.contexts[0].pages[0];p.set_default_timeout(10000)
  errors=[];p.on("pageerror",lambda e:errors.append(str(e)));p.on("console",lambda x:print('log',x.text[:200]) if x.type in ['error','warning'] else None)
  p.locator('.shot').first.wait_for()
  def until(expression):
   for _ in range(200):
    if p.evaluate(expression):return
    p.wait_for_timeout(60)
   raise AssertionError(expression)
  def do(s):p.locator('[data-do="'+s+'"]:visible').first.click()
  do('import');do('link')
  until('shelf.total===205 && visible.length===100')
  assert p.evaluate('visible.every(p=>p.date==="2020-08-15"&&p.timeSource==="folder")')
  print('Date folder wins, 205 items',flush=True)
  for page in [100,200,100,0]:
   p.wait_for_timeout(600)
   if page==100 and p.evaluate("pageOffset===200"):p.locator('main').hover();p.mouse.wheel(0,-600)
   else:p.evaluate('main.scrollTop=' + ('0' if page==0 else 'main.scrollHeight'))
   until('pageOffset==='+str(page)+' && !!displayKey')
   if page==0:assert p.evaluate("main.scrollHeight-main.scrollTop-main.clientHeight<2")
  print('Paging both directions passed',flush=True)
  p.wait_for_timeout(600)
  cells=p.locator('.shot')
  for i in [99,98]:cells.nth(i).click(modifiers=['Control'])
  cells.nth(98).click(button="right")
  assert '2 个项目' in p.locator('#pop').inner_text()
  p.locator('[data-do=copyFiles][data-val=to]').click()
  until('!copying && document.getElementById("toast").innerText.includes("目标文件夹 2")')
  assert len(list(dest.iterdir()))==2
  cells.nth(95).click(button="right")
  assert '1 个项目' in p.locator('#pop').inner_text()
  p.locator('[data-do=copyFiles][data-val=to]').click()
  until('!copying')
  assert len(list(dest.iterdir()))==3
  cells.nth(95).click(button="right")
  p.locator('[data-do=copyFiles][data-val=to]').click()
  until('!copying')
  assert len(list(dest.iterdir()))==4 and all(f.read_bytes()==icon for f in dest.iterdir())
  print("Multi/single copy and collision passed",flush=True)
  cells.nth(98).click(button='right')
  p.locator('[data-do=copyFiles][data-val=clipboard]').click()
  until('!copying')
  print("Clipboard",p.locator('#toast').inner_text(),flush=True)
  assert '剪贴板 2' in p.locator('#toast').inner_text()
  import urllib.parse
  clip=[Path(urllib.parse.unquote(urllib.parse.urlparse(line).path)) for line in (d/'clip.txt').read_text().splitlines()]
  print('Clipboard items',repr((d/'clip.txt').read_bytes())[:550])
  assert len(clip)==2 and all(f.parent==src and f.read_bytes()==icon for f in clip)
  if os.environ.get('LUMA_X11_TEST'):
   import urllib.parse
   data=subprocess.check_output(['xclip','-selection','clipboard','-o','-target','text/uri-list'],timeout=5).decode()
   files=[Path(urllib.parse.unquote(urllib.parse.urlparse(line).path)) for line in data.splitlines()]
   assert len(files)==2 and all(f.parent==src and f.read_bytes()==icon for f in files),data
   print("X11 clipboard verified")
  p.keyboard.press('Escape')
  # Stub the expensive inference only. The actual model is exercised by ai_test.py.
  p.evaluate('''smart.setup=async()=>{};smart.predict=async()=>({labels:["回归测试"],vectors:[]})''')
  do('ai');do('analyze');do('backgroundAI')
  assert p.evaluate('aiBusy&&aiBackground&&!query.disabled')
  p.locator('nav [data-val=tags]').click()
  until('!aiBusy && !!displayKey')
  assert "回归测试" in p.locator('#wall').inner_text(),p.locator('#wall').inner_text()
  print('AI continued, tag groups reloaded',flush=True)
  assert not errors,errors
 except:
  if 'p' in locals():
   print(p.locator("body").inner_text()[:390],errors)
  print((d/'electron.log').read_text()[-420:])
  raise
 finally:
  el.terminate()
  try:el.wait(timeout=3)
  except:el.kill()
