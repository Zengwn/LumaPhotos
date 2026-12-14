"""Exercise both bridge protocols with synthetic metadata. Requires Playwright."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,base64,json
root=Path(__file__).resolve().parents[1]/"Shared"
def check(b,apple):
    p=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,locale='zh-CN')
    p.set_default_timeout(7500)
    errors=[]
    p.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',str(e)[:230])))
    p.on('console',lambda msg:print('LOG',msg.text[:180]) if msg.type=='error' else None)
    img=base64.b64encode((root/'assets/icon.png').read_bytes()).decode()
    script='''window.testState="denied";window.requestsLog=[];window.libraryCount=369;
    function result(op,id){
      requestsLog.push(op);
      if(op=="scan")return {access:testState,total:testState=="denied"?0:libraryCount};
      if(op=="page")return Array.from({length:Math.min(300,libraryCount-Number(id))},(_,j)=>{let i=Number(id)+j;return {id:"p"+i+"_1",name:i===1?"Unknown.jpg":"IMG_20240229_174528.jpg",modified:1609459200000,added:1609459200000+i,taken:i===2?1712600000000:0,folder:i%2?"相机":"截图",w:300,h:300,seconds:i===3?21:0,video:i===3}})
      if(op==="preview"||op==="full")return "__DATA__";
      return true;
    }
    '''.replace('__DATA__',img)
    if apple:script+='''window.webkit={messageHandlers:{library:{postMessage:async ({op,id})=>result(op,id)}}};'''
    else:
        script+='''window.LocalAlbum={call(n,op,id){setTimeout(()=>albumReply(n,result(op,id)),0)}};'''
        for name in ['preview','full']:p.route('**/'+name+'/*',lambda r:r.fulfill(body=base64.b64decode(img),content_type='image/jpeg'))
    p.add_init_script(script)
    p.goto((root/'index.html').as_uri())
    def tap(sel):p.locator(sel).first.tap()
    p.locator('.access [data-do=authorize]').wait_for()
    assert p.evaluate('requestsLog[0]')=='authorize'
    p.evaluate("testState='limited'");tap('.access [data-do=authorize]')
    p.locator('.shot').first.wait_for()
    p.wait_for_timeout(500)
    print(b.browser_type.name,p.evaluate('[visible.length,document.querySelectorAll(".shot").length,requestsLog.slice(0,9),[...db.objectStoreNames]]'))
    p.screenshot(path='/tmp/'+b.browser_type.name+'.png')
    assert p.locator('.shot').count()==180
    p.evaluate('prefs.locate=true')
    assert p.evaluate('entryFromAsset({id:"dated",name:"20210122.jpg",taken:1712600000000,path:"DCIM/2020-02-08/Camera/"}).date==="2020-02-08"')
    assert p.evaluate('entryFromAsset({id:"album",name:"20210122.jpg",taken:1712600000000,folders:["Camera","1998年"]}).date==="1998"')
    assert p.evaluate('entryFromAsset({id:"valid",name:"20210122.jpg",taken:new Date(1960,0,1).getTime()}).date==="1960-01-01"')
    assert p.evaluate('entryFromAsset({id:"bad",name:"20210122.jpg",taken:new Date(1959,11,31).getTime()}).timeSource==="filename"')
    assert p.evaluate('entryFromAsset({id:"p900",name:"20210122.jpg",folder:"2020-02-08",lat:31.23,lon:121.47}).date==="2020-02-08"')
    assert p.evaluate('entryFromAsset({id:"p900",name:"20210122.jpg",folder:"2020-02-08",lat:31.23,lon:121.47}).place.includes("上海")')
    p.evaluate('main.scrollTop=main.scrollHeight');p.wait_for_timeout(420)
    assert p.locator('.shot').count()==360
    p.evaluate('main.scrollTop=0');p.wait_for_timeout(500)
    assert p.evaluate('items[0].date==="2024-02-29"&&items[0].time==="17:45:28"&&items[0].timeSource==="filename"&&items[1].timeSource==="modified"&&items[2].timeSource==="system"')
    assert p.evaluate('document.querySelectorAll("input[type=file]").length')==0
    assert p.evaluate('[...db.objectStoreNames]')==['annotations','config']
    assert p.evaluate('document.querySelector(".shot img").naturalWidth')>50
    tap('.shot');p.locator('#screen .media').wait_for()
    tap('#viewer [data-do=like]');tap('#viewer [data-do=exit]')
    tap('#tabs [data-val=fav]');assert p.locator('.shot').count()==1
    tap('.shot');tap('#viewer [data-do=trash]');p.locator('#viewer').wait_for(state="hidden")
    assert p.evaluate('items.filter(p=>p.trash).length')==1
    tap('#tabs [data-val=more]');tap('aside [data-val=trash]');tap('.shot');tap('#viewer [data-do=restore]')
    p.locator('#viewer').wait_for(state="hidden")
    tap('#tabs [data-val=albums]');tap('[data-do=systemAlbum]')
    assert p.evaluate('visible.every(p=>p.folder===route.key)')
    tap('#tabs [data-val=all]')
    assert p.evaluate('async()=>{const a=await read("annotations");return a.length===1&&a[0].fav&&!a[0].trash&&!("name" in a[0])&&!("thumb" in a[0])}')
    p.evaluate('libraryCount=8;testState="full";window.libraryForeground()');p.wait_for_timeout(950)
    assert p.locator('.shot').count()==8
    p.evaluate('testState="denied";window.libraryForeground()');p.wait_for_timeout(820)
    assert not p.locator('.shot').count()
    p.reload();p.locator('.access').wait_for()
    assert p.evaluate('requestsLog[0]')=='scan'
    p.evaluate('testState="full"');tap('[data-do=refresh]');p.locator('.shot').first.wait_for()
    assert p.evaluate('visible.filter(x=>x.fav).length')==1
    assert not errors,errors
    print(b.browser_type.name,'passed')
    b.close()
with sync_playwright() as pw:
    check(pw.chromium.launch(executable_path=sys.argv[1] if len(sys.argv)>1 else None),False)
    check(pw.webkit.launch(executable_path=os.environ.get('WEBKIT_BIN')),True)
