"""Build Word files whose notes exercise the tracked-change writer.

citations.docx: runs split mid-word with proofing marks, a tab after the note
mark, an article title italicized through a character style, a hyperlink, a
Zotero field, a note with two paragraphs, and a bold lead-in before a citation.
citations-mixed.docx: footnotes and endnotes with the same IDs, left where they are.

Run from the repository root: python tests/fixtures/make_citations.py
"""
import io, re, zipfile
from pathlib import Path

BASE = Path('src/sample.docx')
OUT = Path('tests/fixtures')
SUP = '<w:rPr><w:vertAlign w:val="superscript"/></w:rPr>'
NS = ('xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"')

def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def run(text, props='', rsid=''):
    attrs = f' w:rsidR="{rsid}"' if rsid else ''
    return f'<w:r{attrs}>{"<w:rPr>"+props+"</w:rPr>" if props else ""}<w:t xml:space="preserve">{esc(text)}</w:t></w:r>'

def marked(text, size='<w:sz w:val="20"/>'):
    """Text with *italic* spans."""
    return ''.join(run(part, ('<w:i/>' if k % 2 else '') + size) for k, part in enumerate(text.split('*')) if part)

def note(kind, n, *paragraphs):
    ref = f'<w:r>{SUP}<w:{kind}Ref/></w:r>'
    body = ''.join(f'<w:p><w:pPr><w:pStyle w:val="FootnoteText"/></w:pPr>{ref if k == 0 else ""}{p}</w:p>' for k, p in enumerate(paragraphs))
    return f'<w:{kind} w:id="{n}">{body}</w:{kind}>'

FOOT = [
    # Runs split mid-word, with proofing marks and a rendered page break.
    run(' Timothy Br', '<w:sz w:val="20"/>', '00A1B2C3') + '<w:proofErr w:type="spellStart"/>' +
    '<w:r w:rsidR="00D4E5F6"><w:rPr><w:sz w:val="20"/></w:rPr><w:lastRenderedPageBreak/><w:t xml:space="preserve">ook, "The Confusions of Pleasure: Commerce and Culture in Ming China", Berkeley: University of California Press, 1998, pp. 45–47.</w:t></w:r>' +
    '<w:proofErr w:type="spellEnd"/>',
    # A tab after the note mark.
    '<w:r><w:tab/></w:r>' + run('Ibid., p. 52.', '<w:sz w:val="20"/>'),
    # An article title italicized through the Emphasis character style.
    run(' Kenneth Pomeranz, ', '<w:sz w:val="20"/>') +
    run('Water to Iron, Widows to Warlords: The Handan Rain Shrine in Modern Chinese History', '<w:rStyle w:val="Emphasis"/><w:sz w:val="20"/>') +
    run(', Late Imperial China 12, no. 1 (1991), pp. 62-99.', '<w:sz w:val="20"/>'),
    # A hyperlink: left alone.
    run(' Brook, "Confusions of Pleasure," p. 60; see ', '<w:sz w:val="20"/>') +
    '<w:hyperlink w:anchor="_Ref1">' + run('chapter 2', '<w:sz w:val="20"/>') + '</w:hyperlink>' + run('.', '<w:sz w:val="20"/>'),
    # A reference-manager field: left alone.
    '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> ADDIN ZOTERO_ITEM CSL_CITATION {"citationID":"x1"} </w:instrText></w:r>'
    '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' + run(' Timothy Brook, "The Confusions of Pleasure", Berkeley: University of California Press, 1998, p. 7.', '<w:sz w:val="20"/>') +
    '<w:r><w:fldChar w:fldCharType="end"/></w:r>',
]
TWO = (marked(' Fu Yiling 傅衣凌, *Ming Qing shidai shangren ji shangye ziben* 明清時代商人及商業資本 (Beijing: Renmin chubanshe, 1956), 23.'),
       run('Fu’s account draws on the same correspondence.', '<w:sz w:val="20"/>'))
