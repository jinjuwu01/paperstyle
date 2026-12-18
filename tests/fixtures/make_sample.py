"""Rebuild src/sample.docx: the demo manuscript shown on the site.

Its notes contain the citation problems that PaperStyle corrects: a book title in
quotation marks, a place of publication, "pp.", ibid., a repeated full citation and
Chinese characters. The cited works are real; their details were checked against
the publishers' records. Run from the repository root: python tests/fixtures/make_sample.py
"""
import io, re, zipfile
from pathlib import Path

SRC = Path('src/sample.docx')
SUP = '<w:rPr><w:vertAlign w:val="superscript"/></w:rPr>'
NOTES = [
    ' For the earlier history of Huizhou merchants, see Joseph P. McDermott, *The Making of a New Rural Order in South China*, vol. 2 (Cambridge University Press, 2020).',
    ' Timothy Brook, "The Confusions of Pleasure: Commerce and Culture in Ming China", Berkeley: University of California Press, 1998, pp. 45–47.',
    ' Ibid., p. 52.',
    ' Kenneth Pomeranz, "Water to Iron, Widows to Warlords: The Handan Rain Shrine in Modern Chinese History", Late Imperial China, vol. 12, no. 1 (1991), pp. 62-99.',
    ' Fu Yiling 傅衣凌, *Ming Qing shidai shangren ji shangye ziben* 明清時代商人及商業資本 (Beijing: Renmin chubanshe, 1956), 23.',
    ' Timothy Brook, *The Confusions of Pleasure: Commerce and Culture in Ming China* (Berkeley: University of California Press, 1998), 112.',
]
BODY = [
    ['In the eighteenth century, merchants from Huizhou built trading networks that linked the towns of the lower Yangzi to distant markets.', 1,
     ' Their letters reveal how much these networks depended on ties of kinship and trust.', 2],
    ['A letter sent home could carry news of silk prices alongside instructions for a family wedding.', 3,
     ' Read together, these details bring the household into the history of long-distance trade.', 4],
    ['This study reads family correspondence alongside local gazetteers.', 5,
     ' Where a gazetteer records the cost of a bridge, a letter may tell us who promised to pay for it.', 6],
]

def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def text_run(text, italic=False, size=None):
    props = ('<w:i/>' if italic else '') + (f'<w:sz w:val="{size}"/>' if size else '')
    return f'<w:r>{"<w:rPr>"+props+"</w:rPr>" if props else ""}<w:t xml:space="preserve">{esc(text)}</w:t></w:r>'

def note(n, text):
    runs = ''.join(text_run(part, k % 2 == 1, 20) for k, part in enumerate(text.split('*')) if part)
    return f'<w:footnote w:id="{n}"><w:p><w:r>{SUP}<w:footnoteRef/></w:r>{runs}</w:p></w:footnote>'

def paragraph(parts):
    out = ''
    for part in parts:
        out += f'<w:r>{SUP}<w:footnoteReference w:id="{part}"/></w:r>' if isinstance(part, int) else text_run(part)
    return f'<w:p>{out}</w:p>'

files = {}
with zipfile.ZipFile(SRC) as z:
    infos = z.infolist()
    for info in infos:
        files[info.filename] = z.read(info.filename)

doc = files['word/document.xml'].decode()
plain = re.findall(r'<w:p>(?:(?!<w:p>).)*?</w:p>', doc)
body = [p for p in plain if 'pStyle' not in p and '<w:t' in p]
assert len(body) == 3, len(body)
for old, new in zip(body, BODY):
    doc = doc.replace(old, paragraph(new), 1)
files['word/document.xml'] = doc.encode()

foot = files['word/footnotes.xml'].decode()
foot = re.sub(r'<w:footnote w:id="1">.*?</w:footnote>', '', foot, flags=re.S)
foot = foot.replace('</w:footnotes>', ''.join(note(k + 1, t) for k, t in enumerate(NOTES)) + '</w:footnotes>')
files['word/footnotes.xml'] = foot.encode()

buf = io.BytesIO()
with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
    for info in infos:
        z.writestr(info, files[info.filename])
SRC.write_bytes(buf.getvalue())
print('Rebuilt', SRC, 'with', len(NOTES), 'footnotes')
