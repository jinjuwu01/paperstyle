import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
const path=s=>'src/'+s
const font=(f)=>read('node_modules/@fontsource-variable/'+f+'/files/'+f+'-latin-wght-normal.woff2','base64')
write(path('licenses.txt'),['fflate','lucide','@fontsource-variable/source-serif-4','@fontsource-variable/inter'].map(n=>n+'\n'+read('node_modules/'+n+'/LICENSE','utf8')).join('\n\n'))
const js=(await build({entryPoints:[path('app.js')],bundle:true,write:false,minify:true,target:'es2021',loader:{'.docx':'binary','.txt':'text'}})).outputFiles[0].text.trim().replaceAll('</script','<\\/script')
const hash=createHash('sha256').update(js).digest('base64')
const css=read(path('style.css'),'utf8').replace('__SOURCE__',font('source-serif-4')).replace('__INTER__',font('inter'))
const translated=css+'\n'+read(path('languages.css'),'utf8')
const content=read(path('index.html'),'utf8').replace('__MARK__',read(path('mark.svg'),'utf8')).replace('__ICON__',read(path('mark.svg'),'base64')).replace('__LIC__',read(path('lic.svg'),'utf8')).replace('__MC__',read(path('mc.svg'),'utf8')).replace('__CSS__',()=>translated).replace('__HASH__',hash).replace('__JS__',()=>js)
mkdirSync('docs',{recursive:true})
write('docs/index.html',content.replace('__LAND__','./landscape.png'))
write('docs/landscape.png',read('public/landscape.png'))
write('docs/.nojekyll','')
write('docs/PaperStyle.html',content.replace('__LAND__','data:image/png;base64,'+read('public/landscape.png','base64')))
console.log('Built web and offline releases.')
