// Exercise the real exported engine's WebAssembly initialization and preloader
// directly in Node. No browser, graphics context, server or network required.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createContext,runInContext} from 'node:vm'
import {loadImage} from '@napi-rs/canvas'

const text = name => readFileSync(name,'utf8')
const engine = text('dist/web/hoopin.js')
const bytes = new Map(['hoopin.wasm','hoopin.pck'].map(name => [name, readFileSync('build/export/'+name)]))
for (const [name,raw] of bytes) assert.ok(gunzipSync(readFileSync('dist/web/'+name+'.gz')).equals(raw))
assert.equal(WebAssembly.validate(bytes.get('hoopin.wasm')),true)
assert.equal(bytes.get('hoopin.pck').toString('ascii',0,4),'GDPC')
assert.match(text('dist/web/licences.txt'), /Godot Engine contributors/)
assert.match(text('dist/web/licences.txt'), /SIL OPEN FONT LICENSE/)
for (const [name,w,h] of [['hoopin-share.jpg',1200,630],['favicon.png',64,64],['apple-touch-icon.png',180,180]]) {
  const image = await loadImage(readFileSync('dist/web/'+name))
  assert.equal(image.width,w)
  assert.equal(image.height,h)
}
const icons = readFileSync('dist/web/favicon.ico')
assert.equal(icons.readUInt16LE(4),4)
for (const size of [16,32,48,64]) {
  const offset = 6+size-16
  const start = icons.readUInt32LE(offset+12)
  const entry = icons.subarray(start,start+icons.readUInt32LE(offset+8))
  const image = await loadImage(entry)
  assert.equal(image.width,size)
  assert.equal(image.height,size)
}

function meta(html) {
  const head = html.slice(0,html.indexOf('</head>'))
  assert.match(head,/<title>Hoopin’ v2/)
  assert.match(head,/rel="canonical" href="https:\/\/hoopin\.tlolabs\.com\/"/)
  assert.match(head,/og:image" content="https:\/\/hoopin\.tlolabs\.com\/hoopin-share.jpg\?v=2"/)
  assert.match(head,/name="twitter:card" content="summary_large_image"/)
  assert.match(head,/rel="apple-touch-icon"/)
  assert.match(head,/rel="icon" type="image\/svg\+xml"/)
  assert.equal(head.includes('{{'),false)
}
for (const file of ['index.html','src/index.html']) {
  const launcher = text(file)
  meta(launcher)
  assert.match(launcher,/http-equiv="refresh"[^>]+dist\/index.html/)
}

function harness(embedded,autodecode=false) {
  const html = text(embedded ? 'dist/index.html' : 'dist/web/index.html')
  meta(html)
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)]
  const sources = {}
  const events = {}
  const executed = []
  const store = new Map()
  const calls = []
  const env = {
    TextDecoder,TextEncoder,URL,Response,Blob,Uint8Array,Uint32Array,ArrayBuffer,
    DecompressionStream,ReadableStream,WebAssembly,console,performance,crypto,atob,btoa,
    setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask,
    requestAnimationFrame:()=>0,
    addEventListener(key,fn) { events[key]=fn },
    navigator:{languages:['en-US'],userAgent:'Node'},
    document:{getElementById:id=>sources[id], addEventListener(key,fn) { events[key]=fn }},
    location:{href:embedded ? 'file:///index.html' : 'https://example.test/'},
    matchMedia:()=>({matches:true}),
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
    async fetch(file) {
      calls.push(file)
      assert.ok(!embedded,'offline game requested '+file)
      assert.match(file,/^hoopin\.(wasm|pck)\.gz\?v=[a-f0-9]+$/)
      const buffer = readFileSync('dist/web/'+file.split('?')[0])
      return new Response(autodecode ? gunzipSync(buffer) : buffer)
    }
  }
  env.self = env.window = env
  const vm = createContext(env)
  for (const [,attrs,source] of scripts) {
    const id = attrs.match(/ id="(.+?)"/)?.[1]
    if (id) sources[id] = {textContent:source}
    else executed.push(attrs.includes('src="./hoopin.js') ? engine : source)
  }
  assert.equal(executed.length,3)
  assert.equal(executed[1],engine)
  runInContext(executed[0],vm,{filename:'bridge.js'})
  runInContext(executed[1],vm,{filename:'hoopin.js'})
  const config = JSON.parse(executed[2].match(/^    const config = (.+)$/m)[1])
  return {env,vm,store,calls,events,config,start:executed[2]}
}

for (const embedded of [true,false]) {
  const {env,vm,store,calls,events,config,start} = harness(embedded)
  const {HoopinStorage:storage,HoopinAssets:assets} = env
  assert.equal(storage.reduced(),true)
  store.set('hoopin-match-v1','original')
  assert.equal(storage.legacy(),'original')
  assert.equal(storage.read(),'')
  assert.equal(storage.write('','first'),'ok')
  assert.equal(storage.write('','stale'),'conflict')
  assert.equal(storage.read(),'first')
  assert.equal(storage.write('first','second'),'ok')
  assert.equal(storage.legacy(),'original')
  assert.equal(storage.wasHidden(),false)
  events.blur()
  assert.equal(storage.wasHidden(),true)
  assert.equal(storage.wasHidden(),false)
  assert.equal(storage.takeTouchCancel(),false)
  events.touchcancel()
  assert.equal(storage.takeTouchCancel(),true)
  assert.equal(storage.takeTouchCancel(),false)
  events.touchcancel()
  events.touchstart()
  assert.equal(storage.takeTouchCancel(),false)
  env.localStorage = null
  assert.equal(storage.read(),'')
  assert.equal(storage.write('','next'),'disabled')
  for (const [name,raw] of bytes) {
    const response = await assets.load(name)
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(raw))
    assert.equal(config.fileSizes[name],raw.length)
  }
  for (const name of ['audio.worklet.js','audio.position.worklet.js']) {
    const url = assets.worklet(name)
    assert.equal(url,assets.worklet(name))
    assert.equal(await (await fetch(url)).text(),text('build/export/hoopin.'+name))
    URL.revokeObjectURL(url)
  }
  assert.equal(calls.length,embedded?0:2)
  assert.equal(config.experimentalVK,true)
  const game = new env.Engine({...config,persistentPaths:[]})
  await Promise.all([game.init('hoopin'),game.preloadFile('hoopin.pck','hoopin.pck')])
  assert.equal(typeof game.rtenv.callMain,'function')
  assert.equal(calls.length,embedded?0:4)
  // Exercise the page's startup handler up to, but excluding, a graphics device.
  const elements = {}
  env.document.getElementById = id => elements[id] ??= {style:{},addEventListener(){},focus(){this.focused=true}}
  env.document.querySelectorAll = () => []
  env.document.createElement = () => ({getContext:()=>null})
  runInContext(start,vm,{filename:'start.js'})
  await new Promise(resolve => setImmediate(resolve))
  assert.match(elements.message.textContent,/WebGL2/)
  assert.equal(elements.retry.hidden,false)
  console.log('Verified '+(embedded?'offline':'hosted')+' assets, storage, WebGL error handling and Godot WASM initialization.')
}

const automatic = harness(false,true)
for (const [name,raw] of bytes) {
  const data = await automatic.env.HoopinAssets.load(name)
  assert.ok(Buffer.from(await data.arrayBuffer()).equals(raw))
}
