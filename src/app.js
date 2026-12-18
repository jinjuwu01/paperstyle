import {createElement,ArrowUpRight,Check,CircleAlert,CircleCheck,Download,FileCheck2,FileText,FileUp,Maximize2,Minimize2,Minus,Plus,Ruler,ShieldCheck,SlidersHorizontal,Upload,X} from 'lucide'
import {inspect,transform,UserError,PAPER} from './engine.js'
import {journals,byId,CHECKED,latinFonts,cjkFonts} from './journals.js'
import sample from './sample.docx'
import licenses from './licenses.txt'

const icons={ArrowUpRight,Check,CircleAlert,CircleCheck,Download,FileCheck2,FileText,FileUp,Maximize2,Minimize2,Minus,Plus,Ruler,ShieldCheck,SlidersHorizontal,Upload,X}
const $=id=>document.getElementById(id)
const on=(id,fn)=>$(id).addEventListener('click',fn)
const icon=name=>createElement(icons[name],{class:'lucide','aria-hidden':'true'})
const draw=(el=document)=>el.querySelectorAll('[data-i]').forEach(e=>e.replaceWith(icon(e.dataset.i)))
// Build DOM with text nodes only. Manuscript text and filenames never pass through innerHTML.
function h(tag,props={},...kids){
  const e=document.createElement(tag)
  for(const [k,v] of Object.entries(props)){
    if(v==null||v===false)continue
    if(k==='class')e.className=v
    else if(k==='text')e.textContent=v
    else if(k.startsWith('on'))e.addEventListener(k.slice(2),v)
    else e.setAttribute(k,v===true?'':v)
  }
  e.append(...kids.flat().filter(k=>k!=null&&k!==false))
  return e
}
const fmt=n=>Number(n).toLocaleString('en-US')
const plural=(n,one,many=one+'s')=>fmt(n)+' '+(n===1?one:many)
const list=items=>items.length<3?items.join(' and '):items.slice(0,-1).join(', ')+' and '+items.at(-1)
const upper=s=>s.charAt(0).toUpperCase()+s.slice(1)
const SAMPLE='Sample manuscript.docx'
const FALLBACK='This document could not be processed safely. Save a new .docx copy in Word and try again.'

draw()
if(location.protocol==='file:'||location.pathname.endsWith('/PaperStyle.html'))for(const a of document.querySelectorAll('[download]'))a.hidden=true

const preset=id=>({...byId[id].preset})
let journal='lic',opts=preset(journal),source,output,input=null,mode='after',zoom=100,working=false
const demo=inspect(sample)
source=demo

// Plain-language descriptions of settings, shared by the summary, guides and report.
const spacingText={0:'original line spacing',1:'single-spaced',1.5:'1.5-spaced',2:'double-spaced'}
const notesText={footnote:'footnotes',endnote:'endnotes','':'notes where they are'}
function typeText(o){
  if(o.pt&&o.font)return o.pt+' pt '+o.font
  if(o.pt)return o.pt+' pt in the original typeface'
  if(o.font)return o.font+' at the original size'
  return 'original typeface and size'
}
function pageText(o){
  const paper={letter:'US Letter',a4:'A4'}[o.paper]
  if(paper&&o.margins)return o.margins+'\u2011inch margins on '+paper
  if(o.margins)return o.margins+'\u2011inch margins'
  if(paper)return paper+' with the original margins'
  return 'original page size and margins'
}
function describe(o,warning){
  const parts=[typeText(o)]
  if(o.cjk)parts.push('Chinese in '+o.cjk)
  parts.push(spacingText[o.spacing],warning?'notes left where they are':notesText[o.notes],pageText(o))
  if(o.ragged)parts.push('not justified')
  return upper(parts.join(', '))+'.'
}
const hanText={keep:'characters kept',remove:'characters removed',journal:'characters kept except in journal titles'}
const citing=(o,j=byId[journal])=>!j.citeOff&&o.cite
function citeText(o,j=byId[journal]){
  if(!citing(o,j))return 'Citations left as written.'
  const parts=[]
  if(o.shorten)parts.push('short forms after the first full note')
  if(o.ibid)parts.push('no ibid.')
  if(o.place)parts.push('no places of publication')
  parts.push(hanText[o.han])
  return 'Citations corrected as tracked changes: '+list(parts)+'.'
}
const settingCite={cite:1,shorten:1,ibid:1,place:1,han:1,translate:1}
const settingLabels={font:'typeface',cjk:'Chinese typeface',pt:'type size',spacing:'line spacing',notes:'notes',paper:'paper size',margins:'margins',ragged:'justification',newPage:'bibliography page break',
  cite:'citation correction',shorten:'short citations',ibid:'ibid.',place:'places of publication',han:'characters in citations',translate:'title translations'}
