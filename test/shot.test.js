import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { aimFromDrag, drawShot, shotLayout, shotResult } from '../src/shot.js'

const sizes = [[1440, 900], [320, 620], [390, 844], [844, 390], [1920, 720]]
const layout = shotLayout(1280, 720)
const swish = { power: .70, angle: 52 }
const powers = [.66, .70, .70, .70, .66, .50, .94]
const banks = [[.73,-8], [.79,-5], [.81,0], [.79,5], [.73,8], [.62,0], [1,0]]

test('direct pulls can swish from all five arc spots, free throw and half court on any screen', () => {
  assert.equal(layout.spot, 2)
  for (const [spot, power] of powers.entries()) {
    const reference = shotResult(shotLayout(1280,720,spot), { power, angle:52 })
    for (const [w, h] of sizes) {
      const l = shotLayout(w, h, spot)
      assert.ok(l.x - l.drag > 0 && l.x + l.drag < w && l.y + l.drag < h * .78)
      const aim = aimFromDrag(l, 0, power * l.drag)
      assert.equal(aim.angle, 52)
      assert.ok(Math.abs(aim.power - power) < .001)
      const result = shotResult(l, aim)
      assert.ok(result.made && result.swish && !result.rimmed && !result.banked)
      assert.equal(result.bankTime, null)
      assert.equal(result.contact, 'net')
      assert.deepEqual(shotResult(l,{power, angle:52}), reference)
    }
  }
  assert.equal(shotResult(shotLayout(900,600,6), swish).made, false)
})

test('small and upward drags cancel, lateral aim and arc are independent of power', () => {
  for (const [dx, dy] of [[0, 0], [-4, 5], [80, 0], [-60, -90]]) {
    assert.equal(aimFromDrag(layout, dx, dy).power, 0)
  }
  assert.deepEqual(aimFromDrag(layout, -500, 500, 95), { power: 1, angle: 75, dir:15 })
  assert.deepEqual(aimFromDrag(layout, 500, 500, 10), { power: 1, angle: 25, dir:-15 })
  const steer = aimFromDrag(layout, layout.drag/2, layout.drag*.7, 47)
  assert.deepEqual(steer, { dir:-8, power:.7, angle:47 })
  assert.equal(shotResult(layout,{...swish, dir:8}).made, false)
  assert.equal(shotResult(layout,{...swish, angle:72}).made, false)
})

test('bank shots reflect from the glass with mirrored steering on opposite wings and corners', () => {
  for (const [spot,[power,dir]] of banks.entries()) {
    const l = shotLayout(900,600,spot)
    const aim = aimFromDrag(l, -dir*l.drag/16, power*l.drag)
    const bank = shotResult(l, aim)
    assert.ok(bank.made && bank.banked && !bank.swish)
    assert.ok(bank.bankTime > 0 && bank.bankTime < bank.eventTime)
    if (dir) assert.equal(shotResult(l,{...aim,dir:-dir}).made, false)
  }
})

test('a clean make, rimmed make, missed rim shot and air ball are distinct outcomes', () => {
  const shoot = power => shotResult(layout, { power, angle: 52 })
  assert.equal(shoot(.3).contact, 'floor')
  assert.equal(shoot(.67).contact, 'rim')
  assert.equal(shoot(.95).contact, 'out')
  const rattle = shoot(.68)
  assert.ok(rattle.made && rattle.rimmed && !rattle.banked && !rattle.swish)
  assert.ok(shoot(.7).swish)
})

test('outcomes stay finite and ordered across the control range', () => {
  for (const spot of powers.keys()) {
    const l = shotLayout(900,600,spot)
    for (let angle = 25; angle <= 75; angle += 2) {
      for (let percent = 0; percent <= 100; percent++) {
        for (const dir of [-15,-5,0,5,15]) {
          const f = shotResult(l, { power:percent / 100, angle, dir })
          assert.ok(Number.isFinite(f.duration) && f.duration < 4)
          assert.ok(f.eventTime > 0 && f.duration > f.eventTime)
          assert.ok(f.bankTime === null || f.bankTime <= f.eventTime)
          assert.equal(f.made, f.contact === 'net')
          if (f.made) assert.ok(f.vy - 9.81 * f.eventTime < 0)
        }
      }
    }
  }
})