LEAD = run(' Note:', '<w:b/><w:sz w:val="20"/>') + marked(' on these letters, see Timothy Brook, *The Confusions of Pleasure: Commerce and Culture in Ming China* (Berkeley: University of California Press, 1998), 112.')
# A long discussion that ends with a citation.
COMMENT = ' '.join(['Merchant letters often mixed business with family news, and the same writer could move from silver prices to a nephew’s schooling within a few lines.'] * 9)
LONG = run(' ' + COMMENT + ' See Timothy Brook, "The Confusions of Pleasure", Berkeley: University of California Press, 1998, p. 9.', '<w:sz w:val="20"/>')

def body(refs):
    paragraphs = []
    for k, (kind, n) in enumerate(refs):
        paragraphs.append(f'<w:p>{run(f"Sentence {k + 1} of the manuscript.")}<w:r>{SUP}<w:{kind}Reference w:id="{n}"/></w:r></w:p>')
    return ''.join(paragraphs)

def build(name, foot, end=None, refs=None):
    with zipfile.ZipFile(BASE) as z:
        infos = z.infolist()
        files = {i.filename: z.read(i.filename) for i in infos}
    # Word defines the note styles in every document; the base package lacks them.
    styles = files['word/styles.xml'].decode()
    if 'w:styleId="FootnoteText"' not in styles:
        styles = styles.replace('</w:styles>',
            '<w:style w:type="paragraph" w:styleId="FootnoteText"><w:name w:val="footnote text"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="20"/></w:rPr></w:style>'
            '<w:style w:type="character" w:styleId="FootnoteReference"><w:name w:val="footnote reference"/><w:rPr><w:vertAlign w:val="superscript"/></w:rPr></w:style></w:styles>')
        files['word/styles.xml'] = styles.encode()
    doc = files['word/document.xml'].decode()
    start = doc.index('<w:body>') + len('<w:body>')
    sect = doc.index('<w:sectPr')
    doc = doc[:start] + body(refs) + doc[sect:]
    files['word/document.xml'] = doc.encode()
    foot_xml = files['word/footnotes.xml'].decode()
    foot_xml = re.sub(r'<w:footnote w:id="\d+">.*?</w:footnote>', '', foot_xml, flags=re.S)
    foot_xml = foot_xml.replace('</w:footnotes>', ''.join(foot) + '</w:footnotes>')
    files['word/footnotes.xml'] = foot_xml.encode()
    names = [i.filename for i in infos]
    if end:
        files['word/endnotes.xml'] = (f'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:endnotes {NS}>'
            '<w:endnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:endnote>'
            '<w:endnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:endnote>'
            + ''.join(end) + '</w:endnotes>').encode()
        types = files['[Content_Types].xml'].decode()
        types = types.replace('</Types>', '<Override PartName="/word/endnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml"/></Types>')
        files['[Content_Types].xml'] = types.encode()
        rels = files['word/_rels/document.xml.rels'].decode()
        rels = rels.replace('</Relationships>', '<Relationship Id="rIdEnd1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes" Target="endnotes.xml"/></Relationships>')
        files['word/_rels/document.xml.rels'] = rels.encode()
        names.append('word/endnotes.xml')
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        for n in names:
            z.writestr(n, files[n])
    (OUT / name).write_bytes(buf.getvalue())
    print('Built', OUT / name)

foot = [note('footnote', k + 1, p) for k, p in enumerate(FOOT)] + [note('footnote', 6, *TWO), note('footnote', 7, LEAD), note('footnote', 8, LONG)]
build('citations.docx', foot, refs=[('footnote', k) for k in range(1, 9)])

mixed_foot = [note('footnote', 1, marked(' Timothy Brook, *The Confusions of Pleasure: Commerce and Culture in Ming China* (Berkeley: University of California Press, 1998), 45.')),
              note('footnote', 2, run(' Ibid., p. 47.', '<w:sz w:val="20"/>'))]
mixed_end = [note('endnote', 1, run(' Kenneth Pomeranz, "Water to Iron, Widows to Warlords: The Handan Rain Shrine in Modern Chinese History", Late Imperial China, vol. 12, no. 1 (1991), pp. 62-99.', '<w:sz w:val="20"/>')),
             note('endnote', 2, run(' Ibid., p. 70.', '<w:sz w:val="20"/>'))]
build('citations-mixed.docx', mixed_foot, mixed_end, refs=[('footnote', 1), ('endnote', 1), ('footnote', 2), ('endnote', 2)])