// Note numbers as Word shows them: "note 3", "notes 2 and 5", or "footnote 2 and endnote 1".
function noteList(items){
  const kinds=new Set(items.map(x=>x.kind))
  if(kinds.size===1)return (items.length===1?'note ':'notes ')+list(items.map(x=>fmt(x.n)))
  return list(items.map(x=>x.kind+' '+fmt(x.n)))
}
function specRows(o,j){
  const from=k=>j&&j.from.includes(k)
  const same=k=>!j||o[k]===j.preset[k]
  const tag=(...keys)=>!j?null:keys.some(k=>!same(k))?['custom','Custom']:keys.some(from)?['journal','Journal']:['default','Default']
  const rows=[['Typeface',o.font||'Original',tag('font')]]
  if(o.cjk||j?.preset.cjk)rows.push(['Chinese typeface',o.cjk||'Original',tag('cjk')])
  rows.push(['Size',o.pt?o.pt+' pt':'Original',tag('pt')],
    ['Line spacing',upper(spacingText[o.spacing]),tag('spacing')],
    ['Notes',upper(notesText[o.notes]),tag('notes')],
    ['Page',upper(pageText(o)),tag('paper','margins')])
  if(o.ragged||j?.preset.ragged)rows.push(['Alignment',o.ragged?'Left-aligned, not justified':'Original',tag('ragged')])
  if(o.newPage||j?.preset.newPage)rows.push(['Bibliography',o.newPage?'Starts on a new page':'Runs on',tag('newPage')])
  if(!j||j.citeOff||!o.cite)rows.push(['Citations','Left as written',tag('cite')])
  else rows.push(['Citations','Corrected in the notes as tracked changes',tag('cite')],
    ['Later citations',o.shorten?'Author and short title':'As written',tag('shorten')],
    ['Ibid.',o.ibid?'Replaced with a short citation':'Kept for a single work in the previous note',tag('ibid')],
    ['Place of publication',o.place?'Left out for books from 1900 on':'Kept',tag('place')],
    ['Characters',{keep:'Kept',remove:'Removed from the notes',journal:'Kept, except for journal titles'}[o.han],tag('han')],
    ...(o.translate?[['Title translations','Flagged where missing',tag('translate')]]:[]))
  return h('dl',{class:'specs'},rows.map(([k,v,t])=>h('div',{},h('dt',{text:k}),h('dd',{},h('span',{text:v}),t&&h('span',{class:'tag '+t[0],text:t[1]})))))
}

function showJournal(){
  const j=byId[journal]
  $('jMono').textContent=j.mono
  $('jName').textContent=j.name
  $('jPub').textContent=j.publisher
  $('journalPick').setAttribute('aria-label','Journal: '+j.name+'. Change journal')
  $('summary').replaceChildren(h('span',{text:describe(opts,output?.warning)}),' ',h('span',{class:'citeLine',text:citeText(opts,j)}))
  const tracked=output?.cite?.changes
  $('safe').lastElementChild.textContent=tracked?'Each citation change is tracked in Word.':'Only the layout changes. Your words stay as written.'
  renderTable()
}
function showError(text=''){
  $('error').textContent=text
  $('error').hidden=!text
}
function showFile(){
  const has=!!input
  $('drop').hidden=has
  $('file').hidden=!has
  $('sample').replaceChildren(icon(has?'Upload':'FileText'),has?'Replace':'Try the sample')
  $('demo').hidden=has&&source!==demo
  $('filename').textContent=input?.name||''
  $('filename').title=$('filename').textContent
  const {feet,ends}=source.preview
  const notes=feet||ends?[feet&&plural(feet,'footnote'),ends&&plural(ends,'endnote')].filter(Boolean).join(', '):'no notes'
  $('meta').textContent=has?(input.size<1024**2?Math.ceil(input.size/1024)+' KB':(input.size/1024**2).toFixed(1)+' MB')+', '+notes:''
}

