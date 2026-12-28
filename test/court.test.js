import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { boardFor, COLS, ROWS, START, FINISH, SHOT, col, row, neighbors } from '../src/board.js'
import { drawCourt, drawPieces } from '../src/court.js'
import { newGame, roll, step } from '../src/game.js'
import { projection } from '../src/projection.js'

const sizes = [[1440, 900], [390, 844], [320, 620], [568, 320], [820, 1180], [1024, 768]]
const views = sizes.flatMap(([w, h]) => [projection(w, h), projection(w, h, true)])

function sample(ctx, [x, y]) {
  return ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data
}

test('both camera pitches fit the court and pick the correct tile all the way to each edge', () => {
  for (const { w, h, top, bottom, far, near, cx, pick, tile, project } of views) {
    assert.ok(0 < top && top < bottom && bottom < h)
    assert.ok(0 < far && far < near && near < w)
    assert.ok(tile(FINISH).y < tile(SHOT).y && tile(SHOT).y < tile(START).y)
    assert.equal(pick(cx, top - 1), null)
    assert.equal(pick(cx, bottom), null)
    for (let z = 0; z < ROWS; z++) {
      assert.equal(pick(...project(-0.01, z + 0.5)), null)
      assert.equal(pick(...project(COLS + 0.01, z + 0.5)), null)
    }
    for (const cell of boardFor(10).keys()) {
      const { x, y, width, height } = tile(cell)
      assert.ok(width > 0 && height > 0)
      assert.equal(pick(x, y), cell)
      for (const u of [0.01, 0.99]) for (const v of [0.01, 0.99]) {
        const [px, py] = project(col(cell) + u, row(cell) + v)
        assert.ok(0 < px && px < w && 0 < py && py < h)
        assert.equal(pick(px, py), cell, `${w}×${h}, tile ${cell} at ${u},${v}`)
      }
    }
  }
})

test('the court still draws on a 2D canvas without roundRect', () => {
  const c=createCanvas(568,320).getContext('2d')
  c.roundRect=undefined
  const view=projection(568,320)
  drawCourt(c,view,'classic')
  assert.equal(sample(c,view.project(5.5,6.5))[3],255)
})

test('the court draws a hoop above the grid and preserves the tile colors across arena styles', () => {
  const board = boardFor(10)
  for (const view of views) {
    const { w, h, cx, top, far, project } = view
    const ctx = createCanvas(w, h).getContext('2d')
    const trims = new Set()
    for (const theme of ['classic', 'neon', 'sunset']) {
      ctx.clearRect(0, 0, w, h)
      ctx.lineWidth = 7
      drawCourt(ctx, view, theme)
      assert.equal(ctx.lineWidth, 7)
      assert.equal(sample(ctx, [0, 0])[3], 0)
      assert.equal(sample(ctx, [cx, top - Math.min(top * 0.7, far * 0.25)])[3], 255)
      trims.add(sample(ctx, project(-0.2, 4)).join())

      // Avoid the center icons. Median green separates the three warm hues
      // while ignoring individual white markings painted across the court.
      const samples = { yellow: [], orange: [], red: [] }
      board.forEach((kind, cell) => {
        const [r, g, b, a] = sample(ctx, project(col(cell) + 0.21, row(cell) + 0.55))
        assert.equal(a, 255, `${theme}, tile ${cell}`)
        if (samples[kind] && r > 200 && b < 130) samples[kind].push(g)
      })
      for (const [kind, values] of Object.entries(samples)) {
        assert.ok(values.length > board.filter(k => k === kind).length / 2)
        const median = values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
        assert.ok(kind === 'yellow' ? median > 170 : kind === 'red' ? median < 85 : median >= 85 && median <= 170)
      }
    }
    assert.equal(trims.size, 3)
  }
})

