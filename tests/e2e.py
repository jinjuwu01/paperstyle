from pathlib import Path
from shutil import which
import sys,zipfile
from playwright.sync_api import sync_playwright, expect
from lxml import etree
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'fixtures'))
from verify import verify
out=root/'test-out'
out.mkdir(exist_ok=True)
host=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=which('chromium'))
 for device in ['desktop','mobile','offline']:
    print(device)
    errors=[];requests=[]
    page=b.new_page(viewport=dict(width=390,height=845) if device=='mobile' else dict(width=1280,height=800),accept_downloads=True)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda r:requests.append(r.url[:100]))
    page.on("console",lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
    page.set_default_timeout(6500)
    page.goto(host+'PaperStyle.html' if device=='offline' else host)
    if device=='desktop':
       with page.expect_download() as d:
          page.locator('#offline').click()
       d.value.save_as(out/'downloaded.html')
       assert (out/'downloaded.html').read_bytes()==(root.parent/'docs/PaperStyle.html').read_bytes()
    if device=='offline': page.context.set_offline(True)
    requests.clear()
    expect(page.locator('h1')).to_contain_text('Manuscript Formatter')
    page.locator('#language').select_option('zh')
    btn=lambda txt:page.get_by_role('button',name=txt,exact=True)
    loc=lambda id:page.locator('#'+id)
    click=lambda id:loc(id).click()
    def settle():
       expect(loc("busy")).to_be_hidden()
       assert loc('error').is_hidden(),loc('error').text_content()
    def shot(k):
       if device!='offline':page.screenshot(path=out/f'{device}-{k}.png')
    def save(path,kind):
       with page.expect_download() as d: btn("下载 Word 副本").click()
       assert d.value.suggested_filename.endswith('.docx')
       dest=out/(device+'-'+kind+'.docx')
       d.value.save_as(dest)
       verify(path,dest)
       click('close')
       with zipfile.ZipFile(dest) as z:
          doc=etree.fromstring(z.read('word/document.xml'))
          ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
          sizes=doc.xpath('//w:r[w:t]/w:rPr/w:sz/@w:val',namespaces=ns)
          spacing=doc.xpath('//w:pPr/w:spacing/@w:line',namespaces=ns)
          print('Sizes:',set(sizes),'Spacing:',set(spacing))
          assert set(sizes)==({'22'} if kind=='custom' else {'24'})
          assert set(spacing)==({'360'} if kind=='custom' else {'480'})
          if kind=='sample':
             assert doc.xpath('//w:sectPr/w:pgSz/@w:w',namespaces=ns)==['12240']
             assert doc.xpath('//w:sectPr/w:pgMar/@w:left',namespaces=ns)==['1440']
             assert len(doc.xpath('//w:ind[@w:hanging="720"]',namespaces=ns))==2
          if kind=='mc':
             assert len(doc.xpath('//w:endnoteReference',namespaces=ns))==1
             assert doc.xpath('//w:pageBreakBefore/@w:val',namespaces=ns)==['1']
    click('orig');expect(loc('orig')).to_have_attribute('aria-pressed','true')
    click('after');click('more');assert loc('ratio').text_content()=='110%'
    click('less');click('expand');expect(loc('large')).to_be_visible()
    page.keyboard.press('Escape');expect(loc('large')).to_be_hidden()
    expect(page.locator('#workspace #proof')).to_be_visible()
    page.locator('#jump button').last.click()
    page.wait_for_timeout(550)
    assert page.locator('.viewport').evaluate('x=>x.scrollTop')>0
    click('start');btn('使用示例').click()
    expect(loc('dialogBody')).to_contain_text('原文校验通过')
    shot('report');save(root.parent/'src/sample.docx','sample')
    click('clear')
    for file,keyword in [('fake.pdf','请上传'),('fake.docx','无法读取'),('tracked.docx','修订')]:
      loc('upload').set_input_files(str(root/'fixtures'/file) if file.startswith('tracked') else {'name':file,'mimeType':'application/octet-stream','buffer':b'not-a-document'})
      expect(loc('error')).to_contain_text(keyword)
    doc=root/'fixtures/linked.docx'
    loc('upload').set_input_files(doc);expect(loc('filename')).to_have_text(doc.name)
    settle()
    page.locator('.journal').nth(1).click()
    expect(loc('jump')).to_contain_text('尾注 1');settle()
    click('start');expect(loc('dialogBody')).to_contain_text('转换为尾注');shot('customdoc')
    save(doc,'mc')
    click('options');shot('opts')
    page.locator('#fields select').nth(1).select_option('11')
    page.locator('#fields select').nth(2).select_option('1.5')
    btn('应用设置').click();expect(loc('summary')).to_contain_text('11 pt');settle()
    click('start');save(doc,'custom')
    click('guides');click('licTab');btn('选用此期刊').click();expect(loc('summary')).to_contain_text('12 pt');settle()
    click('clear')
    loc('upload').set_input_files(root/'fixtures/both.docx')
    expect(loc('filename')).to_have_text('both.docx')
    click('start');expect(loc('dialogBody')).to_contain_text('文稿同时含有脚注和尾注')
    click('close');click('clear')
    for i in ['rules','help','about','credits']:
       click(i);expect(loc('modal')).to_be_visible();click('close')
    click('sample');expect(loc('filename')).to_have_text('示例论文.docx')
    assert not requests,requests
    assert not errors,errors
    print('All tests passed, zero network requests after load.')
    page.close()
 b.close()
