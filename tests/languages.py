"""Check bilingual and English screens, preserving manuscript state across modes."""
import sys
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright,expect
base=Path(__file__).resolve().parent
sys.path.insert(0,str(base/'fixtures'))
from verify import verify
out=base/'test-out'
out.mkdir(exist_ok=True)
url=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('chromium'))
    page=browser.new_page(accept_downloads=True)
    page.set_default_timeout(5500)
    errors=[];req=[]
    page.on("pageerror",lambda e:errors.append(e))
    page.on("console",lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('request',lambda r:req.append(r.url[:128]))
    page.goto(url)
    page.evaluate("document.fonts.ready")
    req.clear()
    loc=lambda id:page.locator('#'+id)
    click=lambda id:loc(id).click()
    def snap(key):
        page.screenshot(path=out/(key+'.png'),full_page=True)
    for lang in ['both','en','zh']:
        loc("language").select_option(lang)
        for w in [320,390,560,768,852,1024,1160,1280,1440]:
            page.set_viewport_size(dict(width=w,height=840))
            dims=page.evaluate("""()=>[document.body.scrollWidth,...['header','.sheet','.tools','.bottom','.row','.options','footer'].map(s=>{const n=document.querySelector(s);return n.scrollWidth-n.clientWidth})]""")
            if any(v>2 for v in dims[1:]) or dims[0]>w+1:print("overflow",lang,w,dims)
            assert dims[0]<=w+1
            if w in (390,1280,852):snap(f'{lang}-{w}')
            if w not in (320,390,1280): continue
            for button in ['options','rules','help','privacy']:
                if not loc(button).is_visible():continue
                click(button)
                expect(loc("modal")).to_be_visible()
                assert loc("modal").evaluate('e=>e.scrollWidth<=e.clientWidth+1')
                if lang=='both':
                    assert loc("modal").locator('.pair>[lang=en]:visible').count()>1
                    assert loc("modal").locator('.pair>[lang=zh-CN]:visible').count()>1
                if lang=='en':
                    assert loc("modal").locator('.pair>[lang=zh-CN]:visible').count()==0
                if lang=='zh':
                    assert loc("modal").locator('.pair>[lang=en]:visible').count()==0
                if w==390 and lang!='zh':snap(f'{lang}-{button}')
                click('close')
    loc('language').select_option('both')
    click("sample");click('start')
    expect(loc('dialogBody')).to_contain_text('原文校验通过')
    expect(loc('dialogBody')).to_contain_text('Text verified')
    snap('both-report');click('close');click('clear')
    loc('upload').set_input_files(base/'fixtures/tracked.docx')
    expect(loc("error")).to_contain_text('tracked changes')
    loc('language').select_option('en')
    assert '修订' not in loc('error').inner_text()
    doc=base/'fixtures/linked.docx'
    data=page.evaluate("""(data)=>{let dt=new DataTransfer;dt.items.add(new File([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],'bilingual.docx'));document.getElementById('drop').dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true}));}""",__import__('base64').b64encode(doc.read_bytes()).decode())
    expect(loc('filename')).to_have_text('bilingual.docx')
    page.locator('.journal').nth(1).click()
    expect(loc('jump')).to_contain_text('Endnotes 1')
    click('options')
    page.locator('#fields select').nth(1).select_option('11')
    page.get_by_role("button",name="Apply",exact=True).click()
    expect(loc('summary')).to_contain_text('11 pt')
    for lang in ['zh','both','en']:
        loc('language').select_option(lang)
        expect(loc('filename')).to_have_text('bilingual.docx')
        expect(loc('summary')).to_contain_text('11 pt')
        assert page.locator('[name=journal]:checked').get_attribute('value')=='mc'
        assert '清代江南' in loc('page').inner_text()
    click('start')
    expect(loc('dialogBody')).to_contain_text('Converted 1 note to endnotes')
    with page.expect_download() as download:
        page.get_by_role('button',name='Download Word copy').click()
    dest=out/'bilingual.docx'
    download.value.save_as(dest)
    verify(doc,dest)
    assert not req,req
    assert not errors, errors
    print('Bilingual, English and Chinese screens passed. Drag/drop and language switching preserved the manuscript.')
    browser.close()