// Preview
const safeFont=f=>/^[\p{L}\p{N} .&'-]{1,60}$/u.test(f||'')
const sansFont=/arial|calibri|helvetica|aptos|segoe|verdana|tahoma|gill|futura|inter|roboto|sans/i
function family(latin,ea){
  if(!safeFont(latin)&&!safeFont(ea))return ''
  const sans=sansFont.test(latin||'')
  return [safeFont(latin)&&'"'+latin+'"',sans?'Arial, "Liberation Sans"':'"Times New Roman", Tinos, "Liberation Serif"',safeFont(ea)&&'"'+ea+'"','var(--cjk)',sans?'sans-serif':'serif'].filter(Boolean).join(', ')
}
const alignCss={center:'center',right:'right',end:'right',both:'justify',distribute:'justify'}
function paragraph(d){
  if(d.figure)return h('div',{class:'figure',text:'Image'})
  const p=document.createElement('p')
  const size=d.size||12
  const em=v=>+(v/size).toFixed(4)+'em'
  p.style.fontSize=+(size/12).toFixed(4)+'em'
  p.style.lineHeight=String(+(d.spacing*1.15).toFixed(3))
  if(d.before)p.style.paddingTop=em(d.before)
  if(d.after)p.style.paddingBottom=em(d.after)
  if(d.left)p.style.paddingLeft=em(d.left)
  if(d.right)p.style.paddingRight=em(d.right)
  if(d.first-d.hang)p.style.textIndent=em(d.first-d.hang)
  if(alignCss[d.align])p.style.textAlign=alignCss[d.align]
  if(d.cell)p.classList.add('cell')
  if(d.empty)p.classList.add('empty')
  if(d.bib)p.classList.add('bib')
  for(const r of d.runs){
    const el=document.createElement(r.sup?'sup':'span')
    el.textContent=r.t
    if(!r.sup&&r.pt&&r.pt!==size)el.style.fontSize=em(r.pt)
    if(r.bold)el.style.fontWeight='700'
    if(r.italic)el.style.fontStyle='italic'
    if(r.ins)el.className='ins'
    else if(r.del)el.className='del'
    else if(r.fmt)el.className='fmt'
    const fam=!r.sup&&family(r.font,r.ea)
    if(fam)el.style.fontFamily=fam
    p.append(el)
  }
  return p
}
const near=(a,b)=>Math.abs(a-b)<4
function paperName(g){
  const [w,hh]=[g.w,g.h].sort((a,b)=>a-b)
  for(const [name,[pw,ph]] of [['US Letter',PAPER.letter],['A4',PAPER.a4]])if(near(w,pw)&&near(hh,ph))return name
  return fmt(+(g.w/1440).toFixed(2))+' × '+fmt(+(g.h/1440).toFixed(2))+' in'
}
const inches=tw=>+(tw/1440).toFixed(2)+' in'
function showPreview(reset=true){
  const data=mode==='orig'?source.preview:output.preview
  for(const key of ['orig','after'])$(key).setAttribute('aria-pressed',String(mode===key))
  const page=$('page'),g=data.page
  for(const [k,v] of Object.entries({'--tw':g.w,'--th':g.h,'--ml':g.left,'--mr':g.right,'--mt':g.top}))page.style.setProperty(k,v)
  const frag=document.createDocumentFragment()
  frag.append(h('div',{class:'dims','aria-hidden':'true'},
    h('span',{class:'dim dim-top',text:inches(g.top)}),
    h('span',{class:'dim dim-left',text:inches(g.left)}),
    h('span',{class:'dim dim-paper',text:paperName(g)})))
  for(const p of data.body){
    if(p.page)frag.append(h('div',{class:'pagebreak','aria-hidden':'true'},h('span',{text:'New page'})))
    frag.append(paragraph(p))
  }
  for(const kind of ['footnote','endnote']){
    if(!data[kind].length)continue
    const block=h('section',{class:'notes '+kind,'aria-label':kind==='footnote'?'Footnotes':'Endnotes'},
      h('span',{class:'annot','aria-hidden':'true',text:kind==='footnote'?'Footnotes, gathered here. Word sets each one at the foot of its page.':'Endnotes, at the end of the document.'}))
    for(const p of data[kind])block.append(paragraph(p))
    frag.append(block)
  }
  page.replaceChildren(frag)
  $('previewNote').textContent=data.cut?'The first 400 paragraphs of each part are shown.':mode==='after'&&output?.cite?.changes?'Citation changes are marked as Word will show them.':'Continuous text. Word decides where pages break.'
  $('jump').replaceChildren()
  for(const [kind,label,n] of [['footnote','Footnotes',data.feet],['endnote','Endnotes',data.ends],['bib','Bibliography',data.references]]){
    const target=n&&page.querySelector('.'+kind)
    if(!target)continue
    const btn=h('button',{title:'Jump to '+label.toLowerCase()},label+' ',h('span',{class:'count',text:fmt(n)}))
    btn.onclick=()=>{
      const vp=page.parentElement
      vp.scrollTo({top:target.getBoundingClientRect().top-vp.getBoundingClientRect().top+vp.scrollTop-32,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
      target.animate?.([{backgroundColor:'#e3edfa'},{backgroundColor:'#e3edfa',offset:.6},{backgroundColor:'transparent'}],{duration:1600})
    }
    $('jump').append(btn)
  }
  if(reset)page.parentElement.scrollTo(0,0)
}

// State changes
function put(src,next,doc,config,j){
  source=src;output=next;input=doc;opts=config;journal=j;mode='after'
  showJournal();showFile();showPreview();showError();showChecks()
  $('live').textContent='Preview updated for '+byId[journal].name+'.'
}
async function run(operation){
  if(working)return
  working=true
  $('formatter').inert=true
  $('busy').hidden=false
  try{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    await operation()
  }catch(e){
    showError(e instanceof UserError?e.message:FALLBACK)
    $('error').scrollIntoView({block:'nearest'})
  }finally{
    $('busy').hidden=true
    working=false
    $('formatter').inert=false
  }
}
const change=(config,j=journal)=>run(()=>put(source,transform(source,config),input,config,j))
const choose=id=>change(preset(id),id)
function useDemo(chosen=true){
  put(demo,transform(demo,opts),chosen?{name:SAMPLE,size:sample.length}:null,opts,journal)
  setZoom(100)
}
function upload(files){
  if(!files?.length)return
  if(files.length!==1)return showError('Choose one manuscript at a time.')
  const file=files[0]
  if(!/\.docx$/i.test(file.name))return showError('Choose a .docx file. For an older .doc file, use Save As in Word to make a .docx copy first.')
  if(file.size>20*1024*1024)return showError('This file is larger than 20 MB. Compress the images in Word and try again.')
  run(async()=>{
    const src=inspect(new Uint8Array(await file.arrayBuffer()))
    put(src,transform(src,opts),{name:file.name,size:file.size},opts,journal)
    setZoom(100)
  })
}
const pick=()=>$('upload').click()
on('drop',pick)
$('upload').addEventListener('change',e=>{upload(e.target.files);e.target.value=''})
on('sample',()=>input?pick():useDemo())
on('clear',()=>useDemo(false))
for(const kind of ['dragover','drop'])window.addEventListener(kind,e=>e.preventDefault())
$('drop').addEventListener('dragover',()=>$('drop').classList.add('over'))
$('drop').addEventListener('dragleave',e=>{if(!$('drop').contains(e.relatedTarget))$('drop').classList.remove('over')})
$('drop').addEventListener('drop',e=>{$('drop').classList.remove('over');upload(e.dataTransfer.files)})
for(const k of ['orig','after'])on(k,()=>{mode=k;showPreview(false)})
on('guides',()=>{
  const show=$('guides').getAttribute('aria-pressed')!=='true'
  $('guides').setAttribute('aria-pressed',String(show))
  $('guides').title=show?'Hide margin guides':'Show margin guides'
  $('page').classList.toggle('guides',show)
})
function setZoom(v){
  zoom=Math.min(180,Math.max(70,v))
  $('page').style.setProperty('--z',zoom/100)
  $('ratio').textContent=zoom+'%'
  $('less').disabled=zoom===70;$('more').disabled=zoom===180
  const vp=$('page').parentElement
  vp.scrollLeft=(vp.scrollWidth-vp.clientWidth)/2
}
on('less',()=>setZoom(zoom-10));on('more',()=>setZoom(zoom+10));on('ratio',()=>setZoom(100))
on('mobilePreview',()=>$('proof').scrollIntoView({behavior:'smooth',block:'start'}))
function movePreview(into,full){
  const vp=$('page').parentElement,offset=vp.scrollTop/(vp.scrollHeight||1)
  into.append($('proof'))
  const title=full?'Close expanded preview':'Expand preview'
  $('expand').title=title;$('expand').setAttribute('aria-label',title)
  $('expand').replaceChildren(icon(full?'Minimize2':'Maximize2'))
  setZoom(zoom);vp.scrollTop=vp.scrollHeight*offset
  $('expand').focus({preventScroll:true})
}
on('expand',()=>{
  if($('large').open)return $('large').close()
  $('large').showModal();movePreview($('large'),true)
})
$('large').addEventListener('close',()=>movePreview($('formatter'),false))

// Dialogs
const modal=$('modal')
const close=()=>modal.close()
on('close',close)
for(const d of [modal,$('large')])d.addEventListener('click',e=>{
  if(e.target!==d)return
  const r=d.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
})
function open(title,content,buttons=[],{italic=false}={}){
  $('dialogTitle').textContent=title
  $('dialogTitle').classList.toggle('jtitle',italic)
  $('dialogBody').replaceChildren(...[content].flat(3).filter(k=>k!=null&&k!==false&&k!==''))
  $('dialogBody').scrollTop=0
  $('actions').replaceChildren(...buttons.map(([label,action,style='primary',symbol])=>{
    const b=h('button',{class:style,onclick:action},symbol&&icon(symbol),label)
    return b
  }))
  draw(modal)
  if(!modal.open)modal.showModal()
}
function pickJournal(){
  const search=h('input',{type:'search',class:'jsearch',placeholder:'Search by title or publisher','aria-label':'Search journals',autocomplete:'off'})
  const rows=journals.map(j=>h('button',{class:'jrow','aria-pressed':String(j.id===journal),'data-q':(j.name+' '+j.mono+' '+j.publisher).toLowerCase().replace(/’/g,"'"),
      onclick:()=>{close();if(j.id!==journal)choose(j.id)}},
    h('span',{class:'mono'+(j.id===journal?' on':''),'aria-hidden':'true',text:j.mono}),
    h('span',{class:'jText'},h('strong',{text:j.name}),h('small',{text:j.publisher})),
    h('span',{class:'meta',text:j.table.notes})))
  const empty=h('p',{class:'muted',hidden:true,text:'No journal matches that search.'})
  search.addEventListener('input',()=>{
    const q=search.value.trim().toLowerCase().replace(/’/g,"'")
    let shown=0
    for(const r of rows){const match=!q||r.dataset.q.includes(q);r.hidden=!match;shown+=match}
    empty.hidden=!!shown
  })
  search.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();rows.find(r=>!r.hidden)?.click()}})
  open('Choose a journal',[search,h('div',{class:'jlist'},rows),empty])
  search.focus()
}
on('journalPick',pickJournal)
function options(){
  const conf={...opts}
  const j=byId[journal]
  const render=()=>{
    const tags={}
    const tagFor=(...keys)=>keys.some(k=>conf[k]!==j.preset[k])?['custom','Custom']:keys.some(k=>j.from.includes(k))?['journal','Journal']:['default','Default']
    const refresh=()=>{for(const [k,el] of Object.entries(tags)){const [c,t]=tagFor(k);el.className='tag '+c;el.textContent=t}}
    const fields=[
      ['font','Typeface',[['','Keep original'],...latinFonts.map(f=>[f,f])]],
      ['cjk','Chinese typeface',[['','Keep original'],...cjkFonts.map(f=>[f,f])]],
      ['pt','Size',[[0,'Keep original'],...[10,10.5,11,12,13,14].map(v=>[v,v+' pt'])]],
      ['spacing','Line spacing',[[0,'Keep original'],[1,'Single'],[1.5,'1.5 lines'],[2,'Double']]],
      ['notes','Notes',[['','Keep where they are'],['footnote','Footnotes'],['endnote','Endnotes']]],
      ['paper','Paper size',[['','Keep original'],['letter','US Letter'],['a4','A4']]],
      ['margins','Margins',[[0,'Keep original'],[1,'1 inch on all sides']]]
    ]
    const rows=fields.map(([k,label,values])=>{
      const select=h('select',{id:'opt-'+k})
      for(const [v,t] of values)select.add(new Option(t,String(v)))
      select.value=String(conf[k])
      select.onchange=()=>{conf[k]=values[select.selectedIndex][0];refresh()}
      tags[k]=h('span',{class:'tag'})
      return h('div',{class:'row'},h('label',{for:'opt-'+k,text:label}),tags[k],select)
    })
    const checks=[['ragged','Remove justification and align text left'],['center','Center paragraphs that use the Title style'],['hanging','Hanging indent for bibliography entries'],['newPage','Start the bibliography on a new page']].map(([k,label])=>{
      const box=h('input',{type:'checkbox',id:'opt-'+k})
      box.checked=conf[k]
      box.onchange=()=>{conf[k]=box.checked;refresh()}
      tags[k]=h('span',{class:'tag'})
      return h('label',{class:'check',for:'opt-'+k},box,h('span',{text:label}),tags[k])
    })
    // Citations
    let citeBlock
    if(j.citeOff)citeBlock=h('p',{class:'muted',text:j.citeOff})
    else{
      const box=(k,label)=>{
        const input=h('input',{type:'checkbox',id:'opt-'+k})
        input.checked=conf[k]
        input.onchange=()=>{conf[k]=input.checked;refresh();sync()}
        tags[k]=h('span',{class:'tag'})
        return [input,h('label',{class:'check',for:'opt-'+k},input,h('span',{text:label}),tags[k])]
      }
      const [,mainRow]=box('cite','Correct citations in the notes, as tracked changes')
      const subs=[['shorten','After the first full note, cite a work by author and short title'],['ibid','Replace ibid. with a short citation'],['place','Leave out places of publication for books from 1900 on'],['translate','Flag Chinese titles without an English translation']].map(([k,l])=>box(k,l))
      const han=h('select',{id:'opt-han'})
      for(const [v,t] of [['keep','Keep'],['remove','Remove from the notes'],['journal','Keep, except in journal titles']])han.add(new Option(t,v))
      han.value=conf.han
      han.onchange=()=>{conf.han=han.value;refresh()}
      tags.han=h('span',{class:'tag'})
      const sync=()=>{for(const [input] of subs)input.disabled=!conf.cite;han.disabled=!conf.cite;sub.classList.toggle('off',!conf.cite)}
      const sub=h('div',{class:'sub'},subs.slice(0,3).map(x=>x[1]),h('div',{class:'row'},h('label',{for:'opt-han',text:'Chinese characters'}),tags.han,han),subs[3][1])
      citeBlock=[mainRow,sub]
      queueMicrotask(sync)
    }
    refresh()
    open('Formatting settings',h('div',{class:'form'},
      h('p',{class:'muted'},'Settings start from the requirements of ',h('cite',{text:j.name}),'. Choosing another journal resets them.'),
      h('div',{class:'legend'},h('span',{},h('span',{class:'tag journal',text:'Journal'}),'required by the journal'),h('span',{},h('span',{class:'tag default',text:'Default'}),'the journal doesn’t say'),h('span',{},h('span',{class:'tag custom',text:'Custom'}),'changed by you')),
      rows,h('div',{class:'checks'},checks),
      h('h3',{class:'formHead',text:'Citations'}),h('div',{class:'checks cites'},citeBlock)),[
      ['Restore journal settings',()=>{Object.assign(conf,preset(journal));render()},'plain'],
      ['Cancel',close,'second'],['Apply',()=>{close();change({...conf})}]
    ])
  }
  render()
}
on('options',options)
function guide(id){
  const j=byId[id],selected=id===journal
  open(j.name,[
    h('p',{class:'pub',text:j.publisher}),
    h('h3',{text:'PaperStyle applies'}),specRows(j.preset,j),
    h('h3',{text:'You still need to'}),h('ul',{class:'todo'},j.todo.map(t=>h('li',{text:t}))),
    j.file&&h('div',{class:'warning',text:j.file}),
    h('a',{class:'ext',href:j.url,target:'_blank',rel:'noopener noreferrer'},'Read the journal’s guidelines',icon('ArrowUpRight')),
    h('p',{class:'muted',style:'margin-top:10px',text:'Checked against the published guidelines in '+CHECKED+'.'})
  ],[[selected?'Done':'Use this journal',()=>{close();if(!selected)choose(id)}]],{italic:true})
}
on('rules',()=>guide(journal))

