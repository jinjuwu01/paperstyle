from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright
import base64,sys,subprocess
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'fixtures'))
from verify import verify
from zipfile import ZipFile
from lxml import etree
subprocess.run(['./node_modules/.bin/esbuild','src/engine.js','--bundle','--global-name=engine','--outfile=tests/eng-test.js'],cwd=root.parent,check=True)
out=root/'test-out'
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=which('chromium'))
    page=b.new_page()
    page.add_script_tag(path=root/'eng-test.js')
    for path in sorted(list((root/'fixtures').glob('*.docx'))+[root.parent/'src/sample.docx']):
        bs=base64.b64encode(path.read_bytes()).decode('ascii')
        for preset in ['footnote','endnote']:
            data=page.evaluate('''([b,p])=>{try{
                const doc=engine.inspect(Uint8Array.from(atob(b),x=>x.charCodeAt(0)))
                const a=engine.transform(doc,{notes:p,spacing:2,font:'Times New Roman',pt:12,page:p==='footnote',newPage:p==='endnote',hanging:true,center:true});
                return [btoa(Array.from(a.bytes,x=>String.fromCharCode(x)).join('')),a.warning,a.converted,a.preview.references,a.preview.words]
                }catch(e){return [null,e.stack]}
            }''',[bs,preset])
            if not data[0]:
                print(path,preset,data[1].splitlines()[0])
                assert path.stem=='tracked' and '修订' in data[1]
                continue
            expected=0
            if (path.stem in ('sample','basic','foot','linked','emptydest') and preset=='endnote') or (path.stem=='end' and preset=='footnote'): expected=1
            assert data[2]==expected, (path,preset,data[1:])
            assert (path.stem=='both')==bool(data[1])
            assert data[3]==2
            dest=out/(path.stem+'-'+preset+'.docx')
            dest.write_bytes(base64.b64decode(data[0]))
            print(dest, data[1:])
            verify(path,dest)
            if path.stem=='numbered':
                with ZipFile(dest) as pkg:
                    xml=etree.fromstring(pkg.read('word/document.xml'))
                    ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
                    items=xml.xpath('//w:body/w:p',namespaces=ns)
                    assert not items[-2].xpath('./w:pPr/w:ind',namespaces=ns)
                    assert items[-1].xpath('./w:pPr/w:ind/@w:hanging',namespaces=ns)==['720']
    b.close()
