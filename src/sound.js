import recording from '../assets/arena-cheer.mp3?inline'

let context, crowdBuffer, crowdSource
let enabled = true
export function setSound(on) {
  enabled = on
  if (!on && crowdSource) {
    crowdSource.stop()
    crowdSource = null
  }
}
export function unlockSound() {
  if (!enabled || !window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    const data = Uint8Array.from(atob(recording.split(',')[1]), c => c.charCodeAt(0))
    context.decodeAudioData(data.buffer).then(buffer => crowdBuffer = buffer).catch(()=>{})
  }
  if (context.state !== 'running') context.resume().catch(()=>{})
}

// A quick, pitch-dropping impact for a bouncing ball or clacking dice.
export function hit(pitch=170, length=.105, delay=0) {
  if (!enabled || !context) return
  const oscillator = context.createOscillator()
  oscillator.type = pitch > 350 ? 'triangle' : 'sine'
  const gain = context.createGain()
  const at = context.currentTime + delay
  oscillator.frequency.setValueAtTime(pitch,at)
  oscillator.frequency.exponentialRampToValueAtTime(pitch*.38,at+length)
  gain.gain.setValueAtTime(.001,at)
  gain.gain.exponentialRampToValueAtTime(.14,at+.004)
  gain.gain.exponentialRampToValueAtTime(.001,at+length)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(at)
  oscillator.stop(at+length)
}
export function cheer(volume) {
  if (!enabled || !crowdBuffer) return
  if (crowdSource) crowdSource.stop()
  const source = context.createBufferSource()
  source.buffer = crowdBuffer
  const gain = context.createGain()
  gain.gain.value = volume
  source.connect(gain).connect(context.destination)
  source.start(0,.23)
  crowdSource = source
}
