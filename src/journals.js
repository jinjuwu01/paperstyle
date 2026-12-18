// Requirements summarized from each journal's published author guidelines.
// Everything here was checked against the linked source in December 2026.
// When a journal revises its instructions, update the entry and CHECKED.
export const CHECKED='December 2026'

export const latinFonts=['Times New Roman','Garamond','Georgia','Cambria','Arial','Calibri']
export const cjkFonts=['PMingLiU','MingLiU','SimSun','Songti TC','Songti SC']

// Citation settings: cite turns correction on; shorten uses author and short
// title after the first full note; ibid replaces ibid. with that short form;
// place leaves out places of publication for books from 1900 on; han keeps or
// removes characters ('journal' keeps them except in journal titles);
// translate flags romanized titles that lack an English translation.
const base={font:'Times New Roman',cjk:'',pt:12,spacing:2,notes:'footnote',paper:'',margins:0,ragged:false,center:true,hanging:true,newPage:false,
  cite:true,shorten:true,ibid:true,place:false,han:'keep',translate:false}

// Fields
//   preset      settings applied when the journal is chosen
//   citeOff     why citation correction doesn't apply, for journals it can't serve
//   from        settings the journal itself specifies; the rest are PaperStyle defaults
//   table       one-line summaries for the comparison table
//   words       word limits PaperStyle can estimate
//   bibliography  required | none | references | optional
//   checks      automatic checks to run on the manuscript
//   todo        what the author still has to do in Word or the submission system
export const journals=[
  {
    id:'am',name:'Asia Major',mono:'AM',
    publisher:'Institute of History and Philology, Academia Sinica',
    url:'https://www1.ihp.sinica.edu.tw/Publications/AsiaMajor2',
    preset:{...base,margins:1},
    from:['spacing','margins','notes','shorten'],
    table:{notes:'Footnotes',text:'Double-spaced, notes included',page:'Margins of 1 in or more',length:'About 65 pages with notes',citations:'Full first note, then short title; list of abbreviations instead of a bibliography'},
    bibliography:'none',
    checks:{blind:true},
    todo:[
      'Leave out the bibliography and supply a list of abbreviations instead.',
      'Give full publication details at the first citation and short titles after that.',
      'Put Chinese in traditional characters, and any Japanese, directly in the text. Romanize Chinese in pinyin.',
      'Keep the article to about 65 typescript pages, notes included.',
      'Remove your name and affiliation from the manuscript, and send an abstract and a cover letter with your contact details.'
    ]
  },
  {
    id:'ec',name:'Early China',mono:'EC',
    publisher:'Cambridge University Press',
    url:'https://www.cambridge.org/core/journals/early-china/information/author-instructions/preparing-your-materials',
    preset:{...base,cjk:'PMingLiU',ragged:true},
    from:['font','cjk','pt','spacing','notes','ragged','shorten','han'],
    table:{notes:'Footnotes',text:'Times New Roman 12 pt, double-spaced, not justified',page:'Not specified',length:'About 20–75 pages, 125 at most',citations:'Chicago Manual of Style, notes'},
    bibliography:'optional',
    checks:{blind:true,noPp:'Early China omits p. and pp. in footnotes.'},
    todo:[
      'Follow Chicago Manual of Style conventions in the footnotes, without p. or pp. before page numbers.',
      'Use traditional characters, given only after the first mention of a word or name, with a space before them. Use MS Mincho for Japanese.',
      'Romanize in pinyin without tone marks.',
      'Send English and Chinese abstracts with three to five keywords in each language, and put your name and contact details in a separate file.',
      'Remove your name and any notes that identify you.'
    ]
  },
  {
    id:'hjas',name:'Harvard Journal of Asiatic Studies',mono:'HJAS',
    publisher:'Harvard-Yenching Institute',
    url:'https://hjas.org/submissions/manuscripts',
    preset:{...base,cjk:'PMingLiU',margins:1,ragged:true,place:true},
    from:['font','cjk','pt','spacing','margins','notes','ragged','shorten','ibid','place','han'],
    table:{notes:'Footnotes',text:'Times New Roman 12 pt, double-spaced throughout',page:'1 in margins, not justified',length:'10,000–15,000 words with notes',citations:'Chicago 18 notes; no bibliography'},
    words:{min:10000,max:15000,label:'main text and notes'},
    noteShare:.25,
    bibliography:'none',
    checks:{blind:true,pageNumbers:true,separateFigures:true},
    todo:[
      'Follow the HJAS Style Sheet and the Chicago Manual of Style Online (18th edition). Don’t use author-date citations.',
      'Number the pages, and avoid any other running header or footer.',
      'Give Chinese, Japanese and Korean characters only once, at first mention. Use MS Mincho for Japanese and Batang for Korean.',
      'Upload the title with a 100–150-word abstract, and any figures and tables, as separate files.',
      'If you used AI tools, say so in an unnumbered note at the start of the manuscript and when you submit.',
      'Remove your name and acknowledgments, and don’t call your published work “my” work.'
    ]
  },
  {
    id:'jas',name:'The Journal of Asian Studies',mono:'JAS',
    publisher:'Duke University Press for the Association for Asian Studies',
    url:'https://read.dukeupress.edu/journal-of-asian-studies/pages/Submission_Guidelines',
    preset:{...base,notes:'endnote',paper:'letter',margins:1,cite:false},
    from:['pt','spacing','paper','margins','notes','cite'],
    citeOff:'The Journal of Asian Studies uses author-date citations. PaperStyle corrects citations in notes, so it leaves yours as written.',
    table:{notes:'Endnotes',text:'12 pt, double-spaced throughout',page:'US Letter, 1 in margins',length:'8,000–10,000 words with notes and references',citations:'Chicago 17 author-date'},
    words:{min:8000,max:10000,label:'including notes and references'},
    bibliography:'references',
    checks:{blind:true,separateFigures:true},
    todo:[
      'Cite in Chicago author-date style (17th edition, chapter 15), and keep notes to a minimum.',
      'Open with an abstract of about 150 words and three to five keywords.',
      'Romanize Chinese in pinyin, Japanese in Hepburn and Korean in McCune-Reischauer.',
      'Supply figures and tables as separate files.',
      'Remove your name, and put the competing-interests statement on a separate title page.'
    ]
  },
  {
    id:'jch',name:'Journal of Chinese History',mono:'JCH',
    publisher:'Cambridge University Press',
    url:'https://www.cambridge.org/core/journals/journal-of-chinese-history/information/author-instructions/preparing-your-materials',
    preset:{...base,han:'journal'},
    from:['notes','shorten','ibid','place','han'],
    table:{notes:'Footnotes',text:'Not specified',page:'Not specified',length:'Not stated',citations:'Any system at submission; journal style after acceptance'},
    bibliography:'optional',
    file:'Journal of Chinese History asks for DOC or RTF files. PaperStyle saves a .docx file, so use Save As in Word before you submit.',
    checks:{blind:true,noIbid:'After acceptance, the journal doesn’t use ibid. or op. cit.',noPp:'After acceptance, the journal doesn’t use p. or pp. before page numbers.'},
    todo:[
      'Include an abstract of up to 150 words and three to five keywords.',
      'Any citation system works for review. After acceptance, give full details in the first note, then the surname and a short title.',
      'Cite juan numbers for Chinese sources. Give pinyin, with characters at the first mention of a person or title.',
      'Place figures and tables roughly where they belong in the text.',
      'Keep your name and affiliation out of the manuscript and put them in the cover letter.'
    ]
  },
  {
    id:'jsys',name:'Journal of Song-Yuan Studies',mono:'JSYS',
    publisher:'Society for Song, Yuan, and Conquest Dynasties Studies',
    url:'https://www.songyuan.org/Downloads/JSYSStyleSheet.pdf',
    preset:{...base,cjk:'SimSun',margins:1},
    from:['font','cjk','pt','spacing','margins','notes','ibid','han'],
    table:{notes:'Footnotes',text:'Times New Roman 12 pt, double-spaced throughout',page:'1 in margins',length:'Not stated',citations:'Journal style sheet; complete footnotes, no ibid.'},
    bibliography:'optional',
    checks:{blind:true,noIbid:'The style sheet asks you to avoid ibid. and op. cit.'},
    todo:[
      'Give complete footnotes. A bibliography isn’t required.',
      'For premodern Chinese sources, cite juan and folio numbers (a and b), never continuous pagination alone.',
      'Use pinyin and traditional characters, except when citing modern work published in simplified characters.',
      'Use one space after sentences, no hyphenation, and a space between Chinese characters and the English around them.',
      'Put only the title on the first page, and email the manuscript to both editors.'
    ]
  },
  {
    id:'lic',name:'Late Imperial China',mono:'LIC',
    publisher:'Johns Hopkins University Press',
    url:'https://qingstudies.press.jhu.edu/authors',
    preset:{...base,paper:'letter',margins:1,place:true,han:'remove'},
    from:['pt','spacing','paper','margins','notes','shorten','ibid','place','han'],
    table:{notes:'Footnotes',text:'12 pt, double-spaced throughout',page:'US Letter, 1 in margins',length:'Up to 15,000 words with notes and references',citations:'Chicago 18, notes and bibliography'},
    words:{max:15000,label:'including notes and references'},
    bibliography:'required',
    file:'Late Imperial China asks for Word .doc files. PaperStyle saves a .docx file, so use Save As in Word or ask the editor whether .docx is accepted.',
    checks:{blind:true,noHanNotes:true,noHanBib:true},
    todo:[
      'Follow the humanities style of the Chicago Manual of Style, 18th edition, with footnotes and a bibliography.',
      'Translate the titles of Asian-language works in the bibliography, in parentheses.',
      'Give Chinese characters for names and terms in the main text, preferably traditional characters in a Unicode font.',
      'Romanize Chinese in pinyin, Manchu in Möllendorff, Japanese in Hepburn and Korean in McCune-Reischauer.',
      'Remove your name for double-blind review.'
    ]
  },
  {
    id:'mc',name:'Modern China',mono:'MC',
    publisher:'SAGE Publications',
    url:'https://www.sagepub.com/docs/default-source/msg/mcx.pdf',
    preset:{...base,notes:'endnote',newPage:true,cite:false},
    from:['spacing','notes','newPage'],
    citeOff:'Modern China gives authors its style sheet on request, so PaperStyle leaves citations as written.',
    table:{notes:'Endnotes',text:'Double-spaced',page:'Not specified',length:'Not stated',citations:'Style sheet from the editor'},
    bibliography:'references',
    checks:{},
    todo:[
      'Start the endnotes, references, tables and charts each on a separate page. PaperStyle starts the reference list on a new page; check the rest in Word.',
      'Ask the editor for the journal’s style sheet before you finalize citations.',
      'Email the manuscript as a Word document.'
    ]
  },
  {
    id:'tp',name:'T’oung Pao',mono:'TP',
    publisher:'Brill',
    url:'https://brill.com/fileasset/downloads_products/Author_Instructions/TPAO.pdf',
    preset:{...base,cjk:'SimSun',margins:1,ragged:true,ibid:false},
    from:['font','cjk','pt','spacing','margins','notes','ragged','shorten','ibid','han'],
    table:{notes:'Footnotes',text:'Times New Roman 12 pt, double-spaced; notes may be single',page:'1 in margins, not justified',length:'Not stated',citations:'Full first note, then short title; no bibliography'},
    bibliography:'none',
    checks:{},
    todo:[
      'Give a full citation the first time a work appears and a short title after that. Use ibid. only for a single work cited in the previous note.',
      'Use traditional characters set in Songti, and pinyin without tone marks.',
      'Use American spelling and punctuation, including the serial comma.',
      'Include an abstract of up to 150 words and three to eight keywords.',
      'Email the Word file to all three editors, with your mailing address.'
    ]
  },
  {
    id:'tcc',name:'Twentieth-Century China',mono:'TCC',
    publisher:'Johns Hopkins University Press',
    url:'https://www.press.jhu.edu/journals/twentieth-century-china/author-guidelines',
    preset:{...base,place:true,han:'remove',translate:true},
    from:['font','pt','spacing','notes','shorten','ibid','place','han','translate'],
    table:{notes:'Footnotes',text:'Times New Roman 12 pt, double-spaced throughout',page:'Not specified',length:'Up to 10,000 words with footnotes',citations:'Chicago 18 notes, without places of publication'},
    words:{max:10000,label:'including footnotes; the abstract and captions also count'},
    bibliography:'optional',
    checks:{blind:true,noHanNotes:true,noIbid:'The journal doesn’t use ibid.',separateFigures:true},
    todo:[
      'Follow Chicago 18 humanities style and leave out places of publication. Translate Chinese titles in square brackets after the pinyin.',
      'Give characters with pinyin for Chinese names and terms in the text, in a Unicode font other than Times New Roman.',
      'Add an abstract of up to 150 words and about six keywords.',
      'Upload tables and figures as separate files, and list captions at the end of the main file.',
      'Remove your name from the text and from the file properties with Word’s Document Inspector.'
    ]
  }
]

export const byId=Object.fromEntries(journals.map(j=>[j.id,j]))
