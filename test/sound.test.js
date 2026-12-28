import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { build } from 'esbuild'

// Use the same embedded MP3 as the game, with isolated device state per test.
const bundle = await build({
  entryPoints:['src/sound.js'], bundle:true, write:false, globalName:'sound',
  loader:{'.mp3':'dataurl'}, target:'es2022',
})
function load(AudioContext) {
  return runInNewContext(bundle.outputFiles[0].text+'\nsound', {window:{AudioContext}, AudioContext, atob})
}
function unavailable() { throw new Error('Audio device unavailable') }

test('missing or blocked Web Audio leaves controls usable and a later gesture can retry', async () => {
  await load(undefined).unlockSound()
  let attempts=0, decoded=false
  const sound=load(class {
    state='running'
    constructor() { if (++attempts===1) unavailable() }
    decodeAudioData() { decoded=true }
  })
  await sound.unlockSound()
  sound.hit()
  sound.cheer(.5)
  assert.equal(decoded,false)
  await sound.unlockSound()
  assert.equal(decoded,true)
})

test('failed decoding and resume do not block a later synthesized effect', async () => {
  for (const fail of [unavailable, async ()=>unavailable()]) {
    let resumes=0, hits=0
    const param={setValueAtTime(){},exponentialRampToValueAtTime(){}}
    const sound=load(class {
      state='suspended'
      currentTime=0
      decodeAudioData=fail
      resume() {
        if (++resumes===1) return fail()
        this.state='running'
      }
      createOscillator() { return {frequency:param,connect:g=>g,start(){hits++},stop(){}} }
      createGain() { return {gain:param,connect(){}} }
    })
    await sound.unlockSound()
    await sound.unlockSound()
    sound.hit()
    assert.equal(resumes,2)
    assert.equal(hits,1)
  }
})

test('playback and mute survive failures after the audio device starts', async () => {
  let attempts=0, stops=0, hits=0
  const sound=load(class {
    state='running'
    decodeAudioData() { return {} }
    createOscillator() { hits++; unavailable() }
    createGain() { return {gain:{},connect(){}} }
    createBufferSource() {
      if (++attempts===1) unavailable()
      return {connect:g=>g,start(){},stop(){ stops++; unavailable() }}
    }
  })
  await sound.unlockSound()
  sound.hit()
  sound.cheer(.5)
  sound.cheer(.5)
  sound.setSound(false)
  sound.hit()
  sound.cheer(.5)
  assert.deepEqual({attempts,stops,hits},{attempts:2,stops:1,hits:1})
})
