"""Independent OOXML regression check. Usage: python verify.py input.docx result.docx"""
from collections import Counter
from pathlib import Path
import posixpath, sys, hashlib, re
from zipfile import ZipFile
from urllib.parse import unquote
from docx import Document
from lxml import etree as E

W='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
R='{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
PR='{http://schemas.openxmlformats.org/package/2006/relationships}'
CT='{http://schemas.openxmlformats.org/package/2006/content-types}'
M='{http://schemas.openxmlformats.org/officeDocument/2006/math}'
NAMES=('footnote','endnote')
SEPS={'separator','continuationSeparator','continuationNotice'}
PART='word/document.xml'
def ensure(cond, message):
    if not cond:
        raise AssertionError(message)
def eq(a,b,label):
    if a==b: return
    if isinstance(a,(list,tuple)) and isinstance(b,(list,tuple)):
        for i,(x,y) in enumerate(zip(a,b)):
            if x!=y: eq(x,y,label+'['+str(i)+']')
        raise AssertionError(f'{label} count {len(a)} != {len(b)}')
    if isinstance(a,dict) and isinstance(b,dict):
        ensure(a.keys()==b.keys(),f'{label} key difference {a.keys()^b.keys()}')
        for k in a: eq(a[k],b[k],label+' '+str(k))
    raise AssertionError(f'{label} changed: {str(a)[:100]!r} vs {str(b)[:100]!r}')
def sha(data):
    return hashlib.sha256(data).hexdigest()
def resolve(base,target):
    return posixpath.normpath(posixpath.join(posixpath.dirname(base),unquote(target.split('#')[0]))).lstrip('/')
RUN_KEYS={'rStyle','b','i','bCs','iCs','u','strike','dstrike','vertAlign','vanish','webHidden','caps','smallCaps'}
XML_SPACE='{http://www.w3.org/XML/1998/namespace}space'
def reject(root):
    """Reject every tracked change: drop insertions, restore deletions and earlier formatting."""
    for e in list(root.iter(W+'ins')):
        e.getparent().remove(e)
    for e in list(root.iter(W+'del')):
        parent=e.getparent()
        if E.QName(parent).localname=='rPr':
            parent.remove(e);continue
        for t in e.iter(W+'delText'): t.tag=W+'t'
        for t in e.iter(W+'delInstrText'): t.tag=W+'instrText'
        at=parent.index(e)
        for k,c in enumerate(list(e)): parent.insert(at+k,c)
        parent.remove(e)
    for c in list(root.iter(W+'rPrChange')):
        rpr=c.getparent();old=c.find(W+'rPr')
        for x in list(rpr): rpr.remove(x)
        if old is not None:
            for x in list(old): rpr.append(x)
    return root
def runkey(r):
    rpr=r.find(W+'rPr')
    return () if rpr is None else tuple((E.QName(x).localname,tuple(sorted(x.attrib.items()))) for x in rpr if E.QName(x).localname in RUN_KEYS)
def normalize(note):
    """Compare notes by text and character formatting, not by how runs happen to be split."""
    for e in list(note.iter(W+'proofErr',W+'lastRenderedPageBreak')): e.getparent().remove(e)
    for p in note.iter(W+'p'):
        prev=None
        for r in list(p):
            if r.tag!=W+'r': prev=None;continue
            if prev is not None and runkey(prev)==runkey(r):
                for k in list(r):
                    if k.tag!=W+'rPr': prev.append(k)
                p.remove(r)
            else: prev=r
        for r in p.iter(W+'r'):
            last=None
            for k in list(r):
                k.attrib.pop(XML_SPACE,None)
                if k.tag==W+'t' and last is not None and last.tag==W+'t':
                    last.text=(last.text or '')+(k.text or '');r.remove(k)
                else: last=k
    return note
