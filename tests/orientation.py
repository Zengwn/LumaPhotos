"""Test asymmetric EXIF fixtures through the library, viewer and PNG encoder."""
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
import os, tempfile, subprocess, time, base64
root = Path(__file__).resolve().parents[1]
# Original corners in reading order are red, green, blue and yellow.
expected = ["RGBY","GRYB","YBGR","BYRG","RBGY","BRYG","YGBR","GYRB"]
def fixture(tag):
    im=Image.new('RGB',(128,80))
    draw=ImageDraw.Draw(im)
    for i,c in enumerate(["red","lime","blue","yellow"]):
        x,y=i%2*64,i//2*40
        draw.rectangle((x,y,x+63,y+39),fill=c)
    exif=Image.Exif()
    if tag is not None: exif[274]=tag
    exif[34665]={36867:"1960:01:01 12:00:00"}
    import io
    out=io.BytesIO()
    im.save(out,'JPEG',quality=96,exif=exif)
    return base64.b64encode(out.getvalue()).decode()
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    d=Path(tmp)
    test=d/'start.cjs'
    test.write_text("""const {app,BrowserWindow}=require('electron');let win;
app.whenReady().then(()=>{win=new BrowserWindow({width:1200,height:800});win.loadFile(process.cwd()+'/index.html');});""")
    opts=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if os.getenv('LUMA_TEST_GL') else ['--disable-gpu']
    el=subprocess.Popen([root/'node_modules/electron/dist/electron','--no-sandbox','--ozone-platform=headless',*opts,'--user-data-dir='+str(d/'data'),'--remote-debugging-port=9280',test],cwd=root,stderr=subprocess.DEVNULL)
    try:
        for i in range(65):
            try:b=pw.chromium.connect_over_cdp('http://127.0.0.1:9280',timeout=1000);break
            except Exception:
                if i==64:raise
                time.sleep(.2)
        p=b.contexts[0].pages[0]
        p.on('pageerror',lambda e:print(str(e)[:250]))
        p.on('console',lambda e:print(e.text[:260]) if e.type=='error' else None)
        p.locator('.shot').first.wait_for(state='attached',timeout=25000)
        p.evaluate('mode=>prefs.gpu=mode','default' if os.getenv('LUMA_TEST_GL') else 'cpu')
        for tag in [*range(1,9),None,9]:
            answer=p.evaluate("""async ([tag,data])=>{
              const a=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
              const f=new File([a],'fixture.jpg',{type:"image/jpeg"});
              const corners=async element=>{
                const img=element instanceof Blob ? await createImageBitmap(element) : element;
                const canvas=document.createElement("canvas");
                const w=canvas.width=img.naturalWidth||img.width, h=canvas.height=img.naturalHeight||img.height;
                const c=canvas.getContext("2d",{willReadFrequently:true});
                c.drawImage(img,0,0);
                const code=[[1,1],[3,1],[1,3],[3,3]].map(([x,y])=>{
                  const [r,g,b]=c.getImageData(x*w/4,y*h/4,1,1).data;
                  return r>190&&g>190?"Y":r>190?"R":g>190?"G":b>190?"B":"?";
                }).join("");
                if(img!==element)img.close();
                return [w,h,code];
              };
              const record=await mediaInfo(f);
              await write([["media",record.id,f]]);
              items.push(record);
              sequence=[record];
              await show(record.id,"info");
              const dims=$("#dims")?.textContent;
              const viewer=await corners($("#screen .media"));
              await show(record.id,"edit");
              const canvas=$("#screen canvas");
              const png=await new Promise(ok=>canvas.toBlob(ok,"image/png"));
              const out={orientation:record.orientation,thumb:await corners(record.thumb),
                viewer,png:await corners(png),dims,driver:renderer.actual(canvas),date:record.date};
              if(!(await original(record)).size || !new Uint8Array(await (await original(record)).arrayBuffer()).every((v,i)=>v===a[i])) throw Error("Original changed");
              release();
              if(tag===6){
                const old={...record,orientation:undefined,w:128,h:80,thumb:"stale"};
                await write([["photos",old.id,{...old,note:"retain me",date:"1956-10-01"}]]);
                await Promise.all([getPreview(old),getPreview(old)]);
                const saved=await read("photos",old.id);
                if(saved.w!==80 || saved.h!==128 || saved.note!=="retain me" ||
                  saved.date!=="1956-10-01" || (await corners(saved.thumb))[2]!=="BRYG")
                  throw Error("Copy thumbnail migration failed");
                const linkedRow={id:"r77",linked:true,name:f.name,size:f.size,mtime:1,root:1};
                await write([["thumbs","r77",{k:"r77-1-"+f.size,thumb:"stale"}]]);
                window.localFiles={run:async()=>a};
                await getPreview(linkedRow);
                const cached=await read("thumbs","r77");
                if(cached.w!==80 || cached.h!==128 || (await corners(cached.thumb))[2]!=="BRYG")
                  throw Error("Linked thumbnail migration failed");
                delete window.localFiles;
              }
              return out;
            }""",[tag,fixture(tag)])
            print(tag,answer,flush=True)
            n=tag if tag in range(1,9) else 1
            want=[*( (80,128) if n>=5 else (128,80)),expected[n-1]]
            assert answer['thumb']==answer['viewer']==answer['png']==want
            assert answer['orientation']==n and answer['date']=='1960-01-01'
            assert ('EXIF' in answer['dims'])==(n>1)
            if os.getenv('LUMA_TEST_GL'):assert 'WebGL' in answer['driver']
        p.goto((root/"mobile/Shared/index.html").as_uri())
        p.wait_for_function("typeof entryFromAsset==='function' && !!db")
        for tag in range(1,9):
            values=p.evaluate("""async data=>{
              const record=entryFromAsset({id:"test",name:"fixture.jpg",w:128,h:80});
              imageSource=async()=>"data:image/jpeg;base64,"+data;
              sequence=[record];
              prefs.gpu="cpu";
              await show(record.id,"info");
              const dims=$("#dims").textContent;
              await show(record.id,"edit");
              const canvas=$("#screen canvas"),w=canvas.width,h=canvas.height;
              const c=canvas.getContext("2d");
              const code=[[1,1],[3,1],[1,3],[3,3]].map(([x,y])=>{
                const [r,g,b]=c.getImageData(x*w/4,y*h/4,1,1).data;
                return r>190&&g>190?"Y":r>190?"R":g>190?"G":b>190?"B":"?";
              }).join("");
              release();
              return [dims,code];
            }""",fixture(tag))
            assert values==["80 × 128" if tag>=5 else "128 × 80",expected[tag-1]],(tag,values)
        print("Mobile preview and edit orientation passed")
    finally:
        el.terminate()
        try:el.wait(timeout=5)
        except subprocess.TimeoutExpired:el.kill()
