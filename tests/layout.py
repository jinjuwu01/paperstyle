"""Check that the page and its dialogs fit every common width without horizontal overflow."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
base=Path(__file__).resolve().parent
sys.path.insert(0,str(base))
from browser import chrome
out=base/'test-out'
out.mkdir(exist_ok=True)
url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=chrome(),args=['--disable-background-networking','--disable-component-update'])
    page=browser.new_page()
    page.set_default_timeout(5500)
    errors=[];req=[]
    page.on('pageerror',lambda e:errors.append(e))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('request',lambda r:req.append(r.url[:128]))
    page.goto(url)
    page.evaluate('document.fonts.ready')
    req.clear()
    loc=lambda id:page.locator('#'+id)
    for w in [320,390,560,768,900,1024,1160,1280,1440]:
        page.set_viewport_size(dict(width=w,height=860))
        page.wait_for_timeout(120)
        dims=page.evaluate("""()=>[document.documentElement.scrollWidth,...['.masthead','.intro','.controls','.tools','.bottom','#journals','.roadGrid','.qa','.foot'].map(s=>{const n=document.querySelector(s);return n.scrollWidth-n.clientWidth})]""")
        if any(v>2 for v in dims[1:]) or dims[0]>w+1:print('overflow',w,dims)
        assert dims[0]<=w+1,(w,dims)
        if w in (390,900,1440):page.screenshot(path=out/f'layout-{w}.png',full_page=True)
        if w not in (320,390,1280):continue
        for button in ['journalPick','options','rules','checkStatus','start']:
            loc(button).click()
            expect(loc('modal')).to_be_visible()
            assert loc('modal').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(w,button)
            assert loc('dialogBody').evaluate('e=>e.scrollWidth<=e.clientWidth+1'),(w,button)
            if w==390:page.screenshot(path=out/f'dialog-{button}-{w}.png')
            page.keyboard.press('Escape')
            expect(loc('modal')).to_be_hidden()
    assert not req,req
    assert not errors,errors
    print('Layout fits from 320 to 1440 pixels, dialogs included.')
    browser.close()
