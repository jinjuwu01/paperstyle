// Write citation corrections into note paragraphs as Word tracked changes.
//
// Every change is an insertion (w:ins), a deletion (w:del) or a formatting
// change (w:rPrChange). Rejecting all of them in Word restores the original
// text exactly; the engine checks that before it offers the download.

const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const XML='http://www.w3.org/XML/1998/namespace'
const attr=(e,k='val')=>e?.getAttributeNS(W,k)
const child=(e,k)=>e&&Array.from(e.children).find(c=>c.namespaceURI===W&&c.localName===k)
const make=(doc,name,values={})=>{
  const e=doc.createElementNS(W,'w:'+name)
  for(const [k,v] of Object.entries(values))e.setAttributeNS(W,'w:'+k,String(v))
  return e
}
const RPR='rStyle rFonts b bCs i iCs caps smallCaps strike dstrike outline shadow emboss imprint noProof snapToGrid vanish webHidden color spacing w kern position sz szCs highlight u effect bdr shd fitText vertAlign rtl cs em lang eastAsianLayout specVanish oMath rPrChange'.split(' ')

// A note paragraph as text, an italic flag and the source run for every character.
// Returns null when the paragraph holds anything besides plain text runs.
export function readParagraph(p,italicOf){
  let text='',ref=null
  const italic=[],runs=[]
  for(const n of p.children){
    if(n.namespaceURI!==W)return null
    if(n.localName==='pPr'||n.localName==='proofErr')continue
    if(n.localName!=='r')return null
    for(const k of n.children){
      if(k.namespaceURI!==W)return null
      const name=k.localName
      if(name==='rPr'||name==='lastRenderedPageBreak')continue
      if(name==='footnoteRef'||name==='endnoteRef'){
        if(text||ref)return null
        ref=n
        continue
      }
      let t
      if(name==='t')t=k.textContent
      else if(name==='tab')t='\t'
      else if(name==='br'&&!attr(k,'type'))t='\n'
      else return null
      if(n===ref)return null
      const it=italicOf(n)
      for(let i=0;i<t.length;i++){runs.push(n);italic.push(it)}
      text+=t
    }
  }
  return text.trim()?{text,italic,runs,ref}:null
}

// Token-level longest common subsequence, returned as character ranges.
const tokenize=s=>s.match(/[\p{L}\p{N}]+|\s+|[\s\S]/gu)||[]
function diff(a,b){
  const x=tokenize(a),y=tokenize(b)
  const ops=[]
  const push=(op,la,lb)=>{
    if(!la&&!lb)return
    const last=ops.at(-1)
    if(last&&last.op===op){last.a1+=la;last.b1+=lb;return}
    const a0=last?last.a1:0,b0=last?last.b1:0
    ops.push({op,a0,a1:a0+la,b0,b1:b0+lb})
  }
  const len=t=>t.reduce((s,w)=>s+w.length,0)
  // Matching tokens at both ends need no table; the rest is compared with a
  // longest-common-subsequence table, or replaced whole if it is very long.
  let head=0,tail=0
  while(head<x.length&&head<y.length&&x[head]===y[head])head++
  while(tail<x.length-head&&tail<y.length-head&&x[x.length-1-tail]===y[y.length-1-tail])tail++
  push('eq',len(x.slice(0,head)),len(y.slice(0,head)))
  const xs=x.slice(head,x.length-tail),ys=y.slice(head,y.length-tail)
  const n=xs.length,m=ys.length
  if(n*m>400000){push('del',len(xs),0);push('ins',0,len(ys))}
  else{
    const dp=Array.from({length:n+1},()=>new Uint16Array(m+1))
    for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)dp[i][j]=xs[i]===ys[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1])
    let i=0,j=0
    while(i<n||j<m){
      if(i<n&&j<m&&xs[i]===ys[j]){push('eq',xs[i].length,ys[j].length);i++;j++}
      else if(j<m&&(i===n||dp[i][j+1]>dp[i+1][j])){push('ins',0,ys[j].length);j++}
      else{push('del',xs[i].length,0);i++}
    }
  }
  push('eq',len(x.slice(x.length-tail)),len(y.slice(y.length-tail)))
  // Show a deletion before the insertion that replaces it.
  for(let k=0;k+1<ops.length;k++){
    const [p,q]=[ops[k],ops[k+1]]
    if(p.op==='ins'&&q.op==='del'){
      ops[k]={op:'del',a0:p.a0,a1:q.a1,b0:p.b0,b1:p.b0}
      ops[k+1]={op:'ins',a0:q.a1,a1:q.a1,b0:p.b0,b1:q.b1}
    }
  }
  return ops
}
function setProp(rPr,name,values){
  let e=child(rPr,name)
  if(!e){
    e=make(rPr.ownerDocument,name)
    const after=[...rPr.children].find(c=>RPR.indexOf(c.localName)>RPR.indexOf(name))
    rPr.insertBefore(e,after||null)
  }
  for(const [k,v] of Object.entries(values))if(v==null)e.removeAttributeNS(W,k);else e.setAttributeNS(W,'w:'+k,String(v))
}
function shell(run){
  const r=make(run.ownerDocument,'r')
  for(const a of run.attributes)r.setAttributeNode(a.cloneNode())
  const rPr=child(run,'rPr')
  if(rPr){
    const copy=rPr.cloneNode(true)
    child(copy,'rPrChange')?.remove()
    r.append(copy)
  }
  return r
}
function ensureRPr(r){
  let rPr=child(r,'rPr')
  if(!rPr){rPr=make(r.ownerDocument,'rPr');r.prepend(rPr)}
  return rPr
}
function put(r,text,kind){
  const doc=r.ownerDocument
  for(const part of text.split(/([\t\n])/)){
    if(!part)continue
    if(part==='\t')r.append(make(doc,'tab'))
    else if(part==='\n')r.append(make(doc,'br'))
    else{
      const t=make(doc,kind)
      t.setAttributeNS(XML,'xml:space','preserve')
      t.textContent=part
      r.append(t)
    }
  }
}

