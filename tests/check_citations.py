"""Correct the sample manuscript's citations in Chromium and check the tracked changes independently."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,sys,subprocess,glob,json
root=Path(__file__).resolve().parent
sys.path.insert(0,str(root/'fixtures'))
sys.path.insert(0,str(root))
from verify import verify
from browser import chrome
from zipfile import ZipFile
from lxml import etree
W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
subprocess.run([sys.executable,'tests/fixtures/make_citations.py'],cwd=root.parent,check=True)
subprocess.run(['./node_modules/.bin/esbuild','src/engine.js','--bundle','--global-name=engine','--outfile=tests/eng-test.js'],cwd=root.parent,check=True)
out=root/'test-out'
out.mkdir(exist_ok=True)
skill=glob.glob('/root/.claude/skills/synced/*/docx/scripts/office/validate.py')

def accepted(dest,part):
    """Note text with every tracked change accepted, read independently of the engine.
    Paragraphs of one note are joined with ' | '."""
    with ZipFile(dest) as z:
        if part not in z.namelist(): return []
        x=etree.fromstring(z.read(part))
    notes=[]
    for n in x:
        if n.get(W+'type') not in (None,'normal'): continue
        paras=[]
        for p in n.iter(W+'p'):
            text=''
            for e in p.iter():
                if any(a.tag==W+'del' for a in e.iterancestors()): continue
                if e.tag==W+'t': text+=e.text or ''
                elif e.tag==W+'tab': text+='\t'
            paras.append(text.strip())
        notes.append(' | '.join(paras))
    return notes
def bold_prefix(dest,part,note,text):
    """The accepted run that holds text is bold."""
    with ZipFile(dest) as z: x=etree.fromstring(z.read(part))
    for n in x:
        if n.get(W+'id')!=str(note): continue
        for r in n.iter(W+'r'):
            if ''.join(t.text or '' for t in r.iter(W+'t')).strip()==text:
                return r.find(W+'rPr') is not None and r.find(W+'rPr').find(W+'b') is not None
    return False

LIC=[
 'For the earlier history of Huizhou merchants, see Joseph P. McDermott, The Making of a New Rural Order in South China, vol. 2 (Cambridge University Press, 2020).',
 'Timothy Brook, The Confusions of Pleasure: Commerce and Culture in Ming China (University of California Press, 1998), 45–47.',
 'Brook, Confusions of Pleasure, 52.',
 'Kenneth Pomeranz, “Water to Iron, Widows to Warlords: The Handan Rain Shrine in Modern Chinese History,” Late Imperial China 12, no. 1 (1991): 62–99.',
 'Fu Yiling, Ming Qing shidai shangren ji shangye ziben (Renmin chubanshe, 1956), 23.',
 'Brook, Confusions of Pleasure, 112.',
]
LICS=dict(cite=True,shorten=True,ibid=True,place=True,han='remove')
TRICKY=[
 'Timothy Brook, The Confusions of Pleasure: Commerce and Culture in Ming China (University of California Press, 1998), 45–47.',
 'Brook, Confusions of Pleasure, 52.',
 'Kenneth Pomeranz, “Water to Iron, Widows to Warlords: The Handan Rain Shrine in Modern Chinese History,” Late Imperial China 12, no. 1 (1991): 62–99.',
 'Brook, "Confusions of Pleasure," p. 60; see chapter 2.',
 'Timothy Brook, "The Confusions of Pleasure", Berkeley: University of California Press, 1998, p. 7.',
 'Fu Yiling, Ming Qing shidai shangren ji shangye ziben (Renmin chubanshe, 1956), 23. | Fu’s account draws on the same correspondence.',
 'Note: on these letters, see Brook, Confusions of Pleasure, 112.',
 ' '.join(['Merchant letters often mixed business with family news, and the same writer could move from silver prices to a nephew’s schooling within a few lines.']*9)+' See Brook, Confusions of Pleasure, 9.',
]
MIXED_FOOT=['Timothy Brook, The Confusions of Pleasure: Commerce and Culture in Ming China (University of California Press, 1998), 45.','Brook, Confusions of Pleasure, 47.']
MIXED_END=['Kenneth Pomeranz, “Water to Iron, Widows to Warlords: The Handan Rain Shrine in Modern Chinese History,” Late Imperial China 12, no. 1 (1991): 62–99.','Pomeranz, “Water to Iron, Widows to Warlords,” 70.']
sample=root.parent/'src/sample.docx'
tricky=root/'fixtures/citations.docx'
mixed=root/'fixtures/citations-mixed.docx'
cases=[
 ('lic',sample,'footnote',LICS,{'word/footnotes.xml':LIC},{}),
 ('lic-endnotes',sample,'endnote',LICS,{'word/endnotes.xml':LIC},{}),
 ('tp',sample,'footnote',dict(cite=True,shorten=True,ibid=False,place=False,han='keep'),{},{}),
 ('tricky',tricky,'footnote',LICS,{'word/footnotes.xml':TRICKY},{'skipped':[{'kind':'footnote','n':4}],'managed':[{'kind':'footnote','n':5}],'unrecognized':[],'ibidUnresolved':[]}),
 ('mixed',mixed,'',LICS,{'word/footnotes.xml':MIXED_FOOT,'word/endnotes.xml':MIXED_END},{'ibid':2,'unrecognized':[]}),
]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=chrome())
    page=b.new_page()
    page.add_script_tag(path=root/'eng-test.js')
    for name,src,notes,cite,wants,expect in cases:
        bs=base64.b64encode(src.read_bytes()).decode('ascii')
        opts=dict(notes=notes,spacing=2,font='Times New Roman',cjk='',pt=12,paper='letter',margins=1,ragged=True,newPage=False,hanging=False,center=False,**cite)
        data=page.evaluate('''([b,o])=>{try{
            const doc=engine.inspect(Uint8Array.from(atob(b),x=>x.charCodeAt(0)))
            const a=engine.transform(doc,o)
            const c={...a.cite,edited:a.cite.edited.size}
            return [btoa(Array.from(a.bytes,x=>String.fromCharCode(x)).join('')),c]
            }catch(e){return [null,e.message+' '+e.stack]}
        }''',[bs,opts])
        assert data[0],data[1]
        dest=out/('citations-'+name+'.docx')
        dest.write_bytes(base64.b64decode(data[0]))
        report=data[1]
        print(name,json.dumps({k:v for k,v in report.items() if k!='notes'},ensure_ascii=False))
        changes=verify(src,dest)
        assert changes==report['changes']>0,(changes,report['changes'])
        for k,v in expect.items(): assert report[k]==v,(k,report[k],v)
        for part in ('word/footnotes.xml','word/endnotes.xml'):
            got=accepted(dest,part)
            for line in got: print('   ',part[5:9],line)
            want=wants.get(part)
            if want: assert got==want,'\n'.join(f'{a}\n{b}\n' for a,b in zip(got,want) if a!=b)
        if name=='tricky': assert bold_prefix(dest,'word/footnotes.xml',7,'Note:')
        if skill:
            # Moving notes between parts is not a text edit, so the redline
            # check applies only when the notes stay where they are.
            extra=['--author','PaperStyle'] if notes!='endnote' else []
            r=subprocess.run([sys.executable,skill[0],str(dest),'--original',str(src),*extra],capture_output=True,text=True)
            print('   validate:',(r.stdout+r.stderr).strip().splitlines()[-1:] )
            assert r.returncode==0,r.stdout+r.stderr
    b.close()
print('Citation checks passed.')
