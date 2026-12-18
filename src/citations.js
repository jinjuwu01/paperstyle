// Citation correction for notes.
//
// Each note paragraph arrives as plain text with an italic flag per character.
// Citations are recognized conservatively: a citation is rewritten only when
// every part of it is accounted for (authors, title, publication facts and
// page reference) and no word of it would be lost except the ones a style rule
// removes. Anything else is left exactly as written.
//
// The output is target text with italic flags. The engine writes the
// difference into the Word file as tracked changes.

const YEAR='(?:1[0-9]{3}|20[0-9]{2})'
const CJK='\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}〇々ー'
const HAN=new RegExp(`[${CJK}]`,'u')
const HAN_RUN=new RegExp(`\\s*[${CJK}][${CJK}《》〈〉「」『』（）：，、·\\u3000]*`,'gu')
const PLACE=/^[\p{Lu}][\p{L}\p{M}.'’\- ]{1,30}(?:,\s*[\p{Lu}][\p{L}.]{1,12})?$/u
const placeOk=p=>!p||(PLACE.test(p)&&!/\b(?:by|trans|translated|ed|edited|eds|vol|in)\b/i.test(p))
const SYLLABLES=new Set(('a ai an ang ao ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu ca cai can cang cao ce cen ceng '+
 'cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo ci cong cou cu cuan cui cun cuo '+
 'da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo e ei en eng er fa fan fang fei fen '+
 'feng fo fou fu ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo ha hai han hang hao he hei hen heng '+
 'hong hou hu hua huai huan huang hui hun huo ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun ka kai kan kang kao ke '+
 'kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu '+
 'lo long lou lu lü lv luan lüe lve lun luo ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu na nai nan '+
 'nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nü nv nuan nüe nve nuo o ou pa pai pan pang pao pei pen '+
 'peng pi pian piao pie pin ping po pou pu qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun ran rang rao re ren reng ri '+
 'rong rou ru rua ruan rui run ruo sa sai san sang sao se sen seng sha shai shan shang shao she shei shen sheng shi shou shu shua '+
 'shuai shuan shuang shui shun shuo si song sou su suan sui sun suo ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu '+
 'tuan tui tun tuo wa wai wan wang wei wen weng wo wu xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun ya yan yang yao '+
 'ye yi yin ying yo yong you yu yuan yue yun za zai zan zang zao ze zei zen zeng zha zhai zhan zhang zhao zhe zhei zhen zheng zhi '+
 'zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo zi zong zou zu zuan zui zun zuo').split(' '))
const PARTICLES=new Set(['de','da','van','von','der','den','di','du','la','le','del','della','ter','ten','bin','al','el','dos','das'])
const ARTICLES=/^(?:the|a|an)\s+/i
const NOT_NAMES=new Set(['see','cf.','cf','compare','also','and','in','for','on','quoted','cited','as','but','by','from','with','this','that','the','a','an','note','notes'])

const clean=s=>s.replace(/\s+/g,' ').trim()
const bare=s=>s.normalize('NFD').replace(/u\u0308/g,'ü').replace(/[\u0300-\u036f]/g,'').toLowerCase()
function syllables(word){
  const w=bare(word).replace(/[^a-zü]/g,'')
  if(!w)return false
  const ok=[true]
  for(let i=1;i<=w.length;i++){
    ok[i]=false
    for(let k=Math.max(0,i-6);k<i;k++)if(ok[k]&&SYLLABLES.has(w.slice(k,i))){ok[i]=true;break}
  }
  return ok[w.length]
}
const pinyinWord=w=>w.split(/['’-]/).filter(Boolean).every(syllables)
function pinyinText(text){
  const words=text.split(/[\s,:;.()[\]]+/).filter(w=>/\p{L}/u.test(w))
  return words.length>0&&words.filter(pinyinWord).length/words.length>=.75
}

// Styled text: arrays of {t, i}.
class Out{
  constructor(){this.parts=[]}
  add(t,i=false){
    if(!t)return this
    const last=this.parts.at(-1)
    if(last&&last.i===i)last.t+=t;else this.parts.push({t,i})
    return this
  }
  get text(){return this.parts.map(p=>p.t).join('')}
  // American punctuation: commas and periods go inside a closing quotation mark.
  punct(mark){
    const last=this.parts.at(-1)
    if(mark==='.'&&last&&/[?!.][”’]?$/.test(last.t))return this
    if(last&&!last.i&&last.t.endsWith('”'))last.t=last.t.slice(0,-1)+mark+'”'
    else this.add(mark)
    return this
  }
}
const spansOf=(s,it)=>{
  const out=new Out()
  for(let k=0;k<s.length;k++)out.add(s[k],!!it[k])
  return out.parts
}

// Names
function nameOk(str){
  const toks=str.split(/\s+/)
  if(!toks.length||toks.length>6||NOT_NAMES.has(toks[0].toLowerCase()))return false
  return toks.every(t=>/^[\p{Lu}][\p{L}\p{M}'’.\-]*$/u.test(t)||PARTICLES.has(t))&&toks.some(t=>/\p{Ll}/u.test(t))
}
function splitChars(str){
  let m=str.match(new RegExp(`^(.*?)\\s*([${CJK}][${CJK}·]*)$`,'u'))
  if(m&&m[1])return [m[1].replace(/,$/,'').trim(),m[2]]
  m=str.match(new RegExp(`^([${CJK}][${CJK}·]*)\\s+(.+)$`,'u'))
  if(m)return [m[2].trim(),m[1]]
  return [str,'']
}
// Family name first: Chinese names with characters, pinyin names in Asian-language
// works, and Wade-Giles names with hyphenated given names ("Lin Man-houng").
function eastOrder(toks,asian,chars){
  if(toks.length<2||toks.length>3)return false
  if(chars)return true
  if(toks.length===2&&/^[\p{Lu}][\p{Ll}]+-[\p{Ll}]+$/u.test(toks[1])&&!/-/.test(toks[0]))return true
  if(!toks.every(pinyinWord))return false
  if(asian)return true
  return toks.length===2&&syllables(toks[0])&&bare(toks[0]).length<=6&&!/^(?:anna|ann|dan|ken|lee|tan)$/i.test(toks[0])&&toks[1].length>=4
}
function person(str,{inverted=false,asian=false}={}){
  let [s,chars]=splitChars(clean(str))
  if(inverted){
    const m=s.match(/^([^,]+),\s*([^,]+)$/)
    if(!m||!nameOk(m[1])||!nameOk(m[2]))return null
    const east=!!chars||(asian&&pinyinWord(m[1])&&m[2].split(' ').every(pinyinWord))||/^[\p{Lu}][\p{Ll}]+-[\p{Ll}]+$/u.test(m[2])
    return {family:m[1],given:m[2],east,chars}
  }
  if(!nameOk(s))return null
  const toks=s.split(' ')
  if(toks.length<2)return null
  if(eastOrder(toks,asian,chars))return {family:toks[0],given:toks.slice(1).join(' '),east:true,chars}
  let i=toks.length-1
  if(/^(?:Jr\.|Sr\.|II|III|IV)$/.test(toks[i])&&i>1)i--
  while(i>1&&PARTICLES.has(toks[i-1].toLowerCase()))i--
  return {given:toks.slice(0,i).join(' '),family:toks.slice(i).join(' '),east:false,chars}
}
const ROLE=/,?\s*\(?(eds?\.|editors?|trans\.|translators?|comp\.|comps\.|ed\. and trans\.)\)?$/i
function authors(raw,asian){
  let a=clean(raw).replace(/[,:]\s*$/,'')
  if(!a)return {people:[],role:''}
  if(/\.$/.test(a)&&!/(?:\b\p{Lu}|Jr|Sr|eds?|trans|comp)\.$/u.test(a))a=a.slice(0,-1)
  let role=''
  const r=a.match(ROLE)
  if(r){role=r[1].toLowerCase();a=a.slice(0,r.index).trim()}
  const groups=a.split(/\s*,\s*and\s+|\s+and\s+|\s+&\s+/)
  const people=[]
  for(const [g,part] of groups.entries()){
    if(!part)return null
    if(g===0&&part.includes(',')){
      const fam=part.split(',')[0].trim().split(/\s+/)
      const single=fam.length===1||(fam.length===2&&PARTICLES.has(fam[0].toLowerCase()))
      const inv=single&&part.match(/,/g).length===1&&person(part,{inverted:true,asian})
      if(inv){people.push(inv);continue}
      for(const x of part.split(/\s*,\s*/)){const p=person(x,{asian});if(!p)return null;people.push(p)}
      continue
    }
    const p=person(part,{asian})
    if(!p)return null
    people.push(p)
  }
  if(!people.length)return null
  if(role){
    if(/^ed|^editor/.test(role))role=people.length>1?'eds.':'ed.'
    else if(/^trans/.test(role))role='trans.'
    else if(/^comp/.test(role))role=people.length>1?'comps.':'comp.'
  }
  return {people,role}
}
const fullName=(p,chars)=>(p.east?`${p.family} ${p.given}`:`${p.given} ${p.family}`)+(chars&&p.chars?' '+p.chars:'')
const joinNames=n=>n.length<3?n.join(' and '):n.slice(0,-1).join(', ')+', and '+n.at(-1)

// Publication facts and page references
function facts(raw){
  const f=clean(raw)
  if(!f)return null
  if(/;|\brepr\b|reprint/i.test(f))return /\d/.test(f)?{raw:f}:null
  let m=f.match(new RegExp(`^(?:(?<place>[^:()]{2,60}?)\\s*:\\s*)?(?<pub>[^:()]{2,120}?),?\\s+(?<year>${YEAR}(?:[–-](?:\\d{2}|${YEAR}))?[a-z]?|n\\.\\s?d\\.)$`,'u'))
  if(m&&/\p{L}/u.test(m.groups.pub)&&!/\d{3,}|\b(?:pp?|vol|no)\./i.test(m.groups.pub)&&placeOk(clean(m.groups.place||'').replace(HAN_RUN,'')))
    return {place:clean(m.groups.place||''),pub:clean(m.groups.pub).replace(/,$/,''),year:m.groups.year}
  m=f.match(new RegExp(`^(?<year>${YEAR}[a-z]?)$`))
  if(m)return {place:'',pub:'',year:m.groups.year}
  return null
}
function renderFacts(f,style,keep){
  if(f.raw)return f.raw
  const pub=keep?f.pub:clean(f.pub.replace(HAN_RUN,''))
  const place=style.place==='omit'&&pub&&parseInt(f.year)>=1900?'':(keep?f.place:clean(f.place.replace(HAN_RUN,'')))
  return (place?place+(pub?': ':', '):'')+(pub?pub+', ':'')+f.year
}
function loc(raw){
  let l=clean(raw||'').replace(/\.$/,'')
  l=l.replace(/^(?:pp?\.|pages?|page)\s*/i,'').replace(/\b(?:pp?)\.\s*(?=\d)/g,'')
  l=l.replace(/(\d+[a-z]?)\s*[-‐‑–—~－]\s*(\d+[a-z]?)/g,'$1–$2')
  return l
}
const locOk=l=>!l||(l.length<=48&&/\d|^[ivxlcdm]+(?:–[ivxlcdm]+)?$/i.test(l)&&!/[“”"]|\b(?:see|who|which|that|argues?|notes?|shows?)\b/i.test(l))

// Titles
function quoted(s,from=0){
  for(let k=from;k<s.length;k++){
    if(!/[“"]/.test(s[k]))continue
    const rest=s.slice(k+1)
    const close=rest.search(/[”"]/)
    if(close<2)return null
    let text=rest.slice(0,close)
    const end=k+1+close+1
    text=text.replace(/[,.]\s*$/,'').trim()
    if(/[\p{L}\p{Script=Han}]/u.test(text))return {kind:'quoted',start:k,end,text}
    return null
  }
  return null
}
function italic(s,it,from=0){
  let k=from
  while(k<s.length){
    if(!it[k]||/\s/.test(s[k])){k++;continue}
    let e=k
    while(e<s.length){
      if(it[e]){e++;continue}
      if(/\s/.test(s[e])){let n=e;while(n<s.length&&/\s/.test(s[n]))n++;if(n<s.length&&it[n]){e=n;continue}}
      break
    }
    let text=s.slice(k,e)
    const tail=text.match(/[\s,;:]+$|(?<![A-Z])\.\s*$/)
    if(tail){text=text.slice(0,text.length-tail[0].length);e-=tail[0].length}
    if((text.match(/\p{L}/gu)||[]).length>=2)return {kind:'italic',start:k,end:e,text:clean(text)}
    k=e+1
  }
  return null
}
function firstTitle(s,it,from=0){
  const q=quoted(s,from),i=italic(s,it,from)
  if(q&&i)return q.start<i.start?q:i
  return q||i
}
// Characters and a bracketed translation may follow a romanized title.
function trailing(s){
  const m=s.match(new RegExp(`^\\s*([${CJK}][${CJK}《》〈〉「」『』（）：，、·\\s]*?)?(?=\\s|\\[|[,.:(]|$)\\s*(?:\\[([^\\]]+)\\])?`,'u'))
  const chars=clean(m?.[1]||'')
  return {chars:HAN.test(chars)?chars:'',trans:clean(m?.[2]||''),rest:s.slice(m?m[0].length:0)}
}
function shortTitle(title){
  let main=title.split(/:\s/)[0]
  const q=main.indexOf('? ')
  if(q>0)main=main.slice(0,q+1)
  main=main.replace(ARTICLES,'')
  const words=main.split(/\s+/)
  if(pinyinText(main)&&words.length>5)return words.slice(0,4).join(' ')
  return main
}
const titleKey=t=>bare(t.split(/:\s/)[0].replace(ARTICLES,'')).replace(/[^\p{L}\p{N} ]/gu,'').split(/\s+/).slice(0,6).join(' ')

// Article numbers: volume, issue, date and pages in the forms authors commonly use.
const MONTH='(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|Spring|Summer|Fall|Autumn|Winter)\\.?'
const dateOk=d=>new RegExp(`^(?:${MONTH}(?:\\s+\\d{1,2},?)?\\s+|\\d{1,2}\\s+${MONTH}\\s+)?${YEAR}(?:[–/-](?:\\d{2}|${YEAR}))?$`,'iu').test(d)
const ART=[
  new RegExp(`^,?\\s*(?:vol\\.?\\s*)?(?<vol>\\d+)(?:\\s*,?\\s*(?:no\\.?|nos\\.|issue)\\s*(?<no>[\\w–\\/-]+))?\\s*\\((?<date>[^()]*?${YEAR}[^()]*?)\\)\\s*(?:[:,]\\s*(?<pages>.+))?$`,'iu'),
  new RegExp(`^,?\\s*(?<vol>\\d+)\\.(?<no>\\d+)\\s*\\((?<date>${YEAR})\\)\\s*(?:[:,]\\s*(?<pages>.+))?$`,'u'),
  new RegExp(`^,?\\s*vol\\.\\s*(?<vol>\\d+)\\s*,\\s*no\\.\\s*(?<no>[\\w–-]+)\\s*,\\s*(?<date>[^,()]*?${YEAR})\\s*(?:,\\s*(?<pages>.+))?$`,'iu'),
  new RegExp(`^,?\\s*no\\.\\s*(?<no>[\\w–-]+)\\s*\\((?<date>[^()]*?${YEAR}[^()]*?)\\)\\s*(?:[:,]\\s*(?<pages>.+))?$`,'iu'),
  new RegExp(`^,?\\s*\\(?(?<date>${YEAR})\\)?\\s*(?:,\\s*(?:no\\.|issue)\\s*|\\.\\s*|\\s*\\(\\s*|\\s*年\\s*第\\s*|\\s+no\\.\\s*)(?<no>\\d+)\\s*(?:\\)|期)?\\s*(?:[:,]\\s*(?<pages>.+))?$`,'iu'),
  new RegExp(`^,?\\s*\\((?<date>[^()]*?${YEAR}[^()]*?)\\)\\s*(?:[:,]\\s*(?<pages>.+))?$`,'u')
]
function numbers(r){
  for(const re of ART){
    const m=r.match(re)
    if(!m)continue
    const pages=loc(m.groups.pages||'')
    if(!locOk(pages)||!dateOk(clean(m.groups.date)))continue
    return {vol:m.groups.vol||'',no:m.groups.no||'',date:clean(m.groups.date),pages}
  }
  return null
}
function journalPart(r,rit){
  const lead=r.match(/^[\s,.:]*/)[0].length
  const it=italic(r,rit,lead)
  if(it&&it.start===lead){
    const after=trailing(r.slice(it.end))
    const nums=numbers(after.rest)
    if(nums)return {journal:it.text,journalChars:after.chars,...nums}
    return null
  }
  // A journal title without italics ends where the volume, issue or year begins.
  for(let k=lead+2;k<r.length;k++){
    if(!/[\s,]/.test(r[k]))continue
    const head=clean(r.slice(lead,k).replace(/[,.]$/,''))
    const [name,chars]=splitChars(head)
    if(!/^[\p{L}][\p{L}\p{M}\s.&'’()\-:]*$/u.test(name)||name.length>120)continue
    const nums=numbers(r.slice(k))
    if(nums)return {journal:name,journalChars:chars,...nums}
  }
  return null
}
function normExtra(x){
  let e=clean(x).replace(/^[.,]\s*/,'')
  if(!e)return ''
  if(/[“”"()]/.test(e)||HAN.test(e)||e.length>120)return null
  e=e.replace(/^Vol\./,'vol.').replace(/\bTranslated by\b/i,'trans.').replace(/\bEdited by\b/i,'ed.').replace(/^Trans\./,'trans.').replace(/^Ed\./,'ed.').replace(/\.$/,'')
  return ', '+e
}

// Parse one citation that starts at the beginning of s.
function parse(s,it,asian){
  const title=firstTitle(s,it)
  if(!title)return plainBook(s,asian)
  const who=authors(s.slice(0,title.start),asian)
  if(!who)return null
  const after=trailing(s.slice(title.end))
  const restAt=s.length-after.rest.length
  const r=after.rest,rit=it.slice(restAt)
  const base={authors:who,title:title.text,titleChars:after.chars,trans:after.trans}
  // Chapter in an edited volume
  const inM=r.match(/^[,.]?\s*[Ii]n\s+/)
  if(inM&&title.kind==='quoted'){
    const b=r.slice(inM[0].length),bit=rit.slice(inM[0].length)
    const bt=italic(b,bit)
    let book,bookEnd
    if(bt&&bt.start===0){book=bt.text;bookEnd=bt.end}
    else{
      const m=b.match(/^(.+?)(?=,\s*(?:eds?\.|edited by)\s|\s*\()/)
      if(!m)return null
      book=clean(m[1]);bookEnd=m[1].length
    }
    const bt2=trailing(b.slice(bookEnd))
    const t=bt2.rest
    let m=t.match(/^,?\s*(?:eds?\.|edited by)\s+(?<eds>[^()]+?)\s*\((?<facts>[^()]+)\)\s*(?:[,.:]\s*(?<loc>.+))?$/i)
      ||t.match(/^\s*\((?<facts>[^()]+)\)\s*(?:[,.:]\s*(?<loc>.+))?$/)
      ||t.match(/^,?\s*(?:edited by|ed\.)\s+(?<eds>.+?),\s*(?:pp?\.\s*)?(?<loc>[\divxlc][\divxlc–\-]*)\.\s*(?<facts>[^()]+)$/i)
    if(!m)return null
    const f=facts(m.groups.facts),l=loc(m.groups.loc)
    const eds=m.groups.eds?authors(m.groups.eds,asian):{people:[]}
    if(!f||!locOk(l)||!eds)return null
    return {...base,type:'chapter',book,bookChars:bt2.chars,bookTrans:bt2.trans,editors:eds.people,facts:f,loc:l}
  }
  // Journal article
  if(title.kind==='quoted'||/^[\s,.]/.test(r)){
    const j=journalPart(r,rit)
    if(j)return {...base,type:'article',...j}
  }
  if(title.kind==='quoted'&&/^[\s,.]*$/.test(r))return null
  // Book, possibly cited with quotation marks by mistake
  let m=r.match(/^(?<extra>[^()]*?)\s*\((?<facts>[^()]*?)\)\s*(?:[,.:]\s*(?<loc>.+))?$/)
  if(m){
    const f=facts(m.groups.facts),l=loc(m.groups.loc),x=normExtra(m.groups.extra)
    if(f&&locOk(l)&&x!=null)return {...base,type:'book',extra:x,facts:f,loc:l}
  }
  m=r.match(new RegExp(`^[.,:]?\\s*(?<facts>[^()]+?(?:${YEAR}[a-z]?|n\\.\\s?d\\.))\\s*(?:[,.]\\s*(?<loc>.+))?$`,'u'))
  if(m){
    const f=facts(m.groups.facts),l=loc(m.groups.loc)
    if(f&&!f.raw&&f.pub&&locOk(l)&&(title.kind==='italic'||f.place)&&!/^(?:no|vol)\./i.test(l))return {...base,type:'book',extra:'',facts:f,loc:l}
  }
  // A title with a page reference only, such as a premodern work or a note that omits the facts.
  if(title.kind==='italic'){
    m=r.match(/^\s*(?:[,.:]\s*(?<loc>.+))?$/)
    if(m){const l=loc(m.groups.loc);if(locOk(l)&&(who.people.length||l))return {...base,type:'work',loc:l}}
  }
  return null
}
// Natural-order author, a title without italics, then parenthesized publication facts.
function plainBook(s,asian){
  const m=s.match(/^(?<a>[^,]+?(?:\s+and\s+[^,]+?)?),\s+(?<title>[^()“”"]{3,200}?)\s*\((?<facts>[^()]+)\)\s*(?:[,.:]\s*(?<loc>.+))?$/)
  if(!m||!/\s/.test(m.groups.title.trim()))return null
  const who=authors(m.groups.a,asian),f=facts(m.groups.facts),l=loc(m.groups.loc)
  if(!who?.people.length||!f||!locOk(l))return null
  const tr=trailing(' '+m.groups.title)
  const [title,chars]=splitChars(clean(m.groups.title))
  return {authors:who,title:clean(title.replace(/\[[^\]]*\]$/,'')),titleChars:chars,trans:tr.trans,type:'book',extra:'',facts:f,loc:l}
}

function renderFull(c,style){
  const o=new Out(),keep=style.han==='keep'||style.han==='journal'
  const names=joinNames(c.authors.people.map(p=>fullName(p,keep)))
  if(names){o.add(names);if(c.authors.role)o.add(', '+c.authors.role);o.add(', ')}
  const extras=(chars,trans)=>{if(chars&&keep)o.add(' '+chars);if(trans)o.add(' ['+trans+']')}
  if(c.type==='article'||c.type==='chapter'){
    o.add('“'+c.title+'”');extras(c.titleChars,c.trans);o.punct(',')
    if(c.type==='article'){
      o.add(' ').add(c.journal,true)
      if(c.journalChars&&style.han==='keep')o.add(' '+c.journalChars)
      if(c.vol)o.add(' '+c.vol+(c.no?', no. '+c.no:''))
      else if(c.no)o.add(', no. '+c.no)
      o.add(' ('+c.date+')')
      if(c.pages)o.add(': '+c.pages)
    }else{
      o.add(' in ').add(c.book,true);extras(c.bookChars,c.bookTrans)
      if(c.editors.length)o.add(', ed. '+joinNames(c.editors.map(p=>fullName(p,keep))))
      o.add(' ('+renderFacts(c.facts,style,keep)+')')
      if(c.loc)o.add(', '+c.loc)
    }
  }else{
    o.add(c.title,true);extras(c.titleChars,c.trans)
    if(c.type==='book'){o.add(c.extra);o.add(' ('+renderFacts(c.facts,style,keep)+')')}
    if(c.loc)o.add(', '+c.loc)
  }
  return o
}
function surnames(c,registry){
  const names=c.authors.people.map(p=>{
    const clash=[...registry.values()].some(w=>w.authors.people.some(q=>q.family===p.family&&q.given!==p.given))
    return clash?fullName(p,false):p.family
  })
  return joinNames(names)
}
function renderShort(c,l,registry,title=c.short){
  const o=new Out()
  const names=surnames(c,registry)
  if(names)o.add(names+', ')
  if(c.type==='article'||c.type==='chapter')o.add('“'+title+'”');else o.add(title,true)
  if(l){o.punct(',');o.add(' '+l)}
  return o
}
// Words that a citation keeps, so the safety check can confirm nothing else was lost.
const words=s=>(s.normalize('NFC').match(/[\p{L}\p{N}]+/gu)||[]).map(w=>w.toLowerCase())
function preserved(input,output,c,style){
  const have=new Map()
  for(const w of words(output))have.set(w,(have.get(w)||0)+1)
  const drop=new Set(['p','pp','vol','no','ed','eds','edited','by','trans','translated','in','page','pages','issue','comp','editor','editors'])
  if(c.facts&&style.place==='omit')for(const w of words(c.facts.place||''))drop.add(w)
  for(const w of words(input)){
    if(HAN.test(w)&&style.han!=='keep')continue
    if(drop.has(w))continue
    const n=have.get(w)||0
    if(!n)return false
    have.set(w,n-1)
  }
  return true
}
const MAX_CITATION=800
const SIGNAL=/(?:^|[\s,.;:(])(?:see\s+also|see|cf\.|compare|quoted\s+in|cited\s+in|as\s+cited\s+in|also|and)\s+/gi
const IBID=/^ibid\.?(?:,?\s*(?<loc>.+?))?$/i
// A citation that was recognized and is already in the target form.
const SAME={same:true}
// Archival documents: call numbers, dates and repositories stay exactly as
// written. Characters are removed only for journals that keep them out of notes.
const ARCHIVE=/\b(?:archives?|archivo|archiv|library|collection|papers|dang|dang'?an|zouzhe|zhupi|lufu|yamen|gongzhongdang|junjichu|neige|zongli|waiwubu|shuntian|baxian|fond|f\.|quanzong)\b|[档檔]案?|[館馆]/iu
const OPCIT=/^(?<a>[^,]+?),\s*op\.?\s*cit\.?(?:,?\s*(?<loc>.+?))?$/i

function splitChunks(s){
  const chunks=[];let depth=0,start=0
  for(let k=0;k<s.length;k++){
    const ch=s[k]
    if('([“'.includes(ch))depth++
    else if(')]”'.includes(ch))depth=Math.max(0,depth-1)
    else if(ch===';'&&depth===0){chunks.push([start,k]);start=k+1}
  }
  chunks.push([start,s.length])
  return chunks
}

// Correct every note in reference order. Each note is {paragraphs:[{text, italic}|null]}.
// Returns, per note, target spans for each paragraph (or null to leave it alone) and a report.
export function correctNotes(notes,style){
  const registry=new Map()
  const report={reformatted:0,shortened:0,ibid:0,opcit:0,unrecognized:[],shortFirst:[],translation:[],ibidUnresolved:[]}
  let prev=[]
  const results=notes.map((note,index)=>{
    const number=index+1
    const cites=[]
    let unknown=false
    const paragraphs=note.paragraphs.map(par=>{
      if(!par)return null
      const {text,italic:it}=par
      const lead=text.match(/^\s*/)[0].length
      let end=text.length
      while(end>lead&&/\s/.test(text[end-1]))end--
      const trail=text.slice(end)
      let core=text.slice(lead,end),cit=it.slice(lead,end)
      const period=/\.$/.test(core)&&!/(?:\b[Ii]bid|\bet al|\bop\. cit|\b\p{Lu})\.$/u.test(core)
      if(period){core=core.slice(0,-1);cit=cit.slice(0,-1)}
      const asian=HAN.test(text)
      const out=new Out()
      out.parts.push(...spansOf(text.slice(0,lead),it.slice(0,lead)))
      let changed=false
      for(const [a,b] of splitChunks(core)){
        if(a>0)out.add(';')
        const raw=core.slice(a,b),rit=cit.slice(a,b)
        const done=chunk(raw,rit,asian)
        if(done&&done!==SAME){out.parts.push(...done.parts);changed=true}
        else out.parts.push(...spansOf(raw,rit))
      }
      if(!changed)return null
      out.punct('.')
      out.add(trail)
      return merge(out.parts)
      function chunk(raw,rit,asian){
        const pad=raw.match(/^\s*/)[0].length
        // A citation runs to the end of its chunk and is rarely longer than
        // 800 characters, so only starts near the end are tried.
        const from=raw.length-MAX_CITATION
        const starts=[pad]
        for(const m of raw.matchAll(SIGNAL))starts.push(m.index+m[0].length)
        for(const at of [...new Set(starts)].filter(x=>x>=from).sort((x,y)=>x-y)){
          const s=raw.slice(at),sit=rit.slice(at)
          const r=one(s,sit,asian)
          if(!r)continue
          if(r===SAME)return SAME
          const o=new Out()
          o.parts.push(...spansOf(raw.slice(0,at),rit.slice(0,at)))
          o.parts.push(...r.parts)
          return o
        }
        if(rit.some(Boolean)||new RegExp(`\\([^()]*\\b${YEAR}[a-z]?\\)`).test(raw)||/\bpp?\.\s*\d/.test(raw))unknown=true
        return null
      }
      function one(s,sit,asian){
        const plain=clean(s)
        let m=plain.match(IBID)
        if(m){
          const l=loc(m.groups.loc)
          if(!locOk(l))return null
          if(style.ibid!=='replace'){
            const o=new Out().add('Ibid.');if(l)o.add(', '+l)
            return o.text===plain?SAME:o
          }
          if(prev.length!==1){report.ibidUnresolved.push(number);return null}
          const c=prev[0]
          cites.push(c);report.ibid++
          return renderShort(c,l||c.lastLoc,registry)
        }
        m=plain.match(OPCIT)
        if(m){
          const l=loc(m.groups.loc)
          const hits=[...registry.values()].filter(w=>w.authors.people.some(p=>p.family===clean(m.groups.a)))
          if(hits.length!==1||!locOk(l))return null
          cites.push(hits[0]);report.opcit++
          return renderShort(hits[0],l,registry)
        }
        const c=parse(s,sit,asian)
        if(!c)return shortForm(s,sit)||archive(s,sit)
        const key=c.authors.people.map(p=>bare(p.family)).join('&')+'|'+titleKey(c.title)
        const seen=registry.get(key)
        c.short=shortTitle(c.title)
        let o
        if(seen&&style.shorten){
          o=renderShort(seen,c.loc||c.pages,registry)
          report.shortened++
          seen.lastLoc=c.loc||c.pages
          cites.push(seen)
        }else{
          o=renderFull(c,style)
          if(!preserved(s,o.text,c,style))return null
          if(!seen)registry.set(key,c)
          c.lastLoc=c.loc||c.pages
          cites.push(c)
          if(style.translate&&(c.titleChars||pinyinText(c.title))&&!c.trans&&!report.translation.includes(number))report.translation.push(number)
          if(o.text===clean(s)&&sameItalic(o.parts,s,sit))return SAME
          report.reformatted++
        }
        return o
      }
      function archive(s,sit){
        const plain=clean(s)
        if(!ARCHIVE.test(plain)||!/\d/.test(plain)||plain.length>400)return null
        if(style.han!=='remove'||!HAN.test(s))return SAME
        const keep=s.split('').map(()=>true)
        for(const m of s.matchAll(HAN_RUN))for(let k=m.index;k<m.index+m[0].length;k++)keep[k]=false
        const o=new Out()
        for(let k=0;k<s.length;k++)if(keep[k])o.add(s[k],!!sit[k])
        const text=o.text
        if(/\(\s*\)|\[\s*\]|^\s*[,.;:]|,\s*,/.test(text)||!preserved(s,text,{},style))return null
        o.parts=spansOf(clean(text),cleanFlags(o.parts))
        report.reformatted++
        return o
      }
      // An author's own short form: surname, short title, page.
      function shortForm(s,sit){
        const t=firstTitle(s,sit)
        let who,title,rest
        if(t){who=clean(s.slice(0,t.start)).replace(/,$/,'');title=t.text;rest=s.slice(t.end)}
        else{
          const m=s.match(/^([^,]+),\s+([^,]+?)(,\s*[^,]+)?$/)
          if(!m)return null
          who=clean(m[1]);title=clean(m[2]);rest=m[3]||''
        }
        const m=rest.match(/^\s*(?:,?\s*(?<loc>.+))?$/)
        if(!m)return null
        const l=loc(m.groups.loc)
        if(!locOk(l))return null
        const fam=who.split(/\s*(?:,\s*and\s+|\s+and\s+)\s*/)
        const tk=titleKey(title)
        const hit=[...registry.values()].find(w=>w.authors.people.length===fam.length&&w.authors.people.every((p,i)=>p.family===fam[i]||fullName(p,false)===fam[i])&&(titleKey(w.title).startsWith(tk)||titleKey(w.short).startsWith(tk)))
        if(!hit){if(t&&/^[\p{Lu}][\p{L}'’\-]+$/u.test(who))report.shortFirst.push(number);return null}
        cites.push(hit);hit.lastLoc=l
        const o=renderShort(hit,l,registry,title)
        if(o.text===clean(s)&&sameItalic(o.parts,s,sit))return SAME
        report.shortened++
        return o
      }
    })
    if(unknown)report.unrecognized.push(number)
    prev=cites
    return {paragraphs}
  })
  return {notes:results,report}
}
// Italic flags for the characters of clean(text), where text is the joined parts.
function cleanFlags(parts){
  const chars=parts.flatMap(p=>[...p.t].map(ch=>[ch,p.i]))
  const out=[]
  let space=false
  for(const [ch,i] of chars){
    if(/\s/.test(ch)){space=true;continue}
    if(space&&out.length)out.push(i&&out.at(-1))
    space=false
    out.push(i)
  }
  return out
}
function sameItalic(parts,s,it){
  const a=parts.flatMap(p=>[...p.t].map(()=>p.i))
  const t=s.trim(),off=s.indexOf(t)
  return a.length===t.length&&a.every((v,k)=>v===!!it[off+k])
}
function merge(parts){
  const o=new Out()
  for(const p of parts)o.add(p.t,p.i)
  return o.parts
}