// Replace the paragraph's text with target spans [{t, i}], tracking every change.
// ctx: {mark() -> {id, author, date}}. Returns the number of tracked changes.
export function writeParagraph(p,model,target,ctx){
  const want=[],wantItalic=[]
  for(const s of target)for(let k=0;k<s.t.length;k++){want.push(s.t[k]);wantItalic.push(s.i)}
  const goal=want.join('')
  const ops=diff(model.text,goal)
  for(const n of [...p.children])if(n.localName!=='pPr'&&n!==model.ref)n.remove()
  const doc=p.ownerDocument
  let changes=0
  for(const o of ops){
    if(o.op==='eq'){
      for(let k=o.a0;k<o.a1;){
        const run=model.runs[k],it=wantItalic[o.b0+k-o.a0]
        let e=k
        while(e<o.a1&&model.runs[e]===run&&wantItalic[o.b0+e-o.a0]===it&&model.italic[e]===model.italic[k])e++
        const r=shell(run),text=model.text.slice(k,e)
        if(it!==model.italic[k]){
          const rPr=ensureRPr(r),before=rPr.cloneNode(true)
          setProp(rPr,'i',it?{val:null}:{val:0})
          const change=make(doc,'rPrChange',ctx.mark())
          const old=make(doc,'rPr')
          old.append(...before.childNodes)
          change.append(old)
          rPr.append(change)
          changes++
        }
        put(r,text,'t')
        p.append(r)
        k=e
      }
    }else if(o.op==='del'){
      const del=make(doc,'del',ctx.mark())
      for(let k=o.a0;k<o.a1;){
        const run=model.runs[k]
        let e=k
        while(e<o.a1&&model.runs[e]===run)e++
        const r=shell(run)
        put(r,model.text.slice(k,e),'delText')
        del.append(r)
        k=e
      }
      p.append(del)
      changes++
    }else{
      const at=Math.min(Math.max(o.a0-1,0),model.runs.length-1)
      const base=model.runs[at],baseItalic=model.italic[at]
      const ins=make(doc,'ins',ctx.mark())
      for(let k=o.b0;k<o.b1;){
        const it=wantItalic[k]
        let e=k
        while(e<o.b1&&wantItalic[e]===it)e++
        const r=shell(base)
        if(it!==baseItalic)setProp(ensureRPr(r),'i',it?{val:null}:{val:0})
        put(r,goal.slice(k,e),'t')
        ins.append(r)
        k=e
      }
      p.append(ins)
      changes++
    }
  }
  return changes
}

// Views used to verify the result.
function rename(e,name){
  const n=make(e.ownerDocument,name)
  for(const a of e.attributes)n.setAttributeNode(a.cloneNode())
  n.append(...e.childNodes)
  e.replaceWith(n)
}
export function rejectAll(doc){
  for(const e of [...doc.getElementsByTagNameNS(W,'ins')])e.remove()
  for(const e of [...doc.getElementsByTagNameNS(W,'del')]){
    if(e.parentElement?.localName==='rPr'){e.remove();continue}
    for(const t of [...e.getElementsByTagNameNS(W,'delText')])rename(t,'t')
    for(const t of [...e.getElementsByTagNameNS(W,'delInstrText')])rename(t,'instrText')
    e.replaceWith(...e.childNodes)
  }
  for(const c of [...doc.getElementsByTagNameNS(W,'rPrChange')]){
    const old=child(c,'rPr')
    c.parentElement.replaceChildren(...(old?[...old.childNodes]:[]))
  }
  return doc
}
export function acceptAll(doc){
  for(const e of [...doc.getElementsByTagNameNS(W,'del')])e.remove()
  for(const e of [...doc.getElementsByTagNameNS(W,'ins')])e.replaceWith(...e.childNodes)
  for(const c of [...doc.getElementsByTagNameNS(W,'rPrChange')])c.remove()
  return doc
}
// The paragraph style, then each character with the run properties that the
// engine's text fingerprint compares, independent of how runs are split.
// Layout properties (fonts, sizes, spacing) are set by the formatter and are
// not part of the text.
const P_KEYS=['pStyle'],R_KEYS=['rStyle','b','i','bCs','iCs','u','highlight','strike','vertAlign']
const props=(e,keys)=>keys.map(k=>{
  const c=child(e,k)
  return c?k+JSON.stringify([...c.attributes].map(a=>[a.namespaceURI,a.localName,a.value]).sort()):''
}).join('|')
export function canonical(p){
  const out=[props(child(p,'pPr'),P_KEYS)]
  for(const r of p.getElementsByTagNameNS(W,'r')){
    const flags=props(child(r,'rPr'),R_KEYS)
    for(const n of r.children){
      if(n.localName==='t'||n.localName==='delText')for(const ch of n.textContent)out.push(ch+'\u0001'+flags)
      else if(n.localName!=='rPr'&&n.localName!=='lastRenderedPageBreak')out.push(n.localName.replace(/^(foot|end)noteRef/,'noteRef')+JSON.stringify([...n.attributes].map(a=>[a.namespaceURI,a.localName,a.value]).sort())+'\u0001'+flags)
    }
  }
  return out.join('\u0002')
}
export function plainText(p){
  return [...p.getElementsByTagNameNS(W,'r')].map(r=>[...r.children].map(n=>n.localName==='t'?n.textContent:n.localName==='tab'?'\t':n.localName==='br'?'\n':'').join('')).join('')
}
