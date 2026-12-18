import {unzipSync,zipSync} from 'fflate'
import {convertNotes} from './notes.js'
import {correctNotes} from './citations.js'
import {readParagraph,writeParagraph,rejectAll,acceptAll,canonical,plainText} from './revisions.js'

const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const A='http://schemas.openxmlformats.org/drawingml/2006/main'
const DC='http://purl.org/dc/elements/1.1/'
const CP='http://schemas.openxmlformats.org/package/2006/metadata/core-properties'
const MAIN='word/document.xml', TYPES='[Content_Types].xml'
const paths=[MAIN,'word/footnotes.xml','word/endnotes.xml']
const attr=(e,k='val')=>e?.getAttributeNS(W,k)
const nodes=(e,tag)=>Array.from(e.getElementsByTagNameNS(W,tag))
const child=(e,k)=>e && Array.from(e.children).find(c=>c.namespaceURI===W && c.localName===k)
const encoded=s=>new TextEncoder().encode(s)
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b)
const same=(a,b)=>a.length===b.length && a.every((byte,i)=>b[i]===byte)
const mb=1024*1024
const HAN=/\p{Script=Han}/u
const WORD=/\p{Script=Han}|[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu
export const messages={
  bad:'This file could not be read. Save an unencrypted .docx copy in Word and try again.',
  large:'This file is larger than 20 MB. Compress the images in Word and try again.',
  complex:'The unpacked document is too large or complex to process. Reduce the file size and try again.',
  macros:'PaperStyle can’t process documents with macros, digital signatures or ActiveX controls. Save a plain .docx copy in Word and try again.',
  macroEnabled:'Save a macro-free .docx copy in Word and try again.',
  tracked:'This document contains tracked changes. Accept or reject them in a copy of the file in Word, then try again.',
  altChunk:'Some embedded content has to be processed by Word first. Open the document in Word, save a new copy and try again.',
  protected:'Editing is restricted in this document. Choose an editable Word copy.',
  tooMany:'This document has too many paragraphs or formatting segments. Split it into smaller files in Word.',
  empty:'No body text was found. Image-only scans can’t be formatted.',
  mismatch:'The formatted copy didn’t match the original text, so the download was stopped. Your original file is unchanged.',
  noteCount:'The number of notes changed during formatting, so the download was stopped.'
}
const fail=message=>{throw new UserError(message)}
export class UserError extends Error {}

function unpack(bytes){
  let size=0, count=0
  const names=new Set()
  if(bytes.length>20*mb) fail(messages.large)
  const files=unzipSync(bytes,{filter:({name,originalSize,compression,size:compressed})=>{
    if(++count>2500 || (size+=originalSize)>80*mb || (name.endsWith('.xml')&&originalSize>12*mb))
      fail(messages.complex)
    if(!name||names.has(name.toLowerCase())||name.includes('\\')||name.startsWith('/')||name.split('/').some(x=>['.','..','__proto__','prototype','constructor'].includes(x))||(!compression&&compressed!==originalSize))fail(messages.bad)
    if(/vbaProject|_xmlsignatures|activeX/i.test(name))fail(messages.macros)
    names.add(name.toLowerCase())
    return true
  }})
  if(!files[MAIN]||!files[TYPES]||!files['_rels/.rels']||!decode(files[TYPES]).includes('wordprocessingml.document.main+xml'))fail(messages.bad)
  for(const [k,b] of Object.entries(files)){
    if(/\.(xml|rels)$/i.test(k)&&/<!DOCTYPE|<!ENTITY/i.test(decode(b)))fail(messages.bad)
    if(k===TYPES&&/macroEnabled/i.test(decode(b)))fail(messages.macroEnabled)
  }
  return files
}
function parse(b){
  const doc=new DOMParser().parseFromString(decode(b),'application/xml')
  if(doc.getElementsByTagName('parsererror').length||doc.documentElement.namespaceURI!==W)fail(messages.bad)
  return doc
}
// Parts outside WordprocessingML (theme, document properties) are read only for
// information. A damaged part is ignored instead of rejecting the manuscript.
function looseParse(b){
  try{
    const doc=new DOMParser().parseFromString(decode(b),'application/xml')
    return doc.getElementsByTagName('parsererror').length?null:doc
  }catch{return null}
}
const serialize=doc=>encoded(new XMLSerializer().serializeToString(doc))
function parts(files,revisions=false){
  const docs=paths.map(p=>files[p]?parse(files[p]):null)
  if(!child(docs[0].documentElement,'body'))fail(messages.bad)
  for(const doc of docs) if(doc){
    if(!revisions&&['del','ins','moveFrom','moveTo','pPrChange','rPrChange','sectPrChange','delText','tblPrChange'].some(k=>doc.getElementsByTagNameNS(W,k).length))
      fail(messages.tracked)
    if(doc.getElementsByTagNameNS(W,'altChunk').length)fail(messages.altChunk)
  }
  return docs
}
function ordinaryNotes(doc){
  return doc?[...doc.documentElement.children].filter(n=>!attr(n,'type')||attr(n,'type')==='normal'):[]
}
// Text nodes are compared one by one, not as joined text. Include Word fields,
// note anchor locations, control characters, math and embedded object IDs.
const keys=new Set('t delText instrText delInstrText tab br cr sym softHyphen noBreakHyphen fldChar fldSimple footnoteReference endnoteReference footnoteRef endnoteRef p r pStyle rStyle b i bCs iCs u highlight strike vertAlign drawing pict object hyperlink blip bookmarkStart bookmarkEnd commentReference'.split(' '))
function signature(root){
  const out=[]
  for(const el of root.getElementsByTagName('*')){
    let key=el.localName
    if(!keys.has(key))continue
    if(key==='p'){out.push('p');continue}
    const attrs=[...el.attributes].map(a=>[a.namespaceURI,a.localName,a.value]).sort()
    out.push([key.replace(/^(foot|end)noteRef/,'noteRef'),attrs,['t','instrText','delInstrText','delText'].includes(key)?el.textContent:''])
  }
  return JSON.stringify(out)
}
function fingerprint(docs){
  const notes=docs.slice(1).flatMap(doc=>ordinaryNotes(doc).map(n=>[attr(n,'id'),signature(n)]))
  return signature(docs[0])+JSON.stringify(notes)
}
function themeFonts(files){
  const out={}
  const path=Object.keys(files).find(k=>/^word\/theme\/theme\d*\.xml$/.test(k))
  const xml=path&&looseParse(files[path])
  if(!xml)return out
  for(const kind of ['major','minor']){
    const font=xml.getElementsByTagNameNS(A,kind+'Font')[0]
    const latin=font&&[...font.children].find(c=>c.localName==='latin')
    if(latin)out[kind]=latin.getAttribute('typeface')||''
  }
  return out
}
function getStyles(files){
  const map=new Map()
  map.defaults={p:null,r:null}
  map.defaultPara='Normal'
  if(files['word/styles.xml']){
    const xml=parse(files['word/styles.xml'])
    for(const e of nodes(xml,'style')){
      const id=attr(e,'styleId')
      map.set(id,{name:attr(child(e,'name')),base:attr(child(e,'basedOn')),p:child(e,'pPr'),r:child(e,'rPr')})
      if(attr(e,'type')==='paragraph'&&['1','true','on'].includes(attr(e,'default')))map.defaultPara=id
    }
    const defaults=child(xml.documentElement,'docDefaults')
    map.defaults={p:child(child(defaults,'pPrDefault'),'pPr'),r:child(child(defaults,'rPrDefault'),'rPr')}
  }
  map.theme=themeFonts(files)
  return map
}
// Ordered property sources: direct formatting, the style chain, then document defaults.
function chain(styles,id){
  const out=[], seen=new Set()
  for(let s=styles.get(id);s&&!seen.has(s);s=styles.get(s.base)){seen.add(s);out.push(s)}
  return out
}
function find(sources,key,names){
  for(const src of sources){
    const e=child(src,key)
    if(e&&(!names||names.some(n=>e.hasAttributeNS(W,n))))return e
  }
}
function fontOf(sources,kind,theme){
  for(const src of sources){
    const e=child(src,'rFonts')
    if(!e)continue
    const themed=attr(e,kind+'Theme')
    if(themed)return kind==='ascii'?theme[/^major/.test(themed)?'major':'minor']||'':''
    if(attr(e,kind))return attr(e,kind)
  }
  return ''
}
function metadata(files){
  const out={author:false,comments:0,pageNumbers:false}
  const core=files['docProps/core.xml']&&looseParse(files['docProps/core.xml'])
  if(core)out.author=[...core.getElementsByTagNameNS(DC,'creator'),...core.getElementsByTagNameNS(CP,'lastModifiedBy')].some(e=>e.textContent.trim())
  const comments=files['word/comments.xml']&&looseParse(files['word/comments.xml'])
  if(comments)out.comments=nodes(comments,'comment').length
  for(const [k,b] of Object.entries(files)){
    if(!/^word\/(header|footer)\d*\.xml$/.test(k))continue
    const xml=looseParse(b)
    if(xml&&(nodes(xml,'instrText').some(e=>/^\s*PAGE\b/.test(e.textContent))||nodes(xml,'fldSimple').some(e=>/^\s*PAGE\b/.test(attr(e,'instr')||''))))out.pageNumbers=true
  }
  return out
}
export function inspect(bytes){
  try{
    const files=unpack(bytes)
    if(files['word/settings.xml']){
      const settings=parse(files['word/settings.xml'])
      if(nodes(settings,'documentProtection').some(e=>['1','true','on'].includes(attr(e,'enforcement'))))fail(messages.protected)
    }
    const docs=parts(files)
    if(docs.some(d=>d&&(d.getElementsByTagNameNS(W,'r').length>55000||d.getElementsByTagNameNS(W,'p').length>15000)))fail(messages.tooMany)
    if(!nodes(docs[0],'t').some(t=>t.textContent.trim()))fail(messages.empty)
    const styles=getStyles(files)
    return {files,styles,before:fingerprint(docs),preview:extract(docs,styles),meta:metadata(files)}
  }catch(e){if(e instanceof UserError)throw e;fail(messages.bad)}
}

// Insert properties in schema order to preserve compatibility with desktop Word.
const order={
 pPr:'pStyle keepNext keepLines pageBreakBefore framePr widowControl numPr suppressLineNumbers pBdr shd tabs suppressAutoHyphens kinsoku wordWrap overflowPunct topLinePunct autoSpaceDE autoSpaceDN bidi adjustRightInd snapToGrid spacing ind contextualSpacing mirrorIndents suppressOverlap jc textDirection textAlignment textboxTightWrap outlineLvl divId cnfStyle rPr sectPr pPrChange',
 rPr:'rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang eastAsianLayout specVanish oMath rPrChange',
 sectPr:'headerReference footerReference footnotePr endnotePr type pgSz pgMar paperSrc pgBorders lnNumType pgNumType cols formProt vAlign noEndnote titlePg textDirection bidi rtlGutter docGrid printerSettings sectPrChange'
}
function prop(parent,key,values={}){
  let e=child(parent,key)
  if(!e){
    e=parent.ownerDocument.createElementNS(W,'w:'+key)
    const names=order[parent.localName]?.split(' ')
    const before=names?[...parent.children].find(n=>names.indexOf(n.localName)>names.indexOf(key)):parent.firstChild
    parent.insertBefore(e,before||null)
  }
  for(const [k,v] of Object.entries(values))if(v==null)e.removeAttributeNS(W,k);else e.setAttributeNS(W,'w:'+k,String(v))
  return e
}

function numbered(pp,style,styles){
  let num=child(pp,'numPr')
  const seen=new Set()
  while(!num&&style&&!seen.has(style)){
    seen.add(style)
    num=child(style.p,'numPr')
    style=styles.get(style.base)
  }
  return !!num && attr(child(num,'numId'))!=='0'
}
function classify(doc,styles){
  let refs=false
  return nodes(doc,'p').map(p=>{
    const pp=child(p,'pPr')
    const id=attr(child(pp,'pStyle'))||styles.defaultPara
    const style=styles.get(id)
    const name=(style?.name||id).replace(/\s/g,'')
    const text=nodes(p,'t').map(n=>n.textContent).join('').trim()
    let inTable=false
    for(let n=p.parentElement;n;n=n.parentElement)if(['tc','txbxContent','tbl'].includes(n.localName)){inTable=true;break}
    const title=/^(title|标题|標題)$/i.test(name)
    const head=/^(?:heading|标题|標題|见出し)[1-9]$/i.test(name)||/^[0-8]$/.test(attr(child(pp,'outlineLvl')))
    const bibHead=!inTable&&/^(?:(?:\d+|[ivx]+)[.)]?\s*)?(?:references(?:\s+cited)?|bibliography|works\s+cited|literature\s+cited|sources\s+cited|参考文献|參考文獻|书目|書目|征引文献|引用文獻|引用文献)\s*[:：]?$/i.test(text)
    if(!inTable&&(head||title||/^(?:appendix|appendices|附录|附錄|notes|endnotes|acknowledg(e)?ments|注释|注釋)(\b|$)/i.test(text)))refs=false
    if(bibHead)refs=true
    const bib=!inTable&&!bibHead&&!!text&&(refs||/^(bibliography|references?|参考文献|參考文獻|书目|書目)$/i.test(name))
    return {p,id,style,title,head:head||bibHead,bib,bibHead,text,inTable}
  })
}
const JUSTIFIED=new Set(['both','distribute','thaiDistribute','lowKashida','mediumKashida','highKashida'])
export const PAPER={letter:[12240,15840],a4:[11906,16838]}
function stylePart(doc,styles,opts,role){
  const ps=classify(doc,styles)
  for(const {p,id,title,bib,bibHead,style} of ps){
    if(role && !ordinaryParent(p))continue
    const pp=prop(p,'pPr')
    if(opts.spacing){
      prop(pp,'snapToGrid',{val:0})
      prop(pp,'spacing',{lineRule:'auto',line:Math.round(opts.spacing*240),before:0,after:0,beforeLines:null,afterLines:null,beforeAutospacing:0,afterAutospacing:0})
    }
    // Unjustify: only paragraphs that resolve to justified text become left-aligned.
    if(opts.ragged && JUSTIFIED.has(attr(find([pp,...chain(styles,id).map(s=>s.p),styles.defaults.p],'jc'))))prop(pp,'jc',{val:'left'})
    if(!role && title && opts.center)prop(pp,'jc',{val:'center'})
    if(!role && bibHead && opts.newPage)prop(pp,'pageBreakBefore',{val:1})
    if(!role && bib && opts.hanging && !numbered(pp,style,styles)){
      prop(pp,'ind',{left:720,hanging:720,start:null,leftChars:null,startChars:null,hangingChars:null,firstLine:null,firstLineChars:null})
    }
  }
  for(const r of nodes(doc,'r')){
    if(!r.getElementsByTagNameNS(W,'t').length || child(r,'drawing') || child(r,'pict') || child(r,'object') || (role&&!ordinaryParent(r)))continue
    const rp=prop(r,'rPr')
    const symbol=/symbol|wingdings|webdings|dingbats|cambria math/i.test(attr(child(rp,'rFonts'),'ascii')||'')
    if(opts.font&&!symbol)prop(rp,'rFonts',{ascii:opts.font,hAnsi:opts.font,asciiTheme:null,hAnsiTheme:null})
    if(opts.cjk&&!symbol)prop(rp,'rFonts',{eastAsia:opts.cjk,eastAsiaTheme:null})
    if(opts.pt){
      prop(rp,'sz',{val:opts.pt*2})
      prop(rp,'szCs',{val:opts.pt*2})
    }
  }
  if(!role && (opts.paper || opts.margins)){
    const sects=nodes(doc,'sectPr')
    if(!sects.length){
      const sec=doc.createElementNS(W,'w:sectPr')
      child(doc.documentElement,'body').append(sec)
      sects.push(sec)
    }
    for(const sec of sects){
      if(PAPER[opts.paper]){
        const [w,h]=PAPER[opts.paper]
        const wide=attr(child(sec,'pgSz'),'orient')==='landscape'
        prop(sec,'pgSz',{w:wide?h:w,h:wide?w:h,code:null})
      }
      if(opts.margins){
        const tw=Math.round(opts.margins*1440)
        const mar=prop(sec,'pgMar',{top:tw,bottom:tw,left:tw,right:tw})
        for(const k of ['header','footer','gutter'])if(attr(mar,k)==null)prop(sec,'pgMar',{[k]:k==='gutter'?0:720})
      }
    }
  }
}
function ordinaryParent(e){
  let n=e.parentElement
  while(n && n.localName!=='footnote'&& n.localName!=='endnote')n=n.parentElement
  return n&&(!attr(n,'type')||attr(n,'type')==='normal')?n:null
}
function geometry(doc){
  const body=child(doc.documentElement,'body')
  const sec=child(body,'sectPr')||nodes(doc,'sectPr').pop()
  const size=child(sec,'pgSz'), mar=child(sec,'pgMar')
  const read=(e,k,d,min=1)=>{const v=Math.abs(Number(attr(e,k)));return Number.isFinite(v)&&v>=min?v:d}
  return {w:read(size,'w',12240),h:read(size,'h',15840),left:read(mar,'left',1440,0),right:read(mar,'right',1440,0),top:read(mar,'top',1440,0)}
}
// A continuous text preview. Sizes, spacing and indents are read from direct
// formatting, styles and document defaults so the page can be drawn to scale.
function extract(docs,styles){
  const body=[],footnote=[],endnote=[]
  let references=0, words=0, noteWords=0, bibWords=0, hanBody=false, hanNotes=false, hanBib=false, cut=false
  const lengths=[0,0,0]
  const sequence={footnote:new Map(),endnote:new Map()}
  for(const ref of docs[0].getElementsByTagNameNS(W,'*')){
    if(!['footnoteReference','endnoteReference'].includes(ref.localName))continue
    const group=sequence[ref.localName.replace('Reference','')]
    group.set(attr(ref,'id'),group.size+1)
  }
  for(const [idx,doc] of docs.entries()){
    if(!doc)continue
    const output=[body,footnote,endnote][idx]
    let shown=0
    for(const t of nodes(doc,'t'))if(!idx||ordinaryParent(t))lengths[idx]+=Array.from(t.textContent).length
    let lastNote
    for(const {p,id,title,head,bib,bibHead,text,inTable} of classify(doc,styles)){
      const parent=idx?ordinaryParent(p):null
      if(idx&&!parent)continue
      if(text){
        const n=(text.match(WORD)||[]).length
        words+=n
        if(idx){noteWords+=n;if(HAN.test(text))hanNotes=true}
        else if(bib){references++;bibWords+=n;if(HAN.test(text))hanBib=true}
        else if(HAN.test(text))hanBody=true
      }
      if(shown>=400){if(text)cut=true;continue}
      const pp=child(p,'pPr'), paraStyles=chain(styles,id)
      const psrc=[pp,...paraStyles.map(s=>s.p),styles.defaults.p]
      const rpara=[child(pp,'rPr'),...paraStyles.map(s=>s.r),styles.defaults.r]
      const num=(e,k)=>Number(attr(e,k))||0
      const markSize=Number(attr(find(rpara,'sz')))/2||10
      const runs=[]
      if(parent&&parent!==lastNote){
        const group=sequence[idx===1?'footnote':'endnote']
        runs.push({sup:true,t:(group.get(attr(parent,'id'))||attr(parent,'id'))+' '})
        lastNote=parent
      }
      for(const r of nodes(p,'r')){
        if(r.parentElement?.localName==='p'&&r.parentElement!==p)continue
        const rp=child(r,'rPr')
        const rsrc=[rp,...chain(styles,attr(child(rp,'rStyle'))).map(s=>s.r),...paraStyles.map(s=>s.r),styles.defaults.r]
        const get=k=>find(rsrc,k)
        const on=k=>!!get(k)&&!['0','false','off'].includes(attr(get(k)))
        if(on('vanish'))continue
        const rev=r.parentElement?.localName
        const data={bold:on('b'),italic:on('i'),sup:attr(get('vertAlign'))==='superscript',font:fontOf(rsrc,'ascii',styles.theme),ea:fontOf(rsrc,'eastAsia',styles.theme),pt:Number(attr(get('sz')))/2||10,ins:rev==='ins',del:rev==='del',fmt:!!child(rp,'rPrChange')}
        for(const n of r.children){
          if(n.namespaceURI!==W)continue
          if(['footnoteReference','endnoteReference'].includes(n.localName)){
            const group=sequence[n.localName.replace('Reference','')]
            runs.push({t:String(group.get(attr(n,'id'))||''),sup:true})
          }else if(n.localName==='delText'){
            runs.push({...data,t:n.textContent})
          }else if(['t','br','cr','tab'].includes(n.localName)){
            runs.push({...data,t:n.localName==='t'?n.textContent:n.localName==='tab'?'\t':'\n'})
          }
        }
      }
      const size=Math.max(0,...runs.filter(r=>!r.sup&&r.t.trim()).map(r=>r.pt))||markSize
      const lineEl=find(psrc,'spacing',['line'])
      let spacing=num(lineEl,'line')/240
      if(!spacing||spacing<.5||spacing>4||['exact','atLeast'].includes(attr(lineEl,'lineRule')))spacing=1
      const gap=k=>{
        const lines=find(psrc,'spacing',[k+'Lines'])
        return lines?num(lines,k+'Lines')/100*size*1.15:num(find(psrc,'spacing',[k]),k)/20
      }
      const fh=find(psrc,'ind',['firstLine','hanging','firstLineChars','hangingChars'])
      const indent=(k)=>{const e=find(psrc,'ind',[k,k==='left'?'start':'end',k+'Chars']);return e?(num(e,k+'Chars')?num(e,k+'Chars')/100*size:(num(e,k)||num(e,k==='left'?'start':'end'))/20):0}
      const breakEl=find(psrc,'pageBreakBefore')
      const entry={runs,title,head,bib,bibHead,cell:inTable,spacing,size,align:attr(find(psrc,'jc')),
        before:gap('before'),after:gap('after'),left:indent('left'),right:indent('right'),
        first:fh?(num(fh,'firstLineChars')/100*size||num(fh,'firstLine')/20):0,hang:fh?(num(fh,'hangingChars')/100*size||num(fh,'hanging')/20):0,
        page:!!breakEl&&!['0','false','off'].includes(attr(breakEl))}
      if(text){shown++;output.push(entry)}
      else if(nodes(p,'drawing').length||nodes(p,'pict').length||nodes(p,'object').length)output.push({...entry,figure:true,runs:[]})
      else if(!runs.some(r=>r.sup))output.push({...entry,empty:true,runs:[]})
      else output.push(entry)
    }
  }
  const flags={ibid:0,opcit:0,pp:0}
  for(const doc of docs.slice(1))for(const n of ordinaryNotes(doc)){
    const s=nodes(n,'t').map(t=>t.textContent).join('')
    if(/\bibid\b/i.test(s))flags.ibid++
    if(/\bop\.?\s?cit\b/i.test(s))flags.opcit++
    if(/(?:^|[\s(\[,;:])pp?\.\s?\d/.test(s))flags.pp++
  }
  return {body,footnote,endnote,words,noteWords,bibWords,references,hanBody,hanNotes,hanBib,flags,cut,page:geometry(docs[0]),
    chars:lengths[0],noteChars:lengths[1]+lengths[2],feet:ordinaryNotes(docs[1]).length,ends:ordinaryNotes(docs[2]).length,
    objects:nodes(docs[0],'tbl').length+nodes(docs[0],'drawing').length+nodes(docs[0],'pict').length,
    fields:nodes(docs[0],'fldChar').length+nodes(docs[0],'fldSimple').length}
}

// Reference managers regenerate their citations, so PaperStyle leaves those notes alone.
const MANAGED=/ADDIN\s+(?:ZOTERO|EN\.CITE|CSL_CITATION|Mendeley|PAPERS2|CITAVI|NE\.)/i
function managedNote(note){
  return nodes(note,'instrText').some(e=>MANAGED.test(e.textContent))||nodes(note,'fldSimple').some(e=>MANAGED.test(attr(e,'instr')||''))||
    nodes(note,'tag').some(e=>/zotero|citation|mendeley|csl/i.test(attr(e)||''))
}
function citations(docs,styles,opts){
  // Footnotes and endnotes are separate sequences: ibid. and short forms refer
  // back within the same sequence, in the order the references appear.
  const groups={footnote:[],endnote:[]},seen=new Set()
  const byId={footnote:new Map(ordinaryNotes(docs[1]).map(n=>[attr(n,'id'),n])),endnote:new Map(ordinaryNotes(docs[2]).map(n=>[attr(n,'id'),n]))}
  for(const ref of docs[0].getElementsByTagNameNS(W,'*')){
    if(ref.localName!=='footnoteReference'&&ref.localName!=='endnoteReference')continue
    const kind=ref.localName.replace('Reference','')
    const note=byId[kind].get(attr(ref,'id'))
    if(note&&!seen.has(note)){seen.add(note);groups[kind].push(note)}
  }
  const italicOf=run=>{
    const rp=child(run,'rPr')
    let p=run.parentElement
    while(p&&p.localName!=='p')p=p.parentElement
    const pid=attr(child(child(p,'pPr'),'pStyle'))||styles.defaultPara
    const e=find([rp,...chain(styles,attr(child(rp,'rStyle'))).map(s=>s.r),...chain(styles,pid).map(s=>s.r),styles.defaults.r],'i')
    return !!e&&!['0','false','off'].includes(attr(e))
  }
  const style={place:opts.place?'omit':'keep',ibid:opts.ibid?'replace':'keep',han:opts.han||'keep',shorten:opts.shorten!==false,translate:!!opts.translate}
  let id=0
  for(const doc of docs)if(doc)for(const e of doc.getElementsByTagNameNS(W,'*')){const v=Number(attr(e,'id'));if(Number.isFinite(v)&&v>id)id=v}
  const date=new Date().toISOString().replace(/\.\d{3}Z$/,'Z')
  const ctx={mark:()=>({id:++id,author:'PaperStyle',date})}
  // Edited notes are recorded by position: note order survives serialization
  // and note conversion, while footnote and endnote IDs can coincide.
  const all=docs.slice(1).flatMap(ordinaryNotes)
  const edited=new Map()
  const out={reformatted:0,shortened:0,ibid:0,opcit:0,unrecognized:[],shortFirst:[],translation:[],ibidUnresolved:[],changes:0,notes:0,edited,managed:[],skipped:[]}
  for(const [kind,order] of Object.entries(groups)){
    if(!order.length)continue
    const label=k=>({kind,n:k})
    const models=order.map((note,k)=>{
      const ps=paragraphsOf(note)
      if(managedNote(note)){out.managed.push(label(k+1));return ps.map(p=>({p,model:null}))}
      const list=ps.map(p=>({p,model:readParagraph(p,italicOf)}))
      if(list.some(x=>!x.model&&nodes(x.p,'t').some(t=>t.textContent.trim())))out.skipped.push(label(k+1))
      return list
    })
    const result=correctNotes(models.map(ps=>({paragraphs:ps.map(x=>x.model&&{text:x.model.text,italic:x.model.italic})})),style)
    result.notes.forEach((r,k)=>r.paragraphs.forEach((target,j)=>{
      if(!target)return
      const {p,model}=models[k][j]
      const n=writeParagraph(p,model,target,ctx)
      if(!n)return
      out.changes+=n
      const at=all.indexOf(order[k])
      if(!edited.has(at))edited.set(at,{paragraphs:new Map()})
      edited.get(at).paragraphs.set(paragraphsOf(order[k]).indexOf(p),target.map(s=>s.t).join(''))
    }))
    const rep=result.report
    for(const key of ['reformatted','shortened','ibid','opcit'])out[key]+=rep[key]
    for(const key of ['unrecognized','shortFirst','translation','ibidUnresolved'])out[key].push(...rep[key].map(label))
  }
  out.notes=edited.size
  return out
}
const paragraphsOf=note=>[...note.children].filter(c=>c.namespaceURI===W&&c.localName==='p')
// A fingerprint in which edited paragraphs are compared by their text and run
// formatting rather than by run structure, which tracked changes must split.
// Everything else is compared exactly as in fingerprint().
function mixedFingerprint(docs,edited){
  const notes=docs.slice(1).flatMap(ordinaryNotes).map((n,k)=>{
    const e=edited.get(k)
    if(!e)return [attr(n,'id'),signature(n)]
    return [attr(n,'id'),[...n.children].map(c=>{
      const j=paragraphsOf(n).indexOf(c)
      return e.paragraphs.has(j)?'P'+canonical(c):c.localName+signature(c)
    })]
  })
  return signature(docs[0])+JSON.stringify(notes)
}
export function transform(source,opts){
  const files=Object.assign(Object.create(null),source.files)
  const result=opts.notes?convertNotes(files,opts.notes):{converted:0,warning:''}
  const docs=parts(files)
  docs.forEach((doc,i)=>{
    if(!doc||i&&!ordinaryNotes(doc).length)return
    stylePart(doc,source.styles,opts,i)
  })
  const cite=opts.cite?citations(docs,source.styles,opts):null
  docs.forEach((doc,i)=>{if(doc&&(!i||ordinaryNotes(doc).length))files[paths[i]]=serialize(doc)})
  const bytes=zipSync(files,{level:5})
  const saved=unpack(bytes)
  const tracked=!!cite?.changes
  const checked=parts(saved,tracked)
  const exempt=new Set([...paths,...(result.converted?['word/settings.xml','word/_rels/document.xml.rels','word/_rels/footnotes.xml.rels','word/_rels/endnotes.xml.rels',TYPES]:[])])
  if(Object.keys(source.files).some(k=>!saved[k]||(!exempt.has(k)&&!same(source.files[k],saved[k]))))fail(messages.mismatch)
  if(tracked){
    // Rejecting every tracked change must give back the original text exactly,
    // and accepting them must give exactly the corrected citations.
    const rejected=checked.map(d=>d&&rejectAll(d.cloneNode(true)))
    if(mixedFingerprint(parts(source.files),cite.edited)!==mixedFingerprint(rejected,cite.edited))fail(messages.mismatch)
    const accepted=checked.map(d=>d&&acceptAll(d.cloneNode(true)))
    accepted.slice(1).flatMap(ordinaryNotes).forEach((n,k)=>{
      const want=cite.edited.get(k)
      if(want)for(const [j,text] of want.paragraphs)if(plainText(paragraphsOf(n)[j])!==text)fail(messages.mismatch)
    })
  }else if(fingerprint(checked)!==source.before)fail(messages.mismatch)
  const preview=extract(checked,source.styles)
  if(result.converted&&((opts.notes==='footnote'?preview.feet:preview.ends)!==result.converted))fail(messages.noteCount)
  return {...result,bytes,preview,cite}
}
