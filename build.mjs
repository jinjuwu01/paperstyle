import {readFileSync as read,writeFileSync as write,mkdirSync,rmSync} from 'node:fs'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
const path=s=>'src/'+s
const font=(pkg,file)=>read('node_modules/@fontsource-variable/'+pkg+'/files/'+file,'base64')
write(path('licenses.txt'),['fflate','lucide','@fontsource-variable/source-serif-4','@fontsource-variable/source-sans-3'].map(n=>n+'\n'+read('node_modules/'+n+'/LICENSE','utf8')).join('\n\n'))
const js=(await build({entryPoints:[path('app.js')],bundle:true,write:false,minify:true,target:'es2022',loader:{'.docx':'binary','.txt':'text'}})).outputFiles[0].text.trim().replaceAll('</script','<\\/script')
const hash=createHash('sha256').update(js).digest('base64')
const css=read(path('style.css'),'utf8')
  .replace('__SERIF__',font('source-serif-4','source-serif-4-latin-opsz-normal.woff2'))
  .replace('__SERIF_ITALIC__',font('source-serif-4','source-serif-4-latin-wght-italic.woff2'))
  .replace('__SANS__',font('source-sans-3','source-sans-3-latin-wght-normal.woff2'))
const content=read(path('index.html'),'utf8').replace('__MARK__',read(path('mark.svg'),'utf8')).replace('__ICON__',read(path('mark.svg'),'base64')).replace('__CSS__',()=>css).replace('__HASH__',hash).replace('__JS__',()=>js)
mkdirSync('docs',{recursive:true})
rmSync('docs/landscape.png',{force:true})
write('docs/index.html',content)
write('docs/.nojekyll','')
write('docs/PaperStyle.html',content)
console.log('Built web and offline releases.')
