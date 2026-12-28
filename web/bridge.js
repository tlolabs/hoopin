// A single browser adapter. All game logic and rendering live in the Godot project.
(() => {
  const key = 'hoopin-match-v2'
  let hidden = false
  // Godot Web sends touchcancel and touchend through the same release
  // callback. Remember cancellations before the canvas handles the event.
  let canceled = false
  document.addEventListener('touchcancel', () => { canceled = true }, true)
  document.addEventListener('touchstart', () => { canceled = false }, true)
  window.addEventListener('blur', () => { hidden = true })
  window.addEventListener('pagehide', () => { hidden = true })
  document.addEventListener('visibilitychange', () => { if (document.hidden) hidden = true })
  const read = name => {
    try { return window.localStorage.getItem(name) || '' }
    catch { return '' }
  }
  window.HoopinStorage = {
    read: () => read(key),
    legacy: () => read('hoopin-match-v1'),
    takeTouchCancel() {
      const value = canceled
      canceled = false
      return value
    },
    wasHidden() {
      const value = hidden
      hidden = false
      return value
    },
    reduced: () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    write(previous, value) {
      try {
        if ((window.localStorage.getItem(key) || '') !== previous) return 'conflict'
        window.localStorage.setItem(key, value)
        return 'ok'
      } catch { return 'disabled' }
    }
  }

  const sources = JSON.parse(document.getElementById('sources').textContent)
  const urls = new Map()
  window.HoopinAssets = {
    async load(name) {
      if (!Object.hasOwn(sources.files, name)) throw Error('Unknown Godot resource')
      const file = sources.files[name]
      let bytes
      if (sources.embedded) {
        const tag = document.getElementById(file)
        const encoded = tag.textContent
        bytes = Uint8Array.fromBase64 ? Uint8Array.fromBase64(encoded) :
          Uint8Array.from(atob(encoded), letter => letter.charCodeAt(0))
      } else {
        const response = await fetch(file)
        if (!response.ok) throw Error('Could not load ' + file)
        bytes = new Uint8Array(await response.arrayBuffer())
      }
      // Some static hosts decompress .gz automatically. Test the actual
      // bytes so neither a MIME override nor special headers are needed.
      const encoded = bytes[0] === 0x1f && bytes[1] === 0x8b
      const body = encoded ? new Response(bytes).body.pipeThrough(new DecompressionStream('gzip')) : bytes
      const type = name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream'
      return new Response(body, {headers:{'Content-Type':type}})
    },
    worklet(name) {
      if (!Object.hasOwn(sources.worklets, name)) throw Error('Unknown audio worklet')
      if (!urls.has(name)) {
        const blob = new Blob([sources.worklets[name]], {type:'text/javascript'})
        urls.set(name, URL.createObjectURL(blob))
      }
      return urls.get(name)
    }
  }
})()
