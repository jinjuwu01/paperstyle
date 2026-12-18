"""Format every fixture with the engine in Chromium and check the Word packages independently."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,sys,subprocess
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'fixtures'))
sys.path.insert(0,str(root))
from verify import verify
from browser import chrome
from zipfile import ZipFile
from lxml import etree
ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
subprocess.run(['./node_modules/.bin/esbuild','src/engine.js','--bundle','--global-name=engine','--outfile=tests/eng-test.js'],cwd=root.parent,check=True)
out=root/'test-out'
out.mkdir(exist_ok=True)
def xml(dest,part):
    with ZipFile(dest) as pkg:
        return etree.fromstring(pkg.read(part)) if part in pkg.namelist() else None
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=chrome())
    page=b.new_page()
    page.add_script_tag(path=root/'eng-test.js')
    # citations*.docx belong to check_citations.py.
    for path in sorted([f for f in (root/'fixtures').glob('*.docx') if not f.name.startswith('citations')]+[root.parent/'src/sample.docx']):
        bs=base64.b64encode(path.read_bytes()).decode('ascii')
        for preset in ['footnote','endnote']:
            # Footnote runs use US Letter, 1-inch margins and a Chinese typeface.
            # Endnote runs use A4 and keep the original margins.
            opts=dict(notes=preset,spacing=2,font='Times New Roman',cjk='PMingLiU' if preset=='footnote' else '',pt=12,
                      paper='letter' if preset=='footnote' else 'a4',margins=1 if preset=='footnote' else 0,
                      ragged=preset=='footnote',newPage=preset=='endnote',hanging=True,center=True)
            data=page.evaluate('''([b,o])=>{try{
                const doc=engine.inspect(Uint8Array.from(atob(b),x=>x.charCodeAt(0)))
                const a=engine.transform(doc,o);
                return [btoa(Array.from(a.bytes,x=>String.fromCharCode(x)).join('')),a.warning,a.converted,a.preview.references,a.preview.words,a.preview.page,doc.meta,a.preview.flags]
                }catch(e){return [null,e.message]}
            }''',[bs,opts])
            if not data[0]:
                print(path.name,preset,data[1])
                assert path.stem=='tracked' and 'tracked changes' in data[1]
                continue
            expected=0
            if (path.stem in ('basic','foot','linked','emptydest','justified') and preset=='endnote') or (path.stem=='end' and preset=='footnote'): expected=1
            if path.stem=='sample' and preset=='endnote': expected=6
            assert data[2]==expected, (path,preset,data[1:])
            assert (path.stem=='both')==bool(data[1])
            assert data[3]==2
            geometry=data[5]
            if preset=='footnote': assert geometry['w']==12240 and geometry['left']==1440, geometry
            else: assert geometry['w']==11906, geometry
            dest=out/(path.stem+'-'+preset+'.docx')
            dest.write_bytes(base64.b64decode(data[0]))
            print(dest.name, data[1:5], data[6])
            verify(path,dest)
            doc=xml(dest,'word/document.xml')
            fonts=doc.xpath('//w:r[w:t]/w:rPr/w:rFonts',namespaces=ns)
            assert fonts and all(f.get('{%s}ascii'%ns['w'])=='Times New Roman' for f in fonts)
            if preset=='footnote':
                assert all(f.get('{%s}eastAsia'%ns['w'])=='PMingLiU' for f in fonts)
                assert doc.xpath('//w:sectPr/w:pgMar/@w:left',namespaces=ns)==['1440']
            else:
                assert not any(f.get('{%s}eastAsia'%ns['w']) for f in fonts)
                assert doc.xpath('//w:sectPr/w:pgSz/@w:h',namespaces=ns)==['16838']
            if path.stem=='justified':
                paragraphs=doc.xpath('//w:body//w:p',namespaces=ns)
                for para in paragraphs:
                    style=para.xpath('./w:pPr/w:pStyle/@w:val',namespaces=ns)
                    jc=para.xpath('./w:pPr/w:jc/@w:val',namespaces=ns)
                    if preset=='footnote': assert jc==(['center'] if style==['Title'] else ['left']),(style,jc)
                    else: assert jc==(['center'] if style==['Title'] else []),(style,jc)
                notes=xml(dest,'word/footnotes.xml' if preset=='footnote' else 'word/endnotes.xml')
                jcs=notes.xpath('//w:footnote[not(@w:type)]//w:jc/@w:val|//w:endnote[not(@w:type)]//w:jc/@w:val',namespaces=ns)
                # Both note paragraphs resolve to justified text: one directly, one through Normal.
                assert jcs==(['left','left'] if preset=='footnote' else ['both']),jcs
            if path.stem=='numbered':
                items=doc.xpath('//w:body/w:p',namespaces=ns)
                assert not items[-2].xpath('./w:pPr/w:ind',namespaces=ns)
                assert items[-1].xpath('./w:pPr/w:ind/@w:hanging',namespaces=ns)==['720']
    b.close()
print('Engine checks passed.')
