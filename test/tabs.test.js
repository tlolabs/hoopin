import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { JSDOM, VirtualConsole } from 'jsdom'

const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8')
const key='hoopin-match-v1'

// Share one origin's storage, but deliver events separately to model a suspended tab.
function tab(t,storage) {
  const errors=[]
  const {window:w}=new JSDOM(html,{
    url:'https://hoopin.invalid/',runScripts:'dangerously',pretendToBeVisual:true,
    virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.message)),
    beforeParse(w) {
      if(storage) Object.defineProperty(w,'localStorage',{value:storage})
      w.requestAnimationFrame=()=>0
      w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
      w.HTMLDialogElement.prototype.close=function(){this.open=false}
    },
  })
  t.after(()=>{w.close();assert.deepEqual(errors,[])})
  return w
}

function rolled(t) {
  const old=tab(t)
  old.document.getElementById('startGame').click()
  const storage=old.localStorage
  const latest=tab(t,storage)
  const oldValue=storage.getItem(key)
  latest.Math.random=()=>0
  latest.document.getElementById('action').click()
  const newValue=storage.getItem(key)
  const game=JSON.parse(newValue).game
  assert.equal(game.phase,'move')
  assert.deepEqual(game.dice,[1,1])
  old.Math.random=()=>.99
  return {old,storage,oldValue,newValue,game}
}

for(const id of ['sound','action']) {
  test('a stale '+id+' click before the storage event cannot overwrite a newer roll',t=>{
    const {old,storage,game}=rolled(t)
    old.document.getElementById(id).click()
    assert.deepEqual(JSON.parse(storage.getItem(key)).game,game)
    assert.ok(old.document.getElementById('reloadMatch'))
  })
}

test('a storage event blocks the stale tab until reloading the latest match',t=>{
  const {old,storage,oldValue,newValue,game}=rolled(t)
  old.dispatchEvent(new old.StorageEvent('storage',{key,storageArea:storage,oldValue,newValue}))
  assert.ok(old.document.querySelector('dialog[open] #reloadMatch'))
  old.document.getElementById('action').click()
  assert.deepEqual(JSON.parse(storage.getItem(key)).game,game)
  const resumed=tab(t,storage)
  assert.equal(resumed.document.querySelector('dialog[open] #reloadMatch'),null)
  resumed.dispatchEvent(new resumed.KeyboardEvent('keydown',{key:'ArrowUp'}))
  const moved=JSON.parse(storage.getItem(key)).game
  assert.deepEqual(moved.dice,game.dice)
  assert.equal(moved.path.length,game.path.length+1)
})
