import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { copyFile,readFile,writeFile,mkdir } from 'node:fs/promises'

// Inline graphics, fonts, and cheer audio for a single offline-playable game.
async function bundle(path,loader) {
  const output=await build({entryPoints:[path],bundle:true,minify:true,write:false,loader,target:'es2022'})
  return output.outputFiles[0].text
}
const [html,css,js,...licenses]=await Promise.all([
  readFile('src/index.html','utf8'),
  bundle('src/styles.css',{'.woff2':'dataurl'}),
  bundle('src/main.js',{'.mp3':'dataurl'}),
  ...['barlow','barlow-condensed','nunito-sans'].map(name=>readFile('node_modules/@fontsource/'+name+'/LICENSE','utf8')),
])
// Never ship the source launcher inside the file it redirects to.
const entry=/<script id="gameEntry">[\s\S]*?<\/script>/
if (!entry.test(html)) throw new Error('Missing game entry in src/index.html')
const result=html.replace('<link rel="stylesheet" href="./styles.css">',()=>'<style>'+css+'</style>')
  .replace(entry,()=>'<script>'+js.replaceAll('</script','<\\/script')+'</script>')
  .replace('</html>',()=>'<!-- Embedded font licenses\n'+licenses.join('\n')+'\n-->\n</html>')
await mkdir('dist',{recursive:true})
await writeFile('dist/index.html',result)
console.log('Built dist/index.html ('+Math.round(Buffer.byteLength(result)/1024)+' KiB)')

// Sharing clients fetch these images separately. Gameplay stays self-contained.
const images=['hoopin-share.jpg','apple-touch-icon.png']
for (const image of images) await copyFile('src/'+image,'dist/'+image)
if (process.argv.includes('--dreamhost')) {
  execFileSync('zip',['-9','-X','-FS','../Hoopin-DreamHost.zip','index.html',...images],
    {cwd:'dist',stdio:'inherit'})
}
