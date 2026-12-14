"""Check bundled AI, group matching, map, and search using only demo images."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parent.parent
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=sys.argv[1] if len(sys.argv)>1 else None)
    page=browser.new_page()
    page.goto((base/'index.html').as_uri())
    page.locator('.shot').first.wait_for()
    value=page.evaluate("""async()=>{
      prefs.gpu='cpu'
      const photo=async id=>{
       const img=new Image()
       img.src=asset(id)
       await img.decode()
       return img
      }
      const centers=[],groups=[]
      for(const id of [35,35,42]){
       const r=await smart.predict(await photo(id),false,true)
       groups.push(cluster(r.vectors[0],centers,'TEST'))
      }
      const dog=await smart.predict(await photo(129),true,false)
      const found=matches({...byId('d129'),labels:dog.labels},'有一只小狗的照片')
      go('map')
      return {groups,found,pins:document.querySelectorAll('.marker').length}
    }""")
    print(value)
    assert value['groups'][0]==value['groups'][1]!=value['groups'][2]
    assert value['found'] and value['pins']>0
    browser.close()