test('the cached floor and move highlights use the lineup’s colors and icons', () => {
  const view = projection(1440, 900, true)
  const ctx = createCanvas(view.w, view.h).getContext('2d')
  // From 80 both test tiles are adjacent. Orange 68 appears at five
  // players, and red 81 appears only when the lineup is full.
  for (const count of [2, 5, 10]) {
    const g = newGame(count)
    g.golden = []
    g.players[0].cell = 80
    drawCourt(ctx, view, 'classic', count)
    for (const moving of [false, true]) {
      if (moving) {
        roll(g, () => .5)
        drawPieces(ctx, view, g, { time: 1, reduced: true })
      }
      for (const [cell, kind] of [[68, count >= 5 ? 'orange' : 'yellow'], [81, count === 10 ? 'red' : 'yellow']]) {
        const pixel = dx => sample(ctx, view.project(col(cell)+dx, row(cell)+.38))
        const green = pixel(.2)[1]
        const message = `${count} players, ${moving ? 'highlight' : 'floor'} at ${cell}`
        assert.equal(green > 170 ? 'yellow' : green < 85 ? 'red' : 'orange', kind, message)
        assert.equal(pixel(.5)[2] > 160, kind !== 'yellow', 'white icon on ' + message)
      }
    }
  }
})

test('only the entrant takes the floor and adjacent destinations light up during the move', () => {
  for (const view of views) {
    const { w, h, project } = view
    const ctx = createCanvas(w, h).getContext('2d')
    const g = newGame(4)
    g.golden = []
    const render = options => {
      ctx.clearRect(0, 0, w, h)
      const before = structuredClone(g)
      drawPieces(ctx, view, g, { time: 1, ...options })
      assert.deepEqual(g, before)
      assert.equal(ctx.globalAlpha, 1)
      assert.deepEqual(ctx.getLineDash(), [])
    }
    render({ reduced: true })
    assert.ok(sample(ctx, project(col(START)+.5, row(START)+.5))[3]>200)
    assert.equal(sample(ctx, project(col(START)+1.5, row(START)+.5))[3],0)
    const dest = START - COLS - 1
    roll(g, () => 0.5)
    render({ hover: dest })
    for (const cell of neighbors(START)) {
      assert.equal(sample(ctx, project(col(cell) + 0.5, row(cell) + 0.5))[3], 255)
    }
    const dim = sample(ctx, project(0.5, 0.5))[3]
    assert.ok(dim > 0 && dim < 150)
    assert.ok(step(g, dest))
    render({ move: { from: START, progress: 0.5 } })
    assert.equal(sample(ctx, project(col(dest) + 0.5, row(dest) - 0.5))[3], 255)
  }
})

test('a horizontal penalty lights up only the left and right tiles at both camera angles', () => {
  const g = newGame()
  g.golden = []
  Object.assign(g.players[0], {cell:START - 3 * COLS, red:true, horizontal:2})
  roll(g, () => 0)
  for (const view of views) {
    const ctx = createCanvas(view.w, view.h).getContext('2d')
    drawPieces(ctx, view, g, {time:1, reduced:true})
    const from = g.players[0].cell
    for (const cell of neighbors(from)) {
      const {x,y} = view.tile(cell)
      const alpha = sample(ctx, [x,y])[3]
      assert.equal(alpha === 255, row(cell) === row(from))
    }
  }
})

