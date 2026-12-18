"""Generate non-confidential DOCX regression inputs for the local formatter."""
import base64
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from lxml import etree as E
from docx import Document
from docx.shared import Inches, Pt, Mm
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml import parse_xml
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT

W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
R='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PR='http://schemas.openxmlformats.org/package/2006/relationships'
CT='http://schemas.openxmlformats.org/package/2006/content-types'
dest=Path(__file__).parent
pixel=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')

def frag(content):
    return parse_xml(f'<w:p xmlns:w="{W}" xmlns:r="{R}">{content}</w:p>')[0]

def native_part(kind, with_link, empty):
    n=kind+'note'
    link=f'<w:hyperlink r:id="rIdLink"><w:r><w:t>档案目录</w:t></w:r></w:hyperlink>' if with_link else ''
    entries=f"""
    <w:{n} w:id="1">
      <w:p><w:pPr><w:pStyle w:val="{n.title()}Text"/></w:pPr>
        <w:r><w:rPr><w:rStyle w:val="{n.title()}Reference"/></w:rPr><w:{n}Ref/></w:r>
        <w:r><w:t xml:space="preserve">  {kind} note  壹 &amp; 二  </w:t></w:r>
        <w:r><w:rPr><w:i/></w:rPr><w:t>Gazetteer</w:t></w:r>{link}
      </w:p>
      <w:p><w:r><w:t>Second paragraph. 含有漢字。</w:t></w:r></w:p>
    </w:{n}>""" if not empty else ''
    return f"""<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:{n}s xmlns:w="{W}" xmlns:r="{R}">
     <w:{n} w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:{n}>
     <w:{n} w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:{n}>
     {entries}
    </w:{n}s>""".encode()

