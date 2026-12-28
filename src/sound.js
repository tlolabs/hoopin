import recording from '../assets/arena-cheer.mp3?inline'

let context, crowdBuffer, crowdSource
let enabled = true
// Audio can be restricted even when Web Audio is present. Keep every
// operation best-effort so a device failure never interrupts a turn.
function stopCrowd() {
  try { crowdSource?.stop() } catch { /* The source may already be unavailable. */ }
  crowdSource = null
}
export function setSound(on) {
  enabled = on
  if (!on) stopCrowd()
}
async function loadCrowd() {
  try {
    const data = Uint8Array.from(atob(recording.split(',')[1]), c => c.charCodeAt(0))
    crowdBuffer = await context.decodeAudioData(data.buffer)
  } catch { /* The synthesized effects can still play. */ }
}
export async function unlockSound() {
  if (!enabled) return
  try {
    if (!window.AudioContext) return
    if (!context) {
      context = new window.AudioContext()
      loadCrowd()
    }
    if (context.state !== 'running') await context.resume()
  } catch { /* Retry on the next user gesture. */ }
}

// A quick, pitch-dropping impact for a bouncing ball or clacking dice.
export function hit(pitch=170, length=.105, delay=0) {
  if (!enabled || !context) return
  try {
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
  } catch { /* Skip this effect. */ }
}
export function cheer(volume) {
  if (!enabled || !crowdBuffer) return
  stopCrowd()
  try {
    const source = context.createBufferSource()
    source.buffer = crowdBuffer
    const gain = context.createGain()
    gain.gain.value = volume
    source.connect(gain).connect(context.destination)
    source.start(0,.23)
    crowdSource = source
  } catch { /* Skip this cheer. */ }
}
