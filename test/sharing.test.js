import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadImage} from '@napi-rs/canvas'
import {JSDOM} from 'jsdom'

const site='https://hoopin.tlolabs.com/'
const read=file=>readFileSync(new URL('../'+file, import.meta.url))

// A preview fetcher sees the initial HTML without running JS or following
// the launcher's meta refresh. Both entry points must describe the same card.
test('Hoopin’ advertises its hosted card in the static head of every entry point',t=>{
  for (const file of ['index.html','src/index.html','dist/index.html']) {
    const html=read(file)
    assert.ok(html.length<1_000_000,file)
    const {window}=new JSDOM(html.toString(),{url:site})
    t.after(()=>window.close())
    const {head,title}=window.document
    const og=key=>head.querySelector('meta[property="og:'+key+'"]')?.content
    assert.equal(title,'Hoopin’ · Basketball Board Game')
    assert.equal(og('title'),title)
    assert.equal(og('type'),'website')
    assert.equal(og('url'),site)
    assert.equal(head.querySelector('link[rel="canonical"]').href,site)
    assert.match(og('description'),/2–10/)
    assert.equal(og('description'),head.querySelector('meta[name="description"]').content)
    assert.equal(og('image'),site+'hoopin-share.jpg')
    assert.equal(og('image:type'),'image/jpeg')
    assert.equal(og('image:width'),'1200')
    assert.equal(og('image:height'),'630')
    assert.match(og('image:alt'),/basketball/i)
    const icon=head.querySelector('link[rel="apple-touch-icon"]')
    assert.equal(icon.getAttribute('sizes'),'180x180')
    assert.equal(icon.href,site+(file==='index.html'?'dist/':'')+'apple-touch-icon.png')
  }
})

test('the build ships a decodable card and icon at the advertised sizes',async()=>{
  for (const [file,w,h] of [['hoopin-share.jpg',1200,630],['apple-touch-icon.png',180,180]]) {
    const data=read('dist/'+file)
    assert.deepEqual(data,read('src/'+file))
    const image=await loadImage(data)
    assert.equal(image.width,w)
    assert.equal(image.height,h)
  }
})
