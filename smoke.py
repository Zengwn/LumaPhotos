"""Exercise the offline library with a temporary Chromium profile."""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=sys.argv[1] if len(sys.argv)>1 else None)
    page = browser.new_page(viewport={'width':1350,'height':880})
    errors = []
    page.on('pageerror',lambda e:errors.append(e))
    page.goto((root / 'index.html').as_uri())
    def click(name):
        page.locator(f'[data-do="{name}"]:visible').first.click()
    page.locator('.shot').first.wait_for()
    assert page.locator('.shot').count() == 55
    click('open')
    click('edit')
    page.locator('canvas').wait_for()
    with page.expect_download() as result:
        click('export')
    assert result.value.suggested_filename.endswith('.png')
    page.keyboard.press('Escape')
    click('new')
    page.fill('#alName','Test')
    page.fill('#alRule','东京 2026')
    click('create')
    page.locator('h1:text("Test")').wait_for()
    assert page.locator('.shot').count() == 5
    icon = root / 'assets' / 'icon.png'
    page.set_input_files('#files',[icon,icon])
    page.locator('#toast:text("跳过 1 个重复文件")').wait_for()
    page.reload()
    page.locator('.shot').first.wait_for()
    assert page.locator('.shot').count() == 1
    click('select')
    click('every')
    click('trash')
    page.locator('.empty').wait_for()
    page.locator('nav [data-val="trash"]').click()
    click('open')
    click('restore')
    page.locator('#viewer').wait_for(state='hidden')
    page.locator('nav [data-val="all"]').click()
    assert page.locator('.shot').count() == 1
    assert not errors,errors
    print('Luma smoke test passed')
    browser.close()
