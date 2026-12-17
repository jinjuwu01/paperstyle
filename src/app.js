import {createElement,BookOpen,FileText,CloudUpload,ShieldCheck,SlidersHorizontal,ArrowUpRight,Check,ChevronRight,WandSparkles,Maximize,Minus,Plus,X,FileCheck2,ArrowDown,Download,CheckCircle2,Upload,Globe,ChevronDown} from 'lucide'
import {inspect,transform,UserError} from './engine.js'
import {info} from './info.js'
import {englishError} from './errors.js'
import sample from './sample.docx'
import licenses from './licenses.txt'
const icons={BookOpen,FileText,CloudUpload,ShieldCheck,SlidersHorizontal,ArrowUpRight,Check,ChevronRight,WandSparkles,Maximize,Minus,Plus,X,FileCheck2,ArrowDown,Download,CheckCircle2,Upload,Globe,ChevronDown}
const $=id=>document.getElementById(id)
const on=(id,fn)=>$(id).addEventListener('click',fn)
const icon=name=>createElement(icons[name],{class:'lucide','aria-hidden':'true'})
const draw=(el=document)=>el.querySelectorAll('[data-i]').forEach(e=>e.replaceWith(icon(e.dataset.i)))
// Only application copy and numeric counts go into bilingual markup.
// All text and names originating in the manuscript use textContent.
const b=(zh,en)=>'<span class="pair"><span lang="zh-CN">'+zh+'</span><span lang="en">'+en+'</span></span>'
const t=(zh,en)=>$('language').value==='zh'?zh:$('language').value==='en'?en:zh+' / '+en
const label=(btn,txt,name)=>{btn.innerHTML=txt;if(name)btn.prepend(icon(name))}
const copy=info(b)
function uiLanguage(){
  const lang=$('language').value
  document.documentElement.dataset.lang=lang
  document.documentElement.lang=lang==='en'?'en':'zh-CN'
  document.title='纸序 PaperStyle · '+t('论文格式转换','Manuscript Formatter')
  $('langShow').textContent={zh:'中文',en:'EN',both:'中 / EN'}[lang]
  for(const [id,a,z] of [['clear','移除文稿','Remove manuscript'],['expand','放大预览','Expand preview'],['close','关闭','Close'],['less','缩小','Zoom out'],['more','放大','Zoom in'],['ratio','重置缩放','Reset zoom'],['privacy','文稿仅在本地处理','Processed on device']]){
    $(id).title=t(a,z)
    if(id!=='ratio')$(id).setAttribute('aria-label',t(a,z))
  }
  for(const [selector,a,z] of [['#home','纸序工作台','PaperStyle workspace'],['nav','主导航','Navigation'],['.controls','排版工作台','Workspace'],['#proof','排版预览','Manuscript preview'],['.modes','预览模式','Preview mode'],['#surface','文稿文字预览','Scrollable text preview'],['#page','预览内容','Preview text'],['#large','全屏预览','Expanded preview']]){
    document.querySelector(selector).setAttribute('aria-label',t(a,z))
  }
}
uiLanguage()
$('language').addEventListener('change',()=>{uiLanguage();showFile();showPreview(false);showSummary()})
draw()
if(location.protocol==='file:'||location.pathname.endsWith('/PaperStyle.html'))$('offline').hidden=true
const names={lic:'Late Imperial China',mc:'Modern China'}
function defaults(j){
  return {pt:12,spacing:2,font:'Times New Roman',notes:j==='lic'?'footnote':'endnote',page:j==='lic',center:true,hanging:true,newPage:j==='mc'}
}
const noteText={footnote:'脚注',endnote:'尾注','':'保留原位置'}
const lineText={0:'原行距',1:'单倍行距',1.5:'1.5 倍行距',2:'双倍行距'}
let journal='lic',opts=defaults(journal),source,output,input=null,mode='after',zoom=100,working=false
const demo=inspect(sample)
source=demo
const prettySize=n=>n<1024**2?Math.ceil(n/1024)+' KB':(n/1024**2).toFixed(1)+' MB'
const noteEn={footnote:'Footnotes',endnote:'Endnotes','':'Original notes'}
const lineEn={0:'Original',1:'Single',1.5:'1.5 lines',2:'Double'}
function showSummary(){
  const result=output.warning?'':opts.notes
  const start=(opts.pt?opts.pt+' pt':'')+(opts.spacing?(opts.pt?' · ':'')+opts.spacing.toFixed(1)+'×':'')
  $('summary').innerHTML=(start?start+' · ':'')+b(result?noteText[result]:'保留注释',result?noteEn[result]:'As is')
}
const settingsText=()=>[opts.pt?opts.pt+' pt':'原字号',lineText[opts.spacing]].join(' · ')
function showError(text=''){
  $('error').innerHTML=text?b(text,englishError(text)):''
  $('error').hidden=!text
}
function showFile(){
  const has=!!input
  $('drop').hidden=has
  $('file').hidden=!has
  $('sample').innerHTML=has?b('更换文件','Replace'):b('试用示例','Try sample')
  $('sample').prepend(icon(has?'Upload':'FileText'))
  $('demo').hidden=has&&source!==demo
  $('filename').textContent=input&&source===demo?t('示例论文.docx','Sample.docx'):input?.name||''
  $('filename').title=$('filename').textContent
  const {feet,ends}=source.preview
  $('meta').innerHTML=has?prettySize(input.size)+' · '+b('脚注 '+feet+' · 尾注 '+ends,'Footnotes '+feet+' · Endnotes '+ends):''
}
function paragraph(data){
  const p=document.createElement('p')
  if(data.title)p.classList.add('headline')
  if(data.head)p.classList.add('heading')
  if(data.bib||data.bibHead)p.classList.add('bib')
  if(data.hanging)p.classList.add('hanging')
  if(data.page)p.classList.add('forced')
  if(['center','right','left','both'].includes(data.align))p.style.textAlign=data.align==='both'?'justify':data.align
  if(data.title&&!data.align)p.style.textAlign='left'
  p.style.lineHeight=data.spacing
  for(const r of data.runs){
    const el=document.createElement(r.sup?'sup':'span')
    el.textContent=r.t
    if(r.bold)el.style.fontWeight=700
    if(r.italic)el.style.fontStyle='italic'
    if(!r.sup&&r.pt)el.style.fontSize=Math.min(2.5,Math.max(.6,r.pt/12))+'em'
    if(r.font&&/^[\w -]{1,56}$/.test(r.font))el.style.fontFamily='"'+r.font+'", '+(/Arial|Calibri|Helvetica|Aptos/i.test(r.font)?'Arial,sans-serif':'"Times New Roman",serif')
    p.append(el)
  }
  return p
}
function showPreview(reset=true){
  const data=mode==='orig'?source.preview:output.preview
  for(const key of ['orig','after'])$(key).setAttribute('aria-pressed',String(mode===key))
  const frag=document.createDocumentFragment()
  for(const p of data.body)frag.append(paragraph(p))
  for(const kind of ['footnote','endnote']){
    if(!data[kind].length)continue
    const block=document.createElement('section')
    block.className='notes '+kind
    block.setAttribute('aria-label',t(noteText[kind],noteEn[kind]))
    for(const p of data[kind])block.append(paragraph(p))
    frag.append(block)
  }
  const end=document.createElement('div')
  end.className='end'
  end.innerHTML=b((data.cut?'仅展示前 400 段 · ':'')+'脚注 '+data.feet+' · 尾注 '+data.ends+' · 参考文献段落 '+data.references,
    (data.cut?'First 400 paragraphs · ':'')+'Footnotes '+data.feet+' · Endnotes '+data.ends+' · Reference paragraphs '+data.references)
  frag.append(end)
  $('page').replaceChildren(frag)
  $('previewNote').innerHTML=b((data.cut?'前 400 段':'文字预览')+'，分页以 Word 为准',data.cut?'First 400 paragraphs':'Check pagination in Word')
  $('jump').replaceChildren()
  for(const [kind,txt,n] of [['footnote','脚注',data.feet],['endnote','尾注',data.ends],['bib','参考文献',data.references]]){
    if(!n)continue
    const target=$('page').querySelector('.'+kind)
    if(!target)continue
    const btn=document.createElement('button')
    const en=kind==='bib'?'References':noteEn[kind]
    label(btn,b(txt+' '+n,en+' '+n),'ArrowDown')
    btn.title=t('跳转至'+txt,'Jump to '+en.toLowerCase())
    btn.onclick=()=>{
      const vp=$('page').parentElement
      vp.scrollTo({top:target.getBoundingClientRect().top-vp.getBoundingClientRect().top+vp.scrollTop-28,behavior:'smooth'})
      target.animate([{backgroundColor:'#d9eddb'}, {backgroundColor:'#d9eddb',offset:.55},{backgroundColor:'transparent'}],{duration:1800})
    }
    $('jump').append(btn)
  }
  if(reset)$('page').parentNode.scrollTo(0,0)
}
function put(src,next,doc,config,j){
  source=src;output=next;input=doc;opts=config;journal=j;mode='after'
  showSummary()
  showFile();showPreview();showError()
  for(const radio of document.querySelectorAll('[name=journal]'))radio.checked=radio.value===journal
  $('live').textContent=names[journal]+' · '+t('排版预览已更新。','Preview updated.')
}
async function run(operation){
  if(working)return
  working=true
  $('workspace').inert=true
  $('busy').hidden=false
  try{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    await operation()
  }catch(e){
    showError(e instanceof UserError?e.message:'无法安全处理此文稿。请用 Word 另存为标准 .docx 后重试。')
    for(const radio of document.querySelectorAll('[name=journal]'))radio.checked=radio.value===journal
    $('error').scrollIntoView({block:'nearest'})
  }finally{
    $('busy').hidden=true
    working=false
    $('workspace').inert=false
  }
}
function change(config,j=journal){
  return run(()=>put(source,transform(source,config),input,config,j))
}
function useDemo(choose=true){
  put(demo,transform(demo,opts),choose?{name:'示例论文.docx',size:sample.length}:null,opts,journal)
  setZoom(100)
}
useDemo(false)
function upload(files){
  if(!files?.length)return
  if(files.length!==1)return showError('请每次选择一篇论文。')
  const file=files[0]
  if(!/\.docx$/i.test(file.name))return showError('请上传 .docx 文件。旧版 .doc 可先用 Word 另存为 .docx。')
  if(file.size>20*1024*1024)return showError('文件超过 20 MB，请压缩图片后再试。')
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
for(const kind of ['dragover','drop'])window.addEventListener(kind,e=>{e.preventDefault()})
$('drop').addEventListener('dragover',()=>$('drop').classList.add('over'))
$('drop').addEventListener('dragleave',e=>{if(!$('drop').contains(e.relatedTarget))$('drop').classList.remove('over')})
$('drop').addEventListener('drop',e=>{$('drop').classList.remove('over');upload(e.dataTransfer.files)})
document.querySelectorAll('[name=journal]').forEach(el=>el.addEventListener('change',()=>change(defaults(el.value),el.value)))
for(const k of ['orig','after'])on(k,()=>{mode=k;showPreview(false)})
function setZoom(v){
  zoom=Math.min(180,Math.max(70,v));$('page').style.setProperty('--z',zoom/100)
  $('ratio').textContent=zoom+'%'
  $('less').disabled=zoom===70;$('more').disabled=zoom===180
  const vp=$('page').parentElement
  vp.scrollLeft=(vp.scrollWidth-vp.clientWidth)/2
}
on('less',()=>setZoom(zoom-10));on('more',()=>setZoom(zoom+10));on('ratio',()=>setZoom(100))
const scrollToProof=()=>$('proof').scrollIntoView({behavior:'smooth',block:'center'})
on('mobilePreview',scrollToProof)
function movePreview(into,full){
  const vp=$('page').parentElement, offset=vp.scrollTop/(vp.scrollHeight||1)
  into.append($('proof'))
  const title=full?t('退出放大预览','Exit expanded preview'):t('放大预览','Expand preview')
  $('expand').title=title;$('expand').setAttribute('aria-label',title)
  $('expand').replaceChildren(icon(full?'X':'Maximize'))
  setZoom(zoom);vp.scrollTop=vp.scrollHeight*offset
  $('expand').focus({preventScroll:true})
}
on('expand',()=>{
  if($('large').open)return $('large').close()
  $('large').showModal();movePreview($('large'),true)
})
$('large').addEventListener('close',()=>movePreview($('workspace'),false))
function home(e){e.preventDefault();window.scrollTo({top:0,behavior:'smooth'})}
on('home',home);on('studio',home)
const modal=$('modal')
const close=()=>modal.close()
on('close',close)
for(const d of [modal,$('large')])d.addEventListener('click',e=>{
  if(e.target!==d)return
  const b=d.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()
})
function open(title,content,buttons=[]){
  $('dialogTitle').innerHTML=title
  $('dialogBody').innerHTML=content
  $('dialogBody').scrollTop=0
  $('actions').replaceChildren()
  for(const [title,action,style='primary',symbol] of buttons){
    const b=document.createElement('button')
    b.className=style;label(b,title,symbol)
    b.onclick=action
    $('actions').append(b)
  }
  draw(modal)
  if(!modal.open)modal.showModal()
}
function options(){
  const conf={...opts}
  const render=()=>{
    const notice=journal==='lic'?b('期刊要求 12 磅、全文双倍行距、Letter 纸和 1 英寸页边距。西文字体与缩进是工具默认值。','The journal specifies 12 pt, double spacing, Letter paper and one-inch margins. The Latin font and indent are tool defaults.'):b('公开指南要求双倍行距、尾注和参考文献另起页。字号、字体和缩进是工具默认值。请在 Word 中确认尾注分页。','Double-space the article. Start endnotes and references on separate pages. Font, size and indent are tool defaults. Check endnote pagination in Word.')
    open(b('排版设置','Formatting settings'),'<div class="form"><p class="muted">'+names[journal]+' · '+b('切换期刊会载入该刊默认设置。','Changing journals resets these settings.')+'</p><div id="fields"></div><div class="checks" id="checks"></div><div class="callout">'+notice+'</div></div>',[
      [b('恢复默认','Reset'),()=>{Object.assign(conf,defaults(journal));render()},'plain'],
      [b('取消','Cancel'),close,'second'],[b('应用设置','Apply'),()=>{close();change(conf)}]
    ])
    for(const [k,name,values] of [
      ['font',b('西文字体','Latin font'),[['',t('保留原字体','Original')],...['Times New Roman','Arial','Calibri','Georgia','Cambria'].map(f=>[f,f])]],
      ['pt',b('字号','Font size'),[[0,t('保留原字号','Original')],...[10,10.5,11,12,13,14,16].map(v=>[v,v+' pt'])]],
      ['spacing',b('行距','Line spacing'),[0,1,1.5,2].map(v=>[v,t(lineText[v],lineEn[v])])],
      ['notes',b('注释位置','Notes'),[['',t('原位置','Original')],['footnote',t('脚注','Footnotes')],['endnote',t('尾注','Endnotes')]]]
    ]){
      const lab=document.createElement('label'),select=document.createElement('select')
      for(const [v,txt] of values)select.add(new Option(txt,String(v)))
      select.value=String(conf[k])
      select.onchange=()=>{conf[k]=values[select.selectedIndex][0]}
      lab.innerHTML=name;lab.append(select);$('fields').append(lab)
    }
    for(const [k,name] of [['page',b('使用 Letter 纸，四边 1 英寸页边距','Use Letter paper with one-inch margins')],['center',b('居中显示带“标题”样式的论文题目','Center paragraphs with the Word Title style')],['hanging',b('参考文献悬挂缩进 0.5 英寸','Apply a half-inch hanging indent to references')],['newPage',b('参考文献标题另起一页','Start the references section on a new page')]]){
      const lab=document.createElement('label'),check=document.createElement('input')
      check.type='checkbox';check.checked=conf[k];check.onchange=()=>{conf[k]=check.checked}
      lab.innerHTML=name;lab.prepend(check);$('checks').append(lab)
    }
  }
  render()
}
on('options',options)
const back=b('返回工作台','Back to workspace')
function guide(j){
  const selected=j===journal
  open(b('期刊规范','Journal guides'),'<div class="guideTabs"><button id="licTab" aria-pressed="'+(j==='lic')+'">Late Imperial China</button><button id="mcTab" aria-pressed="'+(j==='mc')+'">Modern China</button></div>'+copy[j]+
    '<p class="muted" style="margin-top:12px">'+b('独立试用工具，未获期刊背书。请以最新官方指南为准。','This independent tool has no journal endorsement. Check the latest official guidelines.')+'</p>',
    [[selected?back:b('选用此期刊','Use this journal'),()=>{close();if(!selected)change(defaults(j),j)}]])
  on('licTab',()=>guide('lic'));on('mcTab',()=>guide('mc'))
}
for(const id of ['rules','guides'])on(id,()=>guide(journal))
on('help',()=>open(b('使用帮助','Help'),copy.help,[[b('知道了','Got it'),close]]))
for(const id of ['privacy','about'])on(id,()=>open(b('关于与隐私','About & privacy'),copy.privacy,[[back,close]]))
on('credits',()=>{open(b('开源许可','Third-party licenses'),'<pre id="notices"></pre>');$('notices').textContent=licenses})
function download(){
  const blob=new Blob([output.bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  const base=source===demo&&$('language').value!=='zh'?'Sample':input.name.replace(/\.docx$/i,'')
  link.download=base+' - '+names[journal]+'.docx'
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  $('saved').hidden=false
}
function report(){
  const d=output.preview
  const issues=[]
  const warn=(zh,en)=>issues.push(b(zh,en))
  if(output.warning)warn(output.warning,englishError(output.warning))
  if(d.cut)warn('预览仅展示各区域前 400 段，下载副本包含全部段落。','The preview shows the first 400 paragraphs per area. The download includes all paragraphs.')
  if(!d.references)warn('未识别到参考文献段落。请检查文末标题或 Word 书目样式。','No reference entries detected. Check the heading or the Word Bibliography style.')
  if(journal==='lic'){
    if(d.ends&&!output.warning)warn('稿件仍含尾注，请核对期刊的脚注要求。','Endnotes remain. Check the footnote requirement.')
    if(d.words>15000)warn('估算词数超过 15,000。请在 Word 中计入注释和书目核对。','Estimated count exceeds 15,000 words. Check in Word, including notes and references.')
    if(d.hasHan)warn('注释或书目中检测到汉字，请核对译名和罗马化写法。','Chinese characters were found in notes or references. Check translations and romanization.')
    if(!opts.page||opts.pt!==12||opts.spacing!==2)warn('已自定义设置，请核对 12 磅、双倍行距、Letter 纸和四边 1 英寸页边距。','Check custom settings against 12 pt, double spacing, Letter paper and one-inch margins.')
    warn('请复核芝加哥第 18 版人文体例、匿名信息和 15,000 词上限。','Check Chicago 18 notes and bibliography style, anonymity and the 15,000-word limit.')
  }else{
    if(d.feet&&!output.warning)warn('稿件仍含脚注，请核对期刊的尾注要求。','Footnotes remain. Check the endnote requirement.')
    if(!opts.newPage||opts.spacing!==2)warn('请确认双倍行距及参考文献另起页。','Confirm double spacing and a separate page for references.')
    warn('请在 Word 中检查尾注、参考文献、表格和图表是否分别另起页，并按编辑部样式表核对引注。','In Word, check that endnotes, references, tables and charts start on separate pages. Verify citations against the editor’s style sheet.')
  }
  if(d.fields)warn('保留了文档中的域。更新页码、目录或文献管理器后，请再次核对显示和格式。','Word fields were preserved. Check formatting again after updating fields or refreshing citations.')
  if(d.objects&&journal==='lic')warn('存在图表或绘图对象，请在 Word 中检查位置。','Review table and figure placement in Word.')
  const summaryZh=[opts.font||'保留西文字体',settingsText(),opts.page?'Letter 纸，四边 1 英寸':'保留页面尺寸'].join(' · ')
  const summaryEn=[opts.font||'Original font',opts.pt?opts.pt+' pt':'Original size',lineEn[opts.spacing]+' spacing',opts.page?'Letter, 1″ margins':'Original page size'].join(' · ')
  let zh=summaryZh+'。',en=summaryEn+'.'
  if(output.converted){
    zh+='已将 '+output.converted+' 条注释转换为'+noteText[opts.notes]+'。'
    en+=' Converted '+output.converted+(output.converted===1?' note':' notes')+' to '+noteEn[opts.notes].toLowerCase()+'.'
  }
  if(opts.hanging&&d.references){
    zh+='参考文献使用悬挂缩进，自动编号段落除外。'
    en+=' Hanging indents applied to references except numbered lists.'
  }
  const chars=d.chars.toLocaleString(),noteChars=d.noteChars.toLocaleString()
  const verified=b('正文及书目 '+chars+' 字符，注释 '+noteChars+' 字符，逐项比对一致','Matched '+chars+' characters in the text and references, plus '+noteChars+' in the notes.')
  const counts=b('脚注 '+d.feet+' 条　尾注 '+d.ends+' 条　参考文献 '+d.references+' 段','Footnotes '+d.feet+'　Endnotes '+d.ends+'　Reference paragraphs '+d.references)
  const fileWarning=b('官网列明 .doc，下载的是 .docx。请用 Word 另存为 .doc 或向编辑部确认。','The journal requests .doc. This download is a .docx file. Use Save As in Word to create a .doc copy or confirm with the editors.')
  open(b('排版完成','Formatting complete'),'<div class="success"><i data-i="CheckCircle2"></i><div><strong>'+b('原文校验通过','Text verified')+'</strong><small>'+verified+'</small></div></div><h3>'+names[journal]+'</h3><p>'+b(zh,en)+'</p><p class="muted">'+counts+'</p><h3>'+b('投稿前请复核','Before submission')+'</h3><ul>'+issues.map(what=>'<li>'+what+'</li>').join('')+'</ul>'+(journal==='lic'?'<div class="warning">'+fileWarning+'</div>':'')+'<p class="muted" id="saved" hidden>'+b('已请求下载新副本，请查看浏览器下载列表。','Download requested. Check your browser’s downloads.')+'</p>',
    [[b('返回修改','Back'),close,'second'],[b('下载 Word 副本','Download Word copy'),download,'primary','Download']])
}
on('start',()=>{
  if(!input){
    open(b('选择要排版的文稿','Choose a manuscript'),'<p>'+b('上传 Word 论文，或先用示例稿体验 '+names[journal]+' 的排版效果。','Choose a Word file or use the sample to try the '+names[journal]+' format.')+'</p>',[
      [b('使用示例','Use sample'),()=>{useDemo();report()},'second','FileText'],[b('上传论文','Choose file'),()=>{close();pick()},'primary','Upload']])
    return
  }
  mode='after';showPreview(false);report()
})
