import {copyFileSync, mkdirSync, readFileSync, renameSync, writeFileSync, readdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {godot,ensureImported,run} from './godot.js'

const text = file => readFileSync(file,'utf8')
const dataURL = (file,type) => 'data:' + type + ';base64,' + readFileSync(file).toString('base64')
const fill = (template, content) => template.replace(/\{\{([A-Z]+)\}\}/g, (_, key) => {
  if (!(key in content)) throw Error('Missing template property ' + key)
  return content[key]
})
const requireOnce = (script, before, after) => {
  const parts = script.split(before)
  if (parts.length !== 2) throw Error('Incompatible Godot web template at ' + before)
  return parts.join(after)
}

for (const dir of ['build/export','dist/web','src']) mkdirSync(dir,{recursive:true})
ensureImported()
godot(['--script','tests/licenses.gd'],{quiet:true})
console.log('Exporting the Web release')
godot(['--export-release','Web','../build/export/hoopin.html'],{quiet:true})
const raw = 'build/export/'
const page = text(raw+'hoopin.html')
if (!page.includes('const GODOT_THREADS_ENABLED = false;')) throw Error('Expected a single-thread Godot Web export')
const config = JSON.parse(page.match(/^const GODOT_CONFIG = (.+);$/m)[1])
if (config.executable !== 'hoopin') throw Error('Unexpected Godot executable name')

// Route only the three file requests made by Godot. Never replace the global
// fetch function. All other engine code comes directly from its release export.
let engine = requireOnce(text(raw+'hoopin.js'),'return fetch(file).then(function (response) {',
  'return window.HoopinAssets.load(file).then(function (response) {')
const worklets = {}
for (const name of ['audio.worklet.js','audio.position.worklet.js']) {
  worklets[name] = text(raw+'hoopin.'+name)
  engine = requireOnce(engine,'return `${loadPath}.'+name+'`;',
    'return window.HoopinAssets.worklet("'+name+'");')
}
if (/<\/script/i.test(engine)) throw Error('Godot script is unsafe to embed')
writeFileSync('dist/web/hoopin.js',engine)

const assets = ['apple-touch-icon.png','favicon.png','favicon.ico','hoopin-share.jpg']
const webFiles = ['index.html','hoopin.js','licences.txt','favicon.svg',...assets]
for (const dir of ['dist/','dist/web/']) {
  for (const file of assets) copyFileSync('web/'+file,dir+file)
  copyFileSync('assets/favicon.svg',dir+'favicon.svg')
  copyFileSync('build/licences.txt',dir+'licences.txt')
}
const manifest = {}
const inline = {}
let payload = ''
for (const name of ['hoopin.wasm','hoopin.pck']) {
  const bytes = readFileSync(raw+name)
  if (bytes.length !== config.fileSizes[name]) throw Error('Incorrect export size for '+name)
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0,12)
  const gz = gzipSync(bytes, {level:9})
  manifest[name] = name+'.gz?v='+hash
  webFiles.push(name+'.gz')
  writeFileSync('dist/web/'+name+'.gz', gz)
  inline[name] = 'embedded-'+name
  payload += '<script type="application/octet-stream" id="'+inline[name]+'">'+gz.toString('base64')+'</script>\n'
}

function header(base, embedded=false) {
  const icons = [
    ['icon','favicon.ico','image/x-icon',''],
    ['icon','favicon.png','image/png','64x64'],
    ['icon','favicon.svg','image/svg+xml','any'],
    ['apple-touch-icon','apple-touch-icon.png','image/png','180x180']
  ].map(([rel,file,type,sizes]) => {
    const src = embedded ? dataURL('dist/'+file,type) : base+file+'?v=2'
    return '<link rel="'+rel+'" type="'+type+'" '+(sizes ? 'sizes="'+sizes+'" ' : '')+'href="'+src+'">'
  })
  return fill(text('web/head.html'),{ICONS:icons.join('\n  ')}).trimEnd()
}

for (const embedded of [false,true]) {
  const sources = {embedded,files:embedded ? inline : manifest,worklets}
  const json = JSON.stringify(sources).replaceAll('<','\\u003c')
  const html = fill(text('web/index.html'),{
    HEAD:header('./',embedded),
    LOGO:dataURL('assets/wordmark.svg','image/svg+xml'),
    LICENCES:embedded ? dataURL('build/licences.txt','text/plain') : 'licences.txt',
    BRIDGE:text('web/bridge.js'),
    START:fill(text('web/start.js'),{CONFIG:JSON.stringify(config)}),
    PAYLOAD:'<script type="application/json" id="sources">'+json+'</script>\n'+(embedded ? payload : ''),
    ENGINE:embedded ? '<script>'+engine+'</script>' : '<script src="./hoopin.js?v=2"></script>'
  })
  const file = embedded ? 'dist/index.html' : 'dist/web/index.html'
  writeFileSync(file,html)
  console.log(file+' · '+Math.round(Buffer.byteLength(html)/1024)+' KiB')
}

for (const [file,base] of [['index.html','./dist/'],['src/index.html','../dist/']]) {
  writeFileSync(file,'<!doctype html>\n<html lang="en">\n<head>\n'+header(base)+'\n'+
    '  <meta http-equiv="refresh" content="0; url='+base+'index.html">\n'+
    '  <style>body{margin:0;display:grid;place-items:center;min-height:100vh;background:#070d2d;font:bold 1.25rem system-ui}a{color:#ffda38}</style>\n'+
    '</head>\n<body><a href="'+base+'index.html">Play Hoopin’ v2</a></body>\n</html>\n')
}

function archive(name,cwd,files) {
  // Write a fresh archive, so an earlier release cannot leave stale entries.
  const output = resolve('build/'+name+'-'+process.pid+'.zip')
  run('zip',['-q','-X','-9',output,...files],{cwd})
  run('unzip',['-tq',output])
  renameSync(output,name+'.zip')
}

if (process.argv.includes('--package')) {
  archive('Hoopin-DreamHost','dist/web',webFiles)
  const files = readdirSync('godot',{recursive:true,withFileTypes:true})
    .filter(item => item.isFile())
    .map(item => item.parentPath.replace(/^godot\/?/,'')+'/'+item.name)
    .map(s => s.replace(/^\//,''))
    .filter(s => !/(^|\/)\.|^tests\/(oracle|licenses)\.gd/.test(s)).sort()
  archive('Hoopin-v2-Godot','godot',files)
}