// Requirements table
function renderTable(){
  $('reqRows').replaceChildren(...journals.map(j=>{
    const cell=(label,text)=>h('td',{'data-label':label,class:/^Not (specified|stated)/.test(text)?'unset':null,text})
    const current=j.id===journal
    return h('tr',{class:current?'current':null},
      h('th',{scope:'row'},h('cite',{text:j.name}),h('small',{text:j.publisher})),
      cell('Notes',j.table.notes),cell('Type and spacing',j.table.text),cell('Page',j.table.page),cell('Length',j.table.length),cell('Citations',j.table.citations),
      h('td',{class:'act'},
        current?h('span',{class:'selected'},icon('Check'),'Selected'):h('button',{onclick:()=>{choose(j.id);$('formatter').scrollIntoView({behavior:'smooth'})},'aria-label':'Use '+j.name},'Use'),
        h('a',{href:j.url,target:'_blank',rel:'noopener noreferrer','aria-label':j.name+' guidelines (opens in a new tab)'},'Guidelines',icon('ArrowUpRight'))))
  }))
}
$('checked').textContent='Checked against each journal’s published guidelines in '+CHECKED+'. Journals revise their instructions, so read the current version before you submit.'

on('credits',()=>open('Third-party licenses',h('pre',{text:licenses})))