def check(path):
    with ZipFile(path) as z:
        ensure(z.testzip() is None,'bad CRC')
        names=z.namelist()
        ensure(len(names)==len(set(names)),'duplicate ZIP entries')
        files={n:z.read(n) for n in names}
    secure=E.XMLParser(resolve_entities=False,no_network=True,huge_tree=False)
    xml={p:E.fromstring(b,secure) for p,b in files.items() if p.endswith(('.xml','.rels'))}
    revisions=sum(1 for p in ('word/footnotes.xml','word/endnotes.xml') if p in xml for _ in xml[p].iter(W+'ins',W+'del',W+'rPrChange'))
    for p in ('word/footnotes.xml','word/endnotes.xml'):
        if p in xml: reject(xml[p])
    overrides={x.get('PartName').lstrip('/'):x.get('ContentType') for x in xml['[Content_Types].xml'].findall(CT+'Override')}
    defaults={x.get('Extension'):x.get('ContentType') for x in xml['[Content_Types].xml'].findall(CT+'Default')}
    rels={}
    for p in files:
        if p.endswith('/') or p=='[Content_Types].xml': continue
        ensure(p in overrides or p.rsplit('.',1)[-1] in defaults,'Missing content type: '+p)
        if not p.endswith('.rels'): continue
        src=posixpath.join(posixpath.dirname(posixpath.dirname(p)),posixpath.basename(p)[:-5])
        ensure(src=='' or src in files,'Invalid relationships part: '+p)
        rels[src]={}
        for edge in xml[p]:
            if edge.tag!=PR+'Relationship': continue
            rid=edge.get('Id')
            ensure(rid not in rels[src],'Duplicate relationship id: '+p+rid)
            target=edge.get('Target')
            external=edge.get('TargetMode')=='External'
            if not external:
                target=resolve(src,target)
                ensure(target in files,'Missing relationship target: '+target)
            rels[src][rid]=(edge.get('Type'),target,external)
    for p,root in xml.items():
        for e in root.iter():
            for k,v in e.attrib.items():
                if k.startswith(R):
                    ensure(v in rels.get(p,{}),f'Unresolved {k}={v} in {p}')
    # WordprocessingML paragraph events, preserving whitespace and field instructions.
    # Normalize the kind of annotation only; compare IDs and targets without reordering.
    def story(part,node):
        out=[]
        for el in node.iter():
            if not isinstance(el.tag,str): continue
            name=E.QName(el).localname
            attrs=dict(el.attrib)
            for k,v in attrs.items():
                if k.startswith(R): attrs[k]=rels[part][v]
            if el.tag in {W+'footnoteReference',W+'endnoteReference',W+'footnoteRef',W+'endnoteRef'}:
                out.append((name.replace('footnote','note').replace('endnote','note'),attrs))
            elif el.tag in {W+'pStyle',W+'rStyle'}:
                style=el.get(W+'val','')
                if re.match(r'(?:Footnote|Endnote)(?:Reference|Text)$',style): continue
                out.append((name,style))
            elif el.tag in {W+'p',W+'r',W+'tc',W+'tbl',W+'tr',M+'r'}:
                out.append((name,))
            elif name in {'t','instrText','delText','delInstrText','tab','br','cr','b','i','bCs','iCs','u','strike','noBreakHyphen','softHyphen','fldChar','fldSimple','sym','bookmarkStart','bookmarkEnd','ins','del','hyperlink','commentRangeStart','commentRangeEnd','commentReference','comment','numId','ilvl','blip','drawing','object','oMath','vanish','webHidden'} or any(k.startswith(R) for k in attrs):
                out.append((el.tag,attrs,el.text))
        return out
    notes={}
    refs=Counter()
    for kind in NAMES:
        part='word/'+kind+'s.xml'
        refs.update((kind,e.get(W+'id')) for e in xml[PART].iter(W+kind+'Reference'))
        if part not in xml:continue
        ensure(xml[part].tag==W+kind+'s','Unexpected root: '+part)
        ensure(overrides.get(part,'').endswith('.'+kind+'s+xml'),'Unexpected content type: '+part)
        ensure(any(t.endswith('/'+kind+'s') and path==part for t,path,_ in rels[PART].values()),'Missing rel: '+part)
        for n in xml[part].findall(W+kind):
            if n.get(W+'type') in SEPS: continue
            key=kind,n.get(W+'id')
            ensure(key not in notes,'Duplicate annotation: '+str(key))
            notes[key]=story(part,normalize(n))
    ensure(set(refs)==set(notes),f'Unpaired note and reference IDs {refs.keys()^notes.keys()}')
    stories={p:story(p,x) for p,x in xml.items() if re.fullmatch(r'word/(?:document|comments|header\d*|footer\d*)\.xml',p)}
    attachments={p:sha(v) for p,v in files.items() if p.startswith(('word/media/','word/embeddings/','customXml/')) or p in ('word/numbering.xml',)}
    # Exercise OPC and python-docx loaders alongside raw XML validation.
    d=Document(path)
    _=[p.text for p in d.paragraphs]
    return stories,attachments,notes,refs,revisions
def verify(before,after):
    body,media,notes,refs,_=check(before)
    body2,media2,notes2,refs2,revisions=check(after)
    eq(body,body2,'story')
    eq(media,media2,'media/numbering')
    source={k for k,i in notes};target={k for k,i in notes2}
    if source!=target:
        ensure(len(source)==1 and len(target)==1,'Mixed notes cannot be merged, dropped, or separated')
        new=next(iter(target))
        notes={(new,i):s for (k,i),s in notes.items()}
        refs=Counter({(new,i):v for (k,i),v in refs.items()})
    eq(notes,notes2,'notes')
    eq(dict(refs),dict(refs2),'references')
    print(f'OK {Path(before).name} -> {Path(after).name} | {len(body)} stories | {len(notes)} note(s) | {len(media)} protected parts | {",".join(sorted(source))} -> {",".join(sorted(target))} | {revisions} tracked change(s)')
    return revisions
if __name__=='__main__':
    if len(sys.argv)!=3: raise SystemExit(__doc__)
    verify(*sys.argv[1:])
