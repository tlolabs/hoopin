(() => {
  const message = document.getElementById('message')
  const loading = document.getElementById('loading')
  const fill = document.getElementById('fill')
  const canvas = document.getElementById('canvas')
  let started = false
  const fail = error => {
    if (started) return
    loading.hidden = false
    document.getElementById('tip').hidden = true
    document.getElementById('track').hidden = true
    document.getElementById('retry').hidden = false
    message.textContent = 'Couldn’t open Hoopin’. ' + (error.message || error)
  }
  window.addEventListener('unhandledrejection', event => fail(event.reason || 'Please reload the game.'))
  canvas.addEventListener('contextmenu', event => event.preventDefault())
  canvas.addEventListener('webglcontextlost', () => {
    started = false
    fail('The graphics device disconnected. Reload to resume your match.')
  })
  async function start() {
    const config = {{CONFIG}}
    if (!window.Engine) throw Error('The Godot engine could not load.')
    const missing = Engine.getMissingFeatures({threads:false})
    if (!window.WebAssembly || !window.DecompressionStream) missing.push('Please use a recent version of Safari, Chrome, Edge or Firefox.')
    if (missing.length) throw Error(missing.join(' · '))
    const engine = new Engine({...config, canvas, persistentPaths:[]})
    message.textContent = 'Loading the court…'
    await engine.startGame({
      onProgress(current, total) {
        if (total <= 0) return
        const ratio = Math.min(current / total, 1)
        fill.style.width = (6 + 94 * ratio) + '%'
        if (ratio >= 0.99) message.textContent = 'Warming up…'
      },
      onExit() {
        started = false
        fail('Reload to play again.')
      }
    })
    started = true
    loading.hidden = true
    canvas.focus({preventScroll:true})
    for (const tag of document.querySelectorAll('script[type="application/octet-stream"]')) tag.remove()
  }
  start().catch(fail)
})()
