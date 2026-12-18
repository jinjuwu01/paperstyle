"""End-to-end checks of the published page: desktop, mobile and the offline file."""
from pathlib import Path
import sys,zipfile
from playwright.sync_api import sync_playwright, expect
from lxml import etree
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'fixtures'))
sys.path.insert(0,str(root))
from verify import verify
from browser import chrome
out=root/'test-out'
out.mkdir(exist_ok=True)
host=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000/'
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
W='{%s}'%ns['w']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=chrome(),args=['--disable-background-networking','--disable-component-update'])
 for device in ['desktop','mobile','offline']:
    print(device)
    errors=[];requests=[]
    page=b.new_page(viewport=dict(width=390,height=845) if device=='mobile' else dict(width=1280,height=800),accept_downloads=True)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url[:100]))
    page.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
    page.set_default_timeout(6500)
    page.goto(host+'PaperStyle.html' if device=='offline' else host)
    if device=='desktop':
       with page.expect_download() as d:
          page.locator('#offline').click()
       d.value.save_as(out/'downloaded.html')
       assert (out/'downloaded.html').read_bytes()==(root.parent/'docs/PaperStyle.html').read_bytes()
    if device=='offline':
       page.context.set_offline(True)
       assert page.locator('#offline').is_hidden()
    requests.clear()
    expect(page.locator('h1')).to_contain_text('Format your manuscript')
    btn=lambda txt:page.get_by_role('button',name=txt,exact=True)
    loc=lambda id:page.locator('#'+id)
    click=lambda id:loc(id).click()
    def settle():
       expect(loc('busy')).to_be_hidden()
       assert loc('error').is_hidden(),loc('error').text_content()
    def shot(k):
       if device!='offline':page.screenshot(path=out/f'{device}-{k}.png')
    def choose(query):
       click('journalPick')
       page.locator('.jsearch').fill(query)
       page.keyboard.press('Enter')
       settle()
    def save(path,kind):
       with page.expect_download() as d: btn('Download Word file').click()
       name=d.value.suggested_filename
       assert name.endswith('.docx'),name
       dest=out/(device+'-'+kind+'.docx')
       d.value.save_as(dest)
       verify(path,dest)
       expect(loc('saved')).to_be_visible()
       click('close')
       with zipfile.ZipFile(dest) as z:
          doc=etree.fromstring(z.read('word/document.xml'))
       sizes=set(doc.xpath('//w:r[w:t]/w:rPr/w:sz/@w:val',namespaces=ns))
       spacing=set(doc.xpath('//w:pPr/w:spacing/@w:line',namespaces=ns))
       print(kind,name,'sizes',sizes,'spacing',spacing)
       assert sizes==({'22'} if kind=='custom' else {'24'})
       assert spacing==({'360'} if kind=='custom' else {'480'})
       return doc,name
    # Preview controls
    expect(loc('page')).to_contain_text('Merchant Networks')
    expect(loc('page').locator('.dim-left')).to_have_text('1 in')
    click('orig');expect(loc('orig')).to_have_attribute('aria-pressed','true')
    expect(loc('page').locator('.dim-left')).to_have_text('1.25 in')
    click('after');click('more');assert loc('ratio').text_content()=='110%'
    click('less');click('guides');expect(loc('page')).not_to_have_class('page guides');click('guides')
    click('expand');expect(loc('large')).to_be_visible()
    page.keyboard.press('Escape');expect(loc('large')).to_be_hidden()
    expect(page.locator('#formatter #proof')).to_be_visible()
    page.locator('#jump button').last.click()
    page.wait_for_timeout(600)
    assert page.locator('.viewport').evaluate('x=>x.scrollTop')>0
    # Sample for Late Imperial China
    click('start');btn('Use the sample').click()
    expect(loc('dialogBody')).to_contain_text('Text verified')
    expect(loc('dialogBody')).to_contain_text('Late Imperial China')
    shot('report')
    expect(loc('dialogBody')).to_contain_text('tracked changes in Word restores your original exactly')
    expect(loc('dialogBody')).to_contain_text('later citation shortened')
    doc,name=save(root.parent/'src/sample.docx','sample')
    assert name=='Sample manuscript - Late Imperial China.docx',name
    assert doc.xpath('//w:sectPr/w:pgSz/@w:w',namespaces=ns)==['12240']
    assert doc.xpath('//w:sectPr/w:pgMar/@w:left',namespaces=ns)==['1440']
    assert len(doc.xpath('//w:ind[@w:hanging="720"]',namespaces=ns))==2
    with zipfile.ZipFile(out/(device+'-sample.docx')) as z:
       foot=etree.fromstring(z.read('word/footnotes.xml'))
    assert foot.xpath('//w:ins[@w:author="PaperStyle"]',namespaces=ns) and foot.xpath('//w:del[@w:author="PaperStyle"]',namespaces=ns)
    # Citation changes in the preview and settings
    expect(page.locator('#page .ins').first).to_be_attached()
    expect(page.locator('#page .del').first).to_be_attached()
    expect(loc('summary')).to_contain_text('Citations corrected as tracked changes')
    expect(loc('safe')).to_contain_text('tracked in Word')
    click('options')
    expect(page.locator('#opt-cite')).to_be_checked()
    expect(page.locator('#opt-han')).to_have_value('remove')
    page.locator('#opt-cite').uncheck()
    expect(page.locator('#opt-ibid')).to_be_disabled()
    btn('Apply').click();settle()
    expect(loc('summary')).to_contain_text('Citations left as written')
    expect(loc('safe')).to_contain_text('Only the layout changes')
    expect(page.locator('#page .ins')).to_have_count(0)
    click('options');btn('Restore journal settings').click();btn('Apply').click();settle()
    expect(loc('summary')).to_contain_text('Citations corrected')
    click('clear')
    expect(loc('filename')).to_have_text('')
    # Files that can't be used
    for file,keyword in [('fake.pdf','Choose a .docx file'),('fake.docx','could not be read'),('tracked.docx','tracked changes')]:
      loc('upload').set_input_files(str(root/'fixtures'/file) if file.startswith('tracked') else {'name':file,'mimeType':'application/octet-stream','buffer':b'not-a-document'})
      expect(loc('error')).to_contain_text(keyword)
    # Modern China converts footnotes to endnotes
    doc=root/'fixtures/linked.docx'
    loc('upload').set_input_files(doc);expect(loc('filename')).to_have_text(doc.name)
    settle()
    choose('modern')
    expect(loc('jName')).to_have_text('Modern China')
    expect(loc('jump')).to_contain_text('Endnotes')
    expect(loc('summary')).to_contain_text('Citations left as written')
    click('options');expect(loc('dialogBody')).to_contain_text('style sheet on request');click('close')
    click('start');expect(loc('dialogBody')).to_contain_text('Converted 1 note to endnotes');shot('converted')
    xml,_=save(doc,'mc')
    assert len(xml.xpath('//w:endnoteReference',namespaces=ns))==1
    assert xml.xpath('//w:pageBreakBefore/@w:val',namespaces=ns)==['1']
    # Custom settings are flagged against the journal
    click('options');shot('options')
    page.locator('#opt-pt').select_option('11')
    page.locator('#opt-spacing').select_option('1.5')
    expect(page.locator('#dialogBody .row .tag.custom')).to_have_count(2)
    btn('Apply').click();expect(loc('summary')).to_contain_text('11 pt');settle()
    expect(loc('checkStatus')).to_contain_text('to review')
    click('start');expect(loc('dialogBody')).to_contain_text('Your settings differ')
    save(doc,'custom')
    # Harvard Journal of Asiatic Studies from the requirements table
    page.locator('#reqRows tr',has_text='Harvard Journal').get_by_role('button').click()
    settle()
    expect(loc('jName')).to_have_text('Harvard Journal of Asiatic Studies')
    expect(loc('summary')).to_contain_text('PMingLiU')
    click('start')
    expect(loc('dialogBody')).to_contain_text('doesn’t use a bibliography')
    expect(loc('dialogBody')).to_contain_text('under the 10,000-word minimum')
    xml,name=save(doc,'hjas')
    assert name=='linked - Harvard Journal of Asiatic Studies.docx',name
    fonts=xml.xpath('//w:r[w:t]/w:rPr/w:rFonts',namespaces=ns)
    assert fonts and all(f.get(W+'eastAsia')=='PMingLiU' for f in fonts)
    assert not xml.xpath('//w:jc[@w:val="both"]',namespaces=ns)
    # Guides and other dialogs
    click('rules');expect(loc('dialogTitle')).to_have_text('Harvard Journal of Asiatic Studies');click('close')
    click('journalPick');page.locator('.jsearch').fill('zzz');expect(loc('dialogBody')).to_contain_text('No journal matches');click('close')
    click('clear')
    loc('upload').set_input_files(root/'fixtures/both.docx')
    expect(loc('filename')).to_have_text('both.docx')
    click('start');expect(loc('dialogBody')).to_contain_text('both footnotes and endnotes')
    click('close');click('clear')
    for i in ['rules','credits','checkStatus']:
       click(i);expect(loc('modal')).to_be_visible();click('close')
    click('sample');expect(loc('filename')).to_have_text('Sample manuscript.docx')
    assert not requests,requests
    assert not errors,errors
    print('Passed with no network requests after load.')
    page.close()
 b.close()
