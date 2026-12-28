import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { drawPlayer, drawSneaker } from '../src/player.js'
import { COLORS, HAIRSTYLES, HAIR_COLORS, SHOES, SKINS, defaultLook } from '../src/looks.js'

// Use the player's 100-unit coordinate system to sample individual features.
function player(look, options = {}) {
  const c = createCanvas(240, 240).getContext('2d')
  drawPlayer(c, 120, 220, 200, { look, ...options })
  return (x, y, w = 1, h = 1) => c.getImageData(120 + 2 * x, 20 + 2 * y, 2 * w, 2 * h).data.join()
}

test('haircuts and faces are independently selectable for boys and girls', () => {
  const faces = new Set()
  for (const gender of ['girl', 'boy']) {
    const cuts = new Set()
    for (const hair of HAIRSTYLES) {
      const pixels = player({ ...defaultLook(), hair, gender })
      cuts.add(pixels(-50, 0, 90, 35))
      faces.add(pixels(-14, 37, 34, 9))
    }
    assert.equal(cuts.size, HAIRSTYLES.length)
  }
  assert.equal(faces.size, 2)
})

test('all skin tones reach the face, ear, hand and leg, and every hair color changes the hair', () => {
  const players = SKINS.map((_, skin) => player({ ...defaultLook(), skin }))
  for (const [x, y] of [[3, 38], [-26, 42], [-25, 70], [11, 85]]) {
    assert.equal(new Set(players.map(p => p(x, y))).size, SKINS.length)
  }
  for (const hair of HAIRSTYLES) {
    const swatches = HAIR_COLORS.map((_, hairColor) =>
      player({ ...defaultLook(), hair, hairColor })(-20, 7, 40, 13))
    assert.equal(new Set(swatches).size, HAIR_COLORS.length)
  }
})

test('jersey and sneaker colors are independent and the original color option still works', () => {
  const jerseys = new Set()
  const shoes = new Set()
  const defaultPlayer = player(defaultLook())
  for (const i of COLORS.keys()) {
    const top = player({ ...defaultLook(), uniform: i })
    const feet = player({ ...defaultLook(), shoeColor: i })
    assert.equal(top(-25, 87, 50, 13), defaultPlayer(-25, 87, 50, 13))
    assert.equal(feet(-14, 58, 28, 14), defaultPlayer(-14, 58, 28, 14))
    jerseys.add(top(-14, 58, 28, 14))
    shoes.add(feet(-25, 87, 50, 13))
  }
  assert.equal(jerseys.size, COLORS.length)
  assert.equal(shoes.size, COLORS.length)
  const legacy = player(undefined, { color: COLORS[0] })
  assert.equal(legacy(-30, 0, 60, 100), defaultPlayer(-30, 0, 60, 100))
})

test('shoe silhouettes differ in the gallery and on the board and fit the thumbnail bounds', () => {
  const gallery = new Set()
  const worn = new Set()
  for (const shoes of SHOES) {
    const look = { ...defaultLook(), shoes }
    const c = createCanvas(120, 80).getContext('2d')
    drawSneaker(c, 60, 40, 100, look)
    const alpha = c.getImageData(0, 0, 120, 80).data.filter((v, i) => i % 4 === 3)
    for (const [i, value] of alpha.entries()) {
      if (value) assert.ok(i % 120 >= 10 && i % 120 < 110 && i >= 1200 && i < 8400)
    }
    gallery.add(alpha.join())
    worn.add(player(look)(3, 85, 24, 15))
  }
  assert.equal(gallery.size, SHOES.length)
  assert.equal(worn.size, SHOES.length)
})

test('both ankles meet the shoes over the heel, clear of the laces', () => {
  for (const shoes of SHOES) {
    const c = createCanvas(800, 1000).getContext('2d')
    drawPlayer(c, 400, 1000, 1000, { look: { ...defaultLook(), shoes } })
    for (const side of [-1, 1]) {
      // Read each foot from heel to toe in the player's 100-unit coordinates.
      const span = y => {
        const row = c.getImageData(side < 0 ? 0 : 400, y * 10, 400, 1).data
        const alpha = row.filter((_, i) => i % 4 === 3)
        if (side < 0) alpha.reverse()
        return [alpha.findIndex(a => a >= 128), alpha.findLastIndex(a => a >= 128)]
      }
      const [inner, outer] = span(shoes === 'high' ? 86 : 87)
      const [heel, toe] = span(96)
      assert.ok(heel <= inner && outer <= (heel + toe) / 2, shoes + ' ankle outside collar')
      const center = Math.floor(400 + side * (inner + outer) / 2)
      const leg = c.getImageData(center, 840, 1, 120).data
      assert.ok(leg.every((a, i) => i % 4 !== 3 || a === 255), shoes + ' gap above shoe')
    }
  }
})

test('small board and large preview poses preserve canvas state and the original look', () => {
  for (const h of [36, 280]) {
    const c = createCanvas(h + 8, h + 8).getContext('2d')
    c.lineWidth = 7
    for (const hair of HAIRSTYLES) {
      const look = Object.freeze({ ...defaultLook(), hair })
      for (const pose of [{ bounce: 1 }, { shooting: true }]) {
        c.clearRect(0, 0, h + 8, h + 8)
        drawPlayer(c, h / 2 + 4, h + 4, h, { look, ...pose })
        assert.equal(c.lineWidth, 7)
        assert.equal(c.getImageData(h / 2 + 4, h / 2 + 4, 1, 1).data[3], 255)
        assert.ok(!c.getImageData(0, 0, h + 8, 3).data.some(Boolean))
        assert.ok(!c.getImageData(0, h + 5, h + 8, 3).data.some(Boolean))
      }
    }
  }
})

test('the board and shooting scene both render the selected look',async ()=>{
  const {drawShot,shotLayout}=await import('../src/shot.js')
  const {drawPieces}=await import('../src/court.js')
  const {newGame}=await import('../src/game.js')
  const {projection}=await import('../src/projection.js')
  const g=newGame()
  const c=createCanvas(900,600).getContext('2d')
  const view=projection(900,600)
  const shooting=shotLayout(900,600)
  function render(look,shot) {
    c.clearRect(0,0,900,600)
    g.players[0].look=look
    if(shot) drawShot(c,shooting,{look,theme:'classic',time:0,number:1})
    else drawPieces(c,view,g,{time:0,reduced:true})
    const x=shot?shooting.x:450, y=shot?shooting.floor:view.bottom
    return c.getImageData(Math.floor(x)-135,Math.floor(y)-150,200,150).data
  }
  for(const shot of [false,true]) {
    const initial=render(defaultLook(),shot)
    for (const [key,val] of Object.entries(defaultLook(1))) {
      const pixels=render({...defaultLook(),[key]:val},shot)
      assert.ok(initial.some((x,i)=>pixels[i]!==x),key+' should change the '+(shot?'shooting scene':'board'))
    }
  }
})
