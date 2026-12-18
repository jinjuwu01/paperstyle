# PaperStyle

Journal formatting for Chinese history manuscripts.

PaperStyle formats a Word manuscript for an English-language journal in Chinese history: typeface, size, line spacing, margins, paper size, and conversion between footnotes and endnotes. It also corrects the citations in the notes to the journal's style, writing each correction as a Word tracked change. It runs entirely in the browser, and before it offers a download it reopens the formatted copy and compares it with the original, character by character.

## Try it

1. Open the deployed site, or download [PaperStyle.html](docs/PaperStyle.html) (Download raw file on GitHub) and open it in a desktop browser. The single file also works offline.
2. Choose **Try the sample**, or load a `.docx` manuscript of up to 20 MB.
3. Choose a journal, compare the original and formatted previews, then select **Review and download** to see the checks and save a new Word copy.
4. In Word, open the **Review** tab to accept or reject each citation change.

## Supported journals

Presets follow each journal's published guidelines, checked in December 2026. Where a journal doesn't specify type or spacing, PaperStyle uses 12 pt Times New Roman, double-spaced, and the interface labels it as a default.

| Journal | Notes | What PaperStyle applies | Source |
| --- | --- | --- | --- |
| Asia Major | Footnotes | Double spacing, 1-inch margins | [Style sheet](https://www1.ihp.sinica.edu.tw/Publications/AsiaMajor2) |
| Early China | Footnotes | Times New Roman 12 pt, PMingLiU for Chinese, double spacing, no justification | [Cambridge](https://www.cambridge.org/core/journals/early-china/information/author-instructions/preparing-your-materials) |
| Harvard Journal of Asiatic Studies | Footnotes | Times New Roman 12 pt, PMingLiU for Chinese, double spacing, 1-inch margins, no justification | [HJAS](https://hjas.org/submissions/manuscripts) |
| The Journal of Asian Studies | Endnotes | 12 pt, double spacing, US Letter, 1-inch margins | [Duke University Press](https://read.dukeupress.edu/journal-of-asian-studies/pages/Submission_Guidelines) |
| Journal of Chinese History | Footnotes | Footnotes; type and spacing are defaults | [Cambridge](https://www.cambridge.org/core/journals/journal-of-chinese-history/information/author-instructions/preparing-your-materials) |
| Journal of Song-Yuan Studies | Footnotes | Times New Roman 12 pt, SimSun for Chinese, double spacing, 1-inch margins | [Style sheet](https://www.songyuan.org/Downloads/JSYSStyleSheet.pdf) |
| Late Imperial China | Footnotes | 12 pt, double spacing, US Letter, 1-inch margins | [JHU Press](https://qingstudies.press.jhu.edu/authors) |
| Modern China | Endnotes | Double spacing, bibliography on a new page | [SAGE](https://www.sagepub.com/docs/default-source/msg/mcx.pdf) |
| T’oung Pao | Footnotes | Times New Roman 12 pt, SimSun (Songti) for Chinese, double spacing, 1-inch margins, no justification | [Brill](https://brill.com/fileasset/downloads_products/Author_Instructions/TPAO.pdf) |
| Twentieth-Century China | Footnotes | Times New Roman 12 pt, double spacing | [JHU Press](https://www.press.jhu.edu/journals/twentieth-century-china/author-guidelines) |

Journal data lives in `src/journals.js`: each entry has its preset, which settings the journal specifies, a summary for the comparison table, word limits, automatic checks and a checklist of what the author still has to do. Update the entry and `CHECKED` whenever a journal revises its instructions.

## Citation correction

PaperStyle reads each footnote or endnote and recognizes books, journal articles, chapters in edited volumes, Chinese-language works in pinyin with characters, premodern works cited by juan and folio, and archival documents. A citation is rewritten only when every part of it is accounted for and no word would be lost except those a style rule removes; anything else is left as written and listed in the report.

| Rule | Journals |
| --- | --- |
| Full citation first, then author and short title | All journals with notes |
| Ibid. replaced with the short form | All except T’oung Pao, which allows ibid. for a single work in the previous note |
| Places of publication left out for books from 1900 on | HJAS, Late Imperial China, Twentieth-Century China (Chicago 18) |
| Characters removed from the notes | Late Imperial China, Twentieth-Century China |
| Characters kept, except in journal titles | Journal of Chinese History |
| Missing English translations of Chinese titles flagged | Twentieth-Century China |
| Not applied (author-date or editor's style sheet) | The Journal of Asian Studies, Modern China |

Every rule can be changed under **Adjust**. Notes from reference managers (Zotero, EndNote, Mendeley, Citavi) and notes with links or fields are left alone. Archival call numbers and dates are never changed. The bibliography is not changed yet. The rules live in `src/citations.js`; `src/revisions.js` writes them into the Word file as insertions, deletions and formatting changes.

Automatic checks, where a journal calls for them: remaining notes of the wrong type, bibliography present or absent, word limits and the share of words in notes, Chinese characters in notes or the bibliography, ibid. and op. cit., p. and pp. in notes, page numbers, embedded tables and figures, an author name in the file properties, and comments.

## Roadmap

1. **Manuscript formatting** (available). Layout only; the text is never altered.
2. **Citation correction** (available, new). Books, articles, chapters, Chinese-language and premodern works, and archival documents in the notes, corrected to the journal's style as tracked changes. Bibliography entries come next.
3. **Citation verification** (planned). Check publication details against DOI and Crossref records and flag likely errors or missing citations.

## Data and limits

- The browser edits the DOCX package directly and preserves reference-manager fields, images and untouched parts. Before enabling download, it reopens the output and compares the text, notes, bibliography and anchors with the original. When citations were corrected, it also confirms that rejecting every tracked change restores the original notes exactly, and that accepting them gives the corrected citations. A failed comparison blocks the download.
- Only native Word notes are converted, and only when the set is internally consistent. Mixed footnotes and endnotes, custom marks and conflicting links stay where they are.
- The preview is drawn to scale from the document's page size, margins, styles and spacing, but it shows continuous text. Check pagination, equations, figures, headers, footers and field updates in Word. Encrypted or restricted files, signatures, macros and unresolved tracked changes are unsupported.
- Nothing is uploaded and there are no analytics. Scripts, icons and fonts are bundled into the page. The web host receives ordinary page requests.

## Development and verification

Use Node.js 22 or later and Python 3.11 or later. Build from the repository root.

```sh
npm ci
npm run build
npm start
```

The development server runs at `http://127.0.0.1:3000/`. In another terminal, run the tests. They generate synthetic manuscripts and keep their output in ignored folders.

```sh
python -m pip install -r tests/requirements.txt
python -m playwright install chromium
npm test
npm run test:ui
```

`node tests/citations.test.mjs` runs the citation rules on their own, and `python tests/check_citations.py` corrects the sample manuscript in Chromium and checks the tracked changes independently. `src/engine.js` formats the package and checks the reloaded output. `src/notes.js` converts native notes, relationships and settings. `src/journals.js` holds the journal requirements, and `src/app.js` the interface. `tests/fixtures/verify.py` independently checks downloaded Word packages with Python. Rebuild after changing rules or the interface.

## Deployment

Only `docs/` is published. In the repository's Pages settings, serve the `main` branch from `/docs`, and keep the repository private if your GitHub plan allows Pages for private repositories. Visitors can download every client asset, so keep real manuscripts out of the repository. Third-party notices are in [licenses.txt](src/licenses.txt).

[Pilot plan](PILOT.md)
