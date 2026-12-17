import {unzipSync,zipSync} from 'fflate'
import {convertNotes} from './notes.js'

const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const MAIN='word/document.xml', TYPES='[Content_Types].xml'
const paths=[MAIN,'word/footnotes.xml','word/endnotes.xml']
const attr=(e,k='val')=>e?.getAttributeNS(W,k)
const nodes=(e,tag)=>Array.from(e.getElementsByTagNameNS(W,tag))
const child=(e,k)=>e && Array.from(e.children).find(c=>c.namespaceURI===W && c.localName===k)
const encoded=s=>new TextEncoder().encode(s)
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b)
const same=(a,b)=>a.length===b.length && a.every((byte,i)=>b[i]===byte)
const mb=1024*1024
const bad='无法读取此文件。请用 Word 另存为未加密的标准 .docx 再试。'
const fail=message=>{throw new UserError(message)}
export class UserError extends Error {}

function unpack(bytes){
  let size=0, count=0
  const names=new Set()
  if(bytes.length>20*mb) fail('文件超过 20 MB。请先在 Word 中压缩图片。')
  const files=unzipSync(bytes,{filter:({name,originalSize,compression,size:compressed})=>{
    if(++count>2500 || (size+=originalSize)>80*mb || (name.endsWith('.xml')&&originalSize>12*mb))
      fail('解压后的文档过大或结构过于复杂，请缩小文件后再试。')
    if(!name||names.has(name.toLowerCase())||name.includes('\\')||name.startsWith('/')||name.split('/').some(x=>['.','..','__proto__','prototype','constructor'].includes(x))||(!compression&&compressed!==originalSize))fail(bad)
    if(/vbaProject|_xmlsignatures|activeX/i.test(name))fail('暂不支持含宏、数字签名或 ActiveX 的文档。')
    names.add(name.toLowerCase())
    return true
  }})
  if(!files[MAIN]||!files[TYPES]||!files['_rels/.rels']||!decode(files[TYPES]).includes('wordprocessingml.document.main+xml'))fail(bad)
  for(const [k,b] of Object.entries(files)){
    if(/\.(xml|rels)$/i.test(k)&&/<!DOCTYPE|<!ENTITY/i.test(decode(b)))fail(bad)
    if(k===TYPES&&/macroEnabled/i.test(decode(b)))fail('请将含宏文档另存为不含宏的 .docx 后再试。')
  }
  return files
}
function parse(b){
  const doc=new DOMParser().parseFromString(decode(b),'application/xml')
  if(doc.getElementsByTagName('parsererror').length||doc.documentElement.namespaceURI!==W)fail(bad)
  return doc
}
const serialize=doc=>encoded(new XMLSerializer().serializeToString(doc))
function parts(files){
  const docs=paths.map(p=>files[p]?parse(files[p]):null)
  if(!child(docs[0].documentElement,'body'))fail(bad)
  for(const doc of docs) if(doc){
    if(['del','ins','moveFrom','moveTo','pPrChange','rPrChange','sectPrChange','delText','tblPrChange'].some(k=>doc.getElementsByTagNameNS(W,k).length))
      fail('检测到未处理的修订。请先在 Word 副本中逐项确认修订，再导入排版。')
    if(doc.getElementsByTagNameNS(W,'altChunk').length)fail('文档中有尚未展开的嵌入内容，请先用 Word 另存为新副本。')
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
function getStyles(files){
  const map=new Map()
  if(files['word/styles.xml']){
    const xml=parse(files['word/styles.xml'])
    for(const e of nodes(xml,'style'))map.set(attr(e,'styleId'),{name:attr(child(e,'name')),base:attr(child(e,'basedOn')),p:child(e,'pPr'),r:child(e,'rPr')})
  }
  return map
}
export function inspect(bytes){
  try{
    const files=unpack(bytes)
    if(files['word/settings.xml']){
      const settings=parse(files['word/settings.xml'])
      if(nodes(settings,'documentProtection').some(e=>['1','true','on'].includes(attr(e,'enforcement'))))fail('此文档已限制编辑，请使用可编辑的 Word 副本。')
    }
    const docs=parts(files)
    if(docs.some(d=>d&&(d.getElementsByTagNameNS(W,'r').length>55000||d.getElementsByTagNameNS(W,'p').length>15000)))fail('文档段落或格式片段过多，请在 Word 中分篇处理。')
    if(!nodes(docs[0],'t').some(t=>t.textContent.trim()))fail('文档没有可排版的正文。暂不支持纯图片扫描件。')
    const styles=getStyles(files)
    return {files,styles,before:fingerprint(docs),preview:extract(docs,styles)}
  }catch(e){if(e instanceof UserError)throw e;fail(bad)}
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
    const id=attr(child(pp,'pStyle'))||'Normal'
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
    return {p,style,title,head:head||bibHead,bib,bibHead,text}
  })
}
function stylePart(doc,styles,opts,role){
  const ps=classify(doc,styles)
  for(const {p,title,bib,bibHead,style} of ps){
    if(role && !ordinaryParent(p))continue
    const pp=prop(p,'pPr')
    if(opts.spacing){
      prop(pp,'snapToGrid',{val:0})
      prop(pp,'spacing',{lineRule:'auto',line:Math.round(opts.spacing*240),before:0,after:0,beforeLines:null,afterLines:null,beforeAutospacing:0,afterAutospacing:0})
    }
    if(!role && title && opts.center)prop(pp,'jc',{val:'center'})
    if(!role && bibHead && opts.newPage)prop(pp,'pageBreakBefore',{val:1})
    if(!role && bib && opts.hanging && !numbered(pp,style,styles)){
      prop(pp,'ind',{left:720,hanging:720,start:null,leftChars:null,startChars:null,hangingChars:null,firstLine:null,firstLineChars:null})
    }
  }
  for(const r of nodes(doc,'r')){
    if(!r.getElementsByTagNameNS(W,'t').length || child(r,'drawing') || child(r,'pict') || child(r,'object') || (role&&!ordinaryParent(r)))continue
    const rp=prop(r,'rPr')
    const fontName=attr(child(rp,'rFonts'),'ascii')
    if(opts.font&&!/symbol|wingdings|webdings|dingbats|cambria math/i.test(fontName||'')){
      prop(rp,'rFonts',{ascii:opts.font,hAnsi:opts.font,asciiTheme:null,hAnsiTheme:null})
    }
    if(opts.pt){
      prop(rp,'sz',{val:opts.pt*2})
      prop(rp,'szCs',{val:opts.pt*2})
    }
  }
  if(!role && opts.page){
    const sects=nodes(doc,'sectPr')
    if(!sects.length){
      const sec=doc.createElementNS(W,'w:sectPr')
      child(doc.documentElement,'body').append(sec)
      sects.push(sec)
    }
    for(const sec of sects){
      const wide=attr(child(sec,'pgSz'),'orient')==='landscape'
      prop(sec,'pgSz',{w:wide?15840:12240,h:wide?12240:15840,code:null})
      const mar=prop(sec,'pgMar',{top:1440,bottom:1440,left:1440,right:1440})
      for(const k of ['header','footer','gutter'])if(attr(mar,k)==null)prop(sec,'pgMar',{[k]:k==='gutter'?0:720})
    }
  }
}
function ordinaryParent(e){
  let n=e.parentElement
  while(n && n.localName!=='footnote'&& n.localName!=='endnote')n=n.parentElement
  return n&&(!attr(n,'type')||attr(n,'type')==='normal')?n:null
}
function extract(docs,styles){
  const body=[],footnote=[],endnote=[]
  let references=0, hasHan=false, words=0, cut=false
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
    for(const t of nodes(doc,'t'))if(!idx||ordinaryParent(t))lengths[idx]+=Array.from(t.textContent).length
    let lastNote
    for(const {p,title,head,bib,bibHead,style,text} of classify(doc,styles)){
      const parent=idx?ordinaryParent(p):null
      if(idx&&!parent)continue
      if(!text)continue
      if(!idx && bib)references++
      if((idx||bib)&&/\p{Script=Han}/u.test(text))hasHan=true
      words+=(text.match(/\p{Script=Han}|[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)||[]).length
      if(output.length>=400){cut=true;continue}
      const pp=child(p,'pPr')
      const pkey=k=>child(pp,k)||child(style?.p,k)
      const align=attr(pkey('jc'))
      const line=pkey('spacing')
      let spacing=Number(attr(line,'line'))/240
      if(!spacing||spacing<1||spacing>3||['exact','atLeast'].includes(attr(line,'lineRule')))spacing=1.35
      const runs=[]
      if(parent&&parent!==lastNote){
        const group=sequence[idx===1?'footnote':'endnote']
        runs.push({sup:true,t:(group.get(attr(parent,'id'))||attr(parent,'id'))+' '})
        lastNote=parent
      }
      for(const r of nodes(p,'r')){
        if(r.parentElement?.localName==='p'&&r.parentElement!==p)continue
        const rp=child(r,'rPr')
        const rkey=k=>child(rp,k)||child(style?.r,k)
        const on=k=>!!rkey(k)&&!['0','false','off'].includes(attr(rkey(k)))
        const size=Number(attr(rkey('sz')))/2
        if(on('vanish'))continue
        const data={bold:on('b'),italic:on('i'),sup:attr(rkey('vertAlign'))==='superscript',font:attr(rkey('rFonts'),'ascii'),pt:size||12}
        for(const n of r.children){
          if(n.namespaceURI!==W)continue
          if(['footnoteReference','endnoteReference'].includes(n.localName)){
            const group=sequence[n.localName.replace('Reference','')]
            runs.push({t:String(group.get(attr(n,'id'))||''),sup:true})
          }else if(['t','br','cr','tab'].includes(n.localName)){
            runs.push({...data,t:n.localName==='t'?n.textContent:n.localName==='tab'?'\t':'\n'})
          }
        }
      }
      if(runs.length)output.push({runs,title,head,bib,bibHead,spacing,align,hanging:!!Number(attr(pkey('ind'),'hanging')),page:!!pkey('pageBreakBefore')})
    }
  }
  return {body,footnote,endnote,words,references,hasHan,cut,chars:lengths[0],noteChars:lengths[1]+lengths[2],feet:ordinaryNotes(docs[1]).length,ends:ordinaryNotes(docs[2]).length,
    objects:nodes(docs[0],'tbl').length+nodes(docs[0],'drawing').length+nodes(docs[0],'pict').length,
    fields:nodes(docs[0],'fldChar').length+nodes(docs[0],'fldSimple').length}
}

export function transform(source,opts){
  const files=Object.assign(Object.create(null),source.files)
  const result=opts.notes?convertNotes(files,opts.notes):{converted:0,warning:''}
  const docs=parts(files)
  docs.forEach((doc,i)=>{
    if(!doc||i&&!ordinaryNotes(doc).length)return
    stylePart(doc,source.styles,opts,i)
    files[paths[i]]=serialize(doc)
  })
  const bytes=zipSync(files,{level:5})
  const saved=unpack(bytes)
  const checked=parts(saved)
  const exempt=new Set([...paths,...(result.converted?['word/settings.xml','word/_rels/document.xml.rels','word/_rels/footnotes.xml.rels','word/_rels/endnotes.xml.rels',TYPES]:[])])
  if(fingerprint(checked)!==source.before||Object.keys(source.files).some(k=>!saved[k]||(!exempt.has(k)&&!same(source.files[k],saved[k]))))
    fail('导出副本与原文的内容校验未通过，已停止下载。请保留原稿。')
  const preview=extract(checked,source.styles)
  if(result.converted&&((opts.notes==='footnote'?preview.feet:preview.ends)!==result.converted))fail('注释数量不一致，已停止导出。')
  return {...result,bytes,preview}
}