test('a small twinkle leaves the tile yellow and used faces stay gray through move highlights', () => {
  const g = newGame(10)
  g.players[0].cell = 80
  g.golden = [91]
  g.spent = [79, 81, 68]
  const board = boardFor(g.players.length)
  assert.deepEqual(g.spent.map(n => board[n]), ['yellow', 'red', 'orange'])
  for (const moving of [false, true]) {
    if (moving) roll(g, () => .5)
    for (const view of views) {
      const ctx = createCanvas(view.w, view.h).getContext('2d')
      drawCourt(ctx, view, 'classic', g.players.length)
      drawPieces(ctx, view, g, { time: 1, reduced: true, hover: 91 })
      const at = (n, dx, dy) => sample(ctx, view.project(col(n)+dx, row(n)+dy))
      const [r, green, blue] = at(91, .21, .5)
      assert.ok(r > 220 && green > 165 && r-blue > 85, 'the normal yellow face remains visible')
      assert.ok(at(91, .5, .5)[2] > blue+30, 'a pinpoint of white catches the light')
      for (const n of g.spent) {
        for (const dx of [.2,.5,.8]) {
          const rgb=at(n,dx,.5).slice(0,3)
          assert.ok(Math.max(...rgb)-Math.min(...rgb)<12, 'used face and symbols are gray')
        }
      }
      assert.ok(Math.abs(at(79,.5,.5)[0]-at(79,.2,.5)[0])<15, 'no badge on used yellow')
      assert.equal(ctx.globalCompositeOperation,'source-over')
      assert.ok(at(90, .18, .5)[0] > 145, 'untouched yellow remains bright')
    }
  }
})

test('the twinkle animates unless reduced motion is enabled', () => {
  const view = projection(390, 844)
  const ctx = createCanvas(view.w, view.h).getContext('2d')
  const g = newGame()
  g.golden = [91]
  const { x, y, width, height } = view.tile(91)
  function frame(time, reduced) {
    ctx.clearRect(0, 0, view.w, view.h)
    drawPieces(ctx, view, g, { time, reduced })
    return ctx.getImageData(x-width/2, y-height/2, width, height).data
  }
  assert.deepEqual(frame(0, true), frame(1, true))
  assert.notDeepEqual(frame(0, false), frame(1, false))
})

// Observe jersey numbers  while still drawing on a real canvas.
function renderGroup(ctx, view, game, hover) {
  const labels = []
  const fill = ctx.fillText
  ctx.fillText = function (text, ...args) {
    labels.push(text)
    fill.call(this, text, ...args)
  }
  try {
    ctx.clearRect(0, 0, view.w, view.h)
    drawPieces(ctx, view, game, { time: 1, reduced: true, hover })
  } finally {
    ctx.fillText = fill
  }
  return labels
}

test('only the active jersey waits at the starting gate, even with ten players', () => {
  const view = projection(390, 844)
  const ctx = createCanvas(view.w, view.h).getContext('2d')
  for (let count = 5; count <= 10; count++) {
    const game = newGame(count)
    for (const active of [0, count - 1]) {
      game.active = active
      const labels = renderGroup(ctx, view, game)
      const jerseys = labels.filter(text => /^\d+$/.test(text))
      assert.equal(new Set(jerseys).size, 1)
      assert.equal(jerseys.at(-1), String(active + 1))
      assert.ok(!labels.some(s=>s.startsWith('+')))
    }
  }
})

test('an occupied shooting position remains visible but is never selectable', () => {
  for (const view of views) {
    const ctx = createCanvas(view.w, view.h).getContext('2d')
    const game = newGame(10)
    game.active = 9
    game.players[9].cell = SHOT + 1
    roll(game, () => 0.5)
    const { x, y } = view.tile(SHOT)
    renderGroup(ctx, view, game, SHOT)
    const empty = sample(ctx, [x,y])
    game.players[0].cell = SHOT
    const labels = renderGroup(ctx, view, game, SHOT)
    assert.notDeepEqual(sample(ctx,[x,y]),empty)
    assert.ok(labels.includes('1') && labels.includes('10'))
    assert.equal(step(game,view.pick(x,y)),false)
    assert.ok(step(game,SHOT+2))
  }
})

test('finished teammates sit out while the race continues and the winning player stays visible', () => {
  const view = projection(1024, 768)
  const ctx = createCanvas(view.w, view.h).getContext('2d')
  const game = newGame(4, 2)
  const finished = { cell: FINISH, makes: 4, orange: true, red: true, finished: true }
  Object.assign(game.players[0], finished)
  game.active = 2
  assert.ok(!renderGroup(ctx, view, game).includes('1'))
  Object.assign(game.players[2], finished)
  game.phase = 'won'
  assert.ok(renderGroup(ctx, view, game).includes('3'))
})