def generate(name, active=('foot',), with_link=False, empty=(), tracked=False, advanced=False, simple=False, justified=False):
    d=Document()
    d.core_properties.author='Anonymous testing'
    d.sections[0].page_width=Mm(210)
    d.sections[0].page_height=Mm(297)
    d.sections[0].left_margin=Mm(32)
    d.styles['Normal'].font.size=Pt(11)
    d.styles['Normal'].font.name='Calibri'
    if justified:
        from docx.enum.text import WD_ALIGN_PARAGRAPH
        d.styles['Normal'].paragraph_format.alignment=WD_ALIGN_PARAGRAPH.JUSTIFY
    d.add_heading('Canals and Markets in Qing China',level=0)
    d.add_heading('The Jiangnan economy',level=1)
    p=d.add_paragraph()
    p.add_run('清代江南  Ệ 𠀀 ');p.add_run('yùn hé').italic=True
    p.add_run(' & commerce\t').bold=True
    p.add_run(' <em>untouched</em>\u00a0\n中文。')
    for kind in active+empty:
        n=kind+'note'
        s=d.styles.add_style(n.title()+' Text',WD_STYLE_TYPE.PARAGRAPH)
        s.font.size=Pt(9)
        st=d.styles.add_style(n.title()+' Reference',WD_STYLE_TYPE.CHARACTER)
        st.font.superscript=True
        if kind in active:
            a=p.add_run(style=st)
            a._r.append(frag(f'<w:{n}Reference w:id="1"/>'))
        sett=d.settings.element
        pos=sett.index(sett.find(qn('w:compat')))
        sett.insert(pos,frag(f'<w:{n}Pr ><w:{n} w:id="-1"/><w:{n} w:id="0"/></w:{n}Pr>'))
    if not simple:
        d.sections[0].header.paragraphs[0].text='刊头 • Anonymous'
        d.sections[0].footer.paragraphs[0].text='Page '
        d.sections[0].footer.paragraphs[0]._p.append(frag('<w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple>'))
        p=d.add_paragraph('Route number 1',style='List Number')
        d.add_paragraph('Route number 2',style='List Number')
        p=d.add_paragraph()
        p._p.append(frag('<w:bookmarkStart w:id="44" w:name="source"/>'))
        t=p.add_run('Evidence from a map. ')
        p._p.append(frag('<w:bookmarkEnd w:id="44"/>'))
        p._p.append(frag('<w:hyperlink r:id="'+d.part.relate_to('https://example.org/?q=1&lang=zh',RT.HYPERLINK,is_external=True)+'"><w:r><w:t>地图</w:t></w:r></w:hyperlink>'))
        d.add_comment(t,text='核对年号，保留此批注。',author='Reviewer',initials='R')
        p=d.add_paragraph('Bibliographic field ')
        for field in ['<w:fldChar w:fldCharType="begin"/>','<w:instrText xml:space="preserve"> ADDIN ZOTERO_ITEM CSL_CITATION {"citationID":"AJ99","properties":{"plainCitation":"(Brook, 1998)"}} </w:instrText>','<w:fldChar w:fldCharType="separate"/>','<w:t>(Brook, 1998)</w:t>','<w:fldChar w:fldCharType="end"/>']:
            p.add_run()._r.append(frag(field))
        d.add_picture(BytesIO(pixel),width=Inches(.08))
        table=d.add_table(rows=2,cols=2,style='Table Grid')
        for row, data in zip(table.rows,[('地名','Count'),('苏州','1,250')]):
            for cell, value in zip(row.cells,data): cell.text=value
    if advanced:
        p=d.add_paragraph()
        p._p.append(parse_xml('<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:r><m:t>α + β = 2</m:t></m:r></m:oMath>'))
        p.add_run()._r.append(frag('<w:sym w:font="Symbol" w:char="F061"/>'))
        p.add_run('Copy this exactly.\u200b ')
    if tracked:
        p=d.add_paragraph('A tracked edit ')
        p._p.append(frag('<w:del w:id="55" w:author="Writer" w:date="2025-01-01T00:00:00Z"><w:r><w:delText>未改</w:delText></w:r></w:del>'))
        p._p.append(frag('<w:ins w:id="56" w:author="Writer" w:date="2025-01-01T00:00:00Z"><w:r><w:t>已改</w:t></w:r></w:ins>'))
    d.add_heading('References',level=1)
    p=d.add_paragraph('Brook, Timothy. ')
    p.add_run('The Confusions of Pleasure: Commerce and Culture in Ming China.').italic=True
    p.add_run(' University of California Press, 1998.')
    p=d.add_paragraph('Skinner, G. William, ed. ')
    p.add_run('The City in Late Imperial China.').italic=True
    p.add_run(' Stanford University Press, 1977.')
    if name=='numbered':
        d.paragraphs[-2].style='List Number'
        d.paragraphs[-1].add_run(' Notes on macroEnabled documents.')
        d.paragraphs[-1]._p.get_or_add_pPr().append(frag('<w:outlineLvl w:val="9"/>'))
    buffer=BytesIO()
    d.save(buffer)
    with ZipFile(buffer) as f:
        parts={n:f.read(n) for n in f.namelist()}
    rels=E.fromstring(parts['word/_rels/document.xml.rels'])
    ct=E.fromstring(parts['[Content_Types].xml'])
    for kind in active+empty:
        part=kind+'notes'
        E.SubElement(rels,'{%s}Relationship'%PR,Id='rId'+part,Type=R+'/'+part,Target=part+'.xml')
        E.SubElement(ct,'{%s}Override'%CT,PartName='/word/'+part+'.xml',ContentType='application/vnd.openxmlformats-officedocument.wordprocessingml.'+part+'+xml')
        parts['word/'+part+'.xml']=native_part(kind,with_link,kind in empty)
        if justified:
            n=kind+'note'
            parts['word/'+part+'.xml']=parts['word/'+part+'.xml'].replace(f'<w:pStyle w:val="{n.title()}Text"/>'.encode(),f'<w:pStyle w:val="{n.title()}Text"/><w:jc w:val="both"/>'.encode())
        if with_link and kind in active:
            parts['word/_rels/'+part+'.xml.rels']=f'<Relationships xmlns="{PR}"><Relationship Id="rIdLink" Type="{R}/hyperlink" Target="https://example.org/catalogue" TargetMode="External"/></Relationships>'.encode()
    parts['word/_rels/document.xml.rels']=E.tostring(rels,encoding='UTF-8',xml_declaration=True)
    parts['[Content_Types].xml']=E.tostring(ct,encoding='UTF-8',xml_declaration=True)
    path=dest/(name+'.docx')
    with ZipFile(path,'w',ZIP_DEFLATED) as out:
        for part, data in parts.items(): out.writestr(part,data)
    print(path.name,len(Document(path).paragraphs),'paragraphs')
generate('basic',simple=True)
generate('plain',active=())
generate('foot')
generate('linked',with_link=True,advanced=True)
generate('end',active=('end',),with_link=True)
generate('both',active=('foot','end'),with_link=True)
generate('emptydest',empty=('end',))
generate('tracked',tracked=True)
generate('numbered',active=())
generate('justified',justified=True)