// Review and download
function download(){
  const blob=new Blob([output.bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
  const link=h('a',{href:URL.createObjectURL(blob),download:input.name.replace(/\.docx$/i,'')+' - '+byId[journal].name+'.docx'})
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  $('saved').hidden=false
}
// Journal-specific checks on the formatted manuscript. Each check reports a
// short label for the panel and, when it fails, what to do about it.
function checks(){
  const j=byId[journal],d=output.preview,m=source.meta,c=j.checks,out=[]
  const add=(ok,label,detail)=>out.push({ok:!!ok,label,detail})
  if(output.warning)add(false,'Notes left where they are',output.warning)
  else if(opts.notes==='footnote')add(!d.ends,'Notes are footnotes','Endnotes remain in the file. '+j.name+' uses footnotes.')
  else if(opts.notes==='endnote')add(!d.feet,'Notes are endnotes','Footnotes remain in the file. '+j.name+' uses endnotes.')
  if(j.bibliography==='required')add(d.references,'Bibliography found','No bibliography was found, and '+j.name+' requires one. If yours is there, put its heading in a paragraph of its own.')
  if(j.bibliography==='references')add(d.references,'Reference list found','No reference list was found. If yours is there, put its heading in a paragraph of its own.')
  if(j.bibliography==='none')add(!d.references,'No bibliography',j.name+' doesn’t use a bibliography. Remove the '+plural(d.references,'entry','entries')+' or check with the editors.')
  if(j.words){
    const over=j.words.max&&d.words>j.words.max,under=j.words.min&&d.words<j.words.min
    add(!over&&!under,'About '+fmt(d.words)+' words',over?'About '+fmt(d.words)+' words, over the '+fmt(j.words.max)+'-word limit ('+j.words.label+').':'About '+fmt(d.words)+' words, under the '+fmt(j.words.min)+'-word minimum ('+j.words.label+').')
  }
  if(j.noteShare&&d.words)add(d.noteWords/d.words<=j.noteShare,'Notes within '+Math.round(100*j.noteShare)+'% of the words','Notes make up '+Math.round(100*d.noteWords/d.words)+'% of the words. '+j.name+' allows '+Math.round(100*j.noteShare)+'% at most.')
  if(c.noHanNotes)add(!d.hanNotes,'No characters in the notes','Chinese characters appear in the notes. '+j.name+' keeps them in the main text.')
  if(c.noHanBib)add(!d.hanBib,'No characters in the bibliography','Chinese characters appear in the bibliography. '+j.name+' keeps them in the main text.')
  const notes=n=>plural(n,'note')+(n===1?' uses ':' use ')
  if(c.noIbid)add(!d.flags.ibid&&!d.flags.opcit,'No ibid. or op. cit.',notes(Math.max(d.flags.ibid,d.flags.opcit))+'ibid. or op. cit. '+c.noIbid)
  if(c.noPp)add(!d.flags.pp,'No p. or pp. in the notes',notes(d.flags.pp)+'p. or pp. before page numbers. '+c.noPp)
  if(c.pageNumbers)add(m.pageNumbers,'Page numbers present','No page numbers were found. Add them in Word with Insert > Page Number.')
  if(c.separateFigures)add(!d.objects,'No embedded tables or figures','The manuscript contains '+plural(d.objects,'table or figure','tables or figures')+'. '+j.name+' asks for them as separate files.')
  if(c.blind)add(!m.author,'No author name in file properties','The file’s properties include an author name. Remove it with Word’s Document Inspector before you submit.')
  if(c.blind)add(!m.comments,'No comments','The file contains '+plural(m.comments,'comment')+'. Delete them before you submit.')
  const r=citing(opts,j)&&output.cite
  if(r){
    if(r.managed.length)add(false,'Reference-manager citations left alone',upper(noteList(r.managed))+(r.managed.length===1?' comes':' come')+' from a reference manager such as Zotero or EndNote, so PaperStyle left '+(r.managed.length===1?'it':'them')+' as written. Switch the citation style in the reference manager instead.')
    if(r.skipped.length)add(false,'Some notes left alone',upper(noteList(r.skipped))+(r.skipped.length===1?' contains':' contain')+' links, fields or other special content, so the citations there were left as written.')
    if(r.unrecognized.length)add(false,'Some citations not recognized','PaperStyle couldn’t read every citation in '+noteList(r.unrecognized)+', so those were left as written. Check them against the journal’s style.')
    if(r.ibidUnresolved.length)add(false,'Some ibid. left in place','Ibid. in '+noteList(r.ibidUnresolved)+' follows a note that cites several works, or a source PaperStyle can’t shorten, such as an archival document, so it was left as written.')
    if(r.shortFirst.length)add(false,'Short form before a full citation',upper(noteList(r.shortFirst))+(r.shortFirst.length===1?' gives':' give')+' a short citation for a work that has no full citation earlier. Give full details the first time a work appears.')
    if(r.translation.length)add(false,'Titles without translations',upper(noteList(r.translation))+(r.translation.length===1?' gives':' give')+' a Chinese title without an English translation. '+j.name+' asks for one in square brackets after the pinyin.')
    if(!r.managed.length&&!r.skipped.length&&!r.unrecognized.length&&!r.ibidUnresolved.length&&!r.shortFirst.length&&(source.preview.feet||source.preview.ends))add(true,'Citations recognized')
  }
  const changed=j.from.filter(k=>opts[k]!==j.preset[k]&&!(k!=='cite'&&!citing(opts,j)&&k in settingCite)).map(k=>settingLabels[k])
  add(!changed.length,'Settings match the journal','Your settings differ from the journal’s requirements for '+list(changed)+'.')
  return out
}
function showChecks(){
  const all=checks(),flagged=all.filter(c=>!c.ok).length
  const btn=$('checkStatus')
  btn.classList.toggle('flag',!!flagged)
  btn.replaceChildren(icon(flagged?'CircleAlert':'CircleCheck'),
    flagged?h('span',{},h('b',{text:plural(flagged,'item')}),' to review'):h('span',{},h('b',{text:'All '+all.length+' checks'}),' passed'),
    h('span',{class:'more',text:'Details'}))
  btn.setAttribute('aria-label',(flagged?plural(flagged,'item')+' to review':'All '+all.length+' checks passed')+'. Show details')
}
on('checkStatus',()=>report())
function report(){
  const j=byId[journal],d=output.preview
  const all=checks(),found=all.filter(c=>!c.ok).map(c=>c.detail),passed=all.filter(c=>c.ok)
  const applied=[]
  if(output.converted)applied.push(' Converted '+plural(output.converted,'note')+' to '+notesText[opts.notes]+'.')
  if(opts.hanging&&d.references)applied.push(' Hanging indents set on the bibliography.')
  const reminders=[...j.todo]
  if(d.fields)reminders.push('If you refresh fields in Word, such as page numbers or reference-manager citations, check their formatting again.')
  if(d.cut)reminders.push('The preview shows the first 400 paragraphs of each part. The download includes everything.')
  const c=citing(opts,j)&&output.cite,s=source.preview
  const verified=c?.changes?'All '+fmt(d.chars)+' characters in the text and bibliography match your original. In the notes, rejecting all '+plural(c.changes,'tracked change')+' in Word restores your original exactly.':
    'All '+fmt(d.chars)+' characters in the text and bibliography'+(d.noteChars?', and '+fmt(d.noteChars)+' in the notes,':'')+' match your original.'
  const counts=c&&[c.reformatted&&plural(c.reformatted,'citation')+' put in the journal’s form',c.shortened&&plural(c.shortened,'later citation')+' shortened',c.ibid&&plural(c.ibid,'ibid.','ibid.')+' replaced',c.opcit&&plural(c.opcit,'op. cit.','op. cit.')+' replaced'].filter(Boolean)
  open('Ready to download',[
    h('div',{class:'success'},icon('CircleCheck'),h('div',{},h('strong',{text:'Text verified'}),
      h('span',{text:verified}))),
    h('h3',{},'Formatted for ',h('cite',{text:j.name})),
    h('p',{},describe(opts,output.warning)+applied.join('')),
    c&&(s.feet||s.ends)&&[h('h3',{text:'Citations'}),
      h('p',{},c.changes?upper(list(counts))+', in '+plural(c.notes,'note')+'. Each change is a tracked change: in Word, open the Review tab to accept or reject them one by one.':'The citations PaperStyle recognized already follow the journal’s style, so the notes are unchanged.')],
    found.length>0&&[h('h3',{text:'Found in your manuscript'}),h('ul',{class:'found'},found.map(t=>h('li',{},icon('CircleAlert'),h('span',{text:t}))))],
    passed.length>0&&[h('h3',{text:'Passed'}),h('ul',{class:'passed'},passed.map(c=>h('li',{},icon('Check'),h('span',{text:c.label}))))],
    h('h3',{text:'Before you submit'}),h('ul',{class:'todo'},reminders.map(t=>h('li',{text:t}))),
    j.file&&h('div',{class:'warning',text:j.file}),
    h('p',{class:'muted',id:'saved',hidden:true,style:'margin-top:14px',text:'Download started. Check your browser’s downloads.'})
  ],[['Back',close,'second'],['Download Word file',download,'primary','Download']])
}
on('start',()=>{
  if(!input){
    open('Choose a manuscript',h('p',{},'Choose a Word file, or try the sample to see the ',h('cite',{text:byId[journal].name}),' format.'),[
      ['Use the sample',()=>{useDemo();report()},'second','FileText'],['Choose a file',()=>{close();pick()},'primary','Upload']])
    return
  }
  mode='after';showPreview(false);report()
})

useDemo(false)