// Collect the actual trajectory dots drawn on the native canvas. In a rear
// view the guide rises above the hoop before descending through the net.
function shotCues(l, options) {
  const c = createCanvas(l.w, l.h).getContext('2d')
  const ellipse = c.ellipse
  const dots = []
  c.ellipse = function(x,y,rx,ry,...args) {
    if (rx === ry && rx >= 2 && rx <= l.r*.14) dots.push([x,y])
    return ellipse.call(this,x,y,rx,ry,...args)
  }
  drawShot(c, l, { number:1, ...options })
  const pixels = c.getImageData(0, 0, l.w, l.h).data
  const green = new Set()
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i+1], b = pixels[i+2]
    if (g <= 150 || g <= r + 40 || g <= b + 20) continue
    const x = (i / 4) % l.w, y = Math.floor(i / (4 * l.w))
    if (x > l.hoopX + l.halfRim) green.add('board')
    else if (y < l.y - l.r * 1.5) green.add('guide')
    else green.add('ball')
  }
  return { dots, green, pixels }
}

test('only easy mode shows the full guide and a successful prediction, blind mode hides all cues', () => {
  for (const [w, h] of [[390,844], [844,390]]) {
    const l = shotLayout(w, h)
    const idle = shotCues(l, {})
    for (const power of [.67,.70,.81,.95]) {
      const aim = { ...swish, power }
      const normal = shotCues(l, { aim })
      assert.equal(normal.green.size, 0)
      assert.equal(normal.dots.length - idle.dots.length, 7)
      const easy = shotCues(l, { aim, easy:true })
      assert.ok(easy.dots.length > normal.dots.length)
      const cues = shotResult(l, aim).made ? ['board','guide','ball'] : []
      assert.deepEqual(easy.green, new Set(cues))
      assert.deepEqual(shotCues(l,{aim,easy:true,blind:true}).pixels, idle.pixels)
    }
    const easy = shotCues(l,{aim:swish,easy:true})
    assert.ok(easy.dots.some(([x,y])=>Math.hypot(x-l.hoopX,y-l.hoopY)<.01))
  }
})

test('a made shot never lights up the backboard in standard or blind mode', () => {
  const flight = shotResult(layout,swish)
  const options = { flight, elapsed:flight.eventTime+.1 }
  assert.equal(shotCues(layout,options).green.size,0)
  assert.ok(shotCues(layout,{...options,easy:true}).green.has('board'))
  assert.equal(shotCues(layout,{...options,easy:true,blind:true}).green.size,0)
})

test('each spot projects a distinct court and preserves the caller’s canvas state', () => {
  for (const [w, h] of [[390, 844], [844, 390]]) {
    const c = createCanvas(w, h).getContext('2d')
    c.lineWidth = 8
    c.fillStyle = '#ff00aa'
    const scenes = new Set()
    for (const spot of powers.keys()) {
      const l = shotLayout(w,h,spot)
      const render = opts => {
        c.clearRect(0,0,w,h)
        drawShot(c, l, { time:.2, color:'#2479ff', number:2, ...opts })
        assert.equal(c.lineWidth, 8)
        assert.equal(c.fillStyle, '#ff00aa')
      }
      render({ theme:'classic' })
      const [red, green, blue] = c.getImageData(l.x, l.y, 1, 1).data
      assert.ok(red > green && green > blue)
      scenes.add(c.getImageData(0,h*.62,w,1).data.join())
      render({ aim:swish, theme:'neon' })
      const [power,dir] = banks[spot]
      const flight = shotResult(l,{power,dir,angle:52})
      for (const elapsed of [.5,flight.bankTime,flight.eventTime,flight.duration]) {
        render({ theme:'sunset', flight, elapsed })
      }
    }
    assert.equal(scenes.size,7)
  }
})
