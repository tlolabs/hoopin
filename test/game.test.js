import test from 'node:test'
import assert from 'node:assert/strict'
import { BOARD, boardFor, COLS, ROWS, START, SHOT, SHOTS, FINISH, TARGET, neighbors, row } from '../src/board.js'
import {
  newGame, current, roll, step, remaining, canShoot, stopToShoot, shoot,
  nextTurn, unlocked, isMatch, shootingSpot, legalMoves,
} from '../src/game.js'
import { choose } from '../src/orange.js'

const north = -COLS
const northWest = north - 1
const northEast = north + 1
const east = 1

function rollPair(g, a, b) {
  const values = [a, b]
  const bonus = current(g).bonus
  assert.ok(roll(g, () => (values.shift() - 0.5) / 6))
  assert.deepEqual(g.dice, [a, b])
  assert.equal(remaining(g), a + b + bonus)
}

function walk(g, ...directions) {
  for (const d of directions) {
    const before = remaining(g)
    // Draw Ankle Breaker on red, Double or Nothing on orange.
    const to = current(g).cell + d
    assert.ok(step(g, to, () => 4.5 / (boardFor(g.players.length)[to] === 'red' ? 21 : 40)))
    assert.equal(remaining(g), before - 1)
  }
}

function takeTwoMoves(g) {
  assert.equal(g.challenge.id, 5)
  assert.equal(nextTurn(g), false)
  assert.ok(choose(g, 0))
  assert.equal(current(g).bonus, 2)
  assert.ok(g.challenge.done)
}

test('lineups of 2–10 scale card spaces without moving the baselines or five shooting spots', () => {
  assert.equal(COLS, 11)
  assert.equal(ROWS, 13)
  for (let n=2;n<=10;n++) {
    const board=boardFor(n)
    const count=color=>board.filter(kind=>kind===color).length
    assert.equal(board.length,ROWS*COLS)
    assert.equal(count('red'),n)
    assert.equal(count('orange'),2*n)
    assert.equal(count('yellow'),ROWS*COLS-7-3*n)
    assert.equal(board[START],'start')
    assert.equal(board[FINISH],'finish')
    assert.equal(count('shot'),5)
    assert.ok(SHOTS.every(spot=>board[spot]==='shot'))
    assert.ok(Object.isFrozen(board))
    board.forEach((kind,i)=>{
      if (kind!=='yellow') assert.equal(kind,BOARD[i], 'retain original card positions')
    })
    if (n>2) boardFor(n-1).forEach((kind,i)=>{
      if (kind!=='yellow') assert.equal(board[i],kind)
    })
  }
  assert.equal(new Set(SHOTS).size, 5)
  assert.equal(SHOTS[2], SHOT)
  for (const spot of SHOTS) {
    assert.equal(neighbors(spot).length, 8)
  }
  assert.equal(row(START), ROWS - 1)
  assert.equal(row(FINISH), 0)
  assert.equal(TARGET, 4)
})

test('each arc tile offers an early stop and opens its own shooting position', () => {
  for (const [i,spot] of SHOTS.entries()) {
    const g = newGame()
    current(g).cell = spot + 2 * COLS
    rollPair(g, 1, 2)
    walk(g, north, north)
    assert.ok(canShoot(g))
    assert.ok(stopToShoot(g))
    assert.equal(shootingSpot(g), i)
    assert.equal(g.phase, 'shoot')
    assert.ok(isMatch(g))
  }
})

test('occupied spaces block steps, including shot spots, and a trapped player can pass', () => {
  const g = newGame()
  g.players[1].cell = SHOT
  current(g).cell = SHOT + COLS
  rollPair(g, 2, 2)
  assert.equal(legalMoves(g).includes(SHOT), false)
  assert.equal(step(g, SHOT), false)
  assert.equal(remaining(g), 4)
  walk(g, east)
  const overlap = structuredClone(g)
  overlap.players[1].cell = current(g).cell
  assert.equal(isMatch(overlap), false)
  assert.ok(isMatch(g))

  const exits = neighbors(START)
  const boxed = newGame(exits.length + 1)
  exits.forEach((c,i) => { boxed.players[i+1].cell = c })
  assert.ok(roll(boxed, () => 0))
  assert.equal(boxed.phase, 'end')
  assert.ok(isMatch(boxed))
  assert.ok(nextTurn(boxed))
  assert.equal(boxed.active, 1)
})

test('2–10 players take turns in order, retaining separate positions and objectives', () => {
  for (const n of [1, 11, 2.5, '10', NaN]) assert.throws(() => newGame(n), RangeError)
  // Ten paths fan out from the entrance to distinct orange spaces.
  const paths = [
    [north,north,north,north], [north,northEast], [north,COLS-1],
    [northWest,northWest,northWest,northWest], [northEast,northEast,northEast],
    [northWest,-east,-east], [east,east,northEast], [north,northWest,northWest],
    [northEast,northEast,north,northEast,northEast], [north,north,north,northEast,north],
  ]
  for (let n=2;n<=10;n++) {
    const g = newGame(n)
    assert.equal(g.players.length, n)
    assert.ok(isMatch(g))
    assert.equal(new Set(g.players.map(p=>JSON.stringify(p.look))).size,n)
    for (let i = 0; i < n; i++) {
      assert.equal(g.active, i)
      assert.equal(g.round, 1)
      assert.equal(current(g).cell, START)
      assert.equal(current(g).orange, false)
      assert.equal(nextTurn(g), false)
      rollPair(g, 1, paths[i].length - 1)
      walk(g, ...paths[i])
      assert.ok(current(g).orange)
      takeTwoMoves(g)
      assert.ok(isMatch(g))
      assert.ok(nextTurn(g))
      assert.deepEqual(g.path, [])
      assert.deepEqual(g.dice, [0, 0])
    }
    assert.equal(g.active, 0)
    assert.equal(g.round, 2)
    assert.equal(current(g).cell, START + 4 * north)
    assert.ok(current(g).orange)
    assert.equal(new Set(g.players.map(p => p.cell)).size, n)
  }
})

test('two independent six-sided dice set the turn budget, with no rerolls', () => {
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      const g = newGame()
      assert.equal(step(g, START + north), false)
      rollPair(g, a, b)
      assert.equal(roll(g), false)
      assert.equal(remaining(g), a + b)
    }
  }
})

test('each move covers one adjacent space including diagonals, without wrapping across sidelines', () => {
  const middle = START + 2 * north
  assert.equal(neighbors(middle).length, 8)
  assert.equal(neighbors(0).length, 3)
  assert.ok(!neighbors(COLS - 1).includes(COLS))
  for (const d of [1, -1, north, -north, north - 1, north + 1, -north - 1, -north + 1]) {
    const g = newGame()
    rollPair(g, 2, 3)
    walk(g, north, north)
    for (const invalid of [middle, middle + 2, middle + 2 * north, -1, ROWS*COLS]) {
      assert.equal(step(g, invalid), false)
    }
    assert.equal(remaining(g), 3)
    walk(g, d)
    assert.equal(current(g).cell, middle + d)
  }
})

test('crossing red, orange and the shot spot does nothing, and yellow grants Heat', () => {
  const g = newGame(2,0,undefined,()=>0)
  rollPair(g, 5, 5)
  for (let i = 0; i < 9; i++) {
    walk(g, north)
    assert.equal(g.phase, 'move')
    assert.equal(nextTurn(g), false)
    assert.equal(shoot(g, true), false)
    assert.equal(canShoot(g), current(g).cell === SHOT)
    if (!canShoot(g)) assert.equal(stopToShoot(g), false)
  }
  walk(g, north)
  assert.equal(current(g).orange, false)
  assert.equal(current(g).red, false)
  assert.equal(boardFor(g.players.length)[current(g).cell], 'yellow')
  assert.equal(g.phase, 'end')
  assert.equal(current(g).heat,1)
  assert.deepEqual(g.spent,[current(g).cell])
  assert.equal(step(g, current(g).cell + north), false)
  assert.equal(roll(g), false)
  assert.ok(nextTurn(g))
})

test('the finish stays locked if either card color or the fourth make is missing', () => {
  for (const missing of [{ red: false }, { orange: false }, { makes: 3 }]) {
    const g = newGame(2,0,undefined,()=>0)
    Object.assign(current(g), { cell: FINISH + 2 * COLS, orange: true, red: true, makes: 4, ...missing })
    assert.equal(unlocked(current(g)), false)
    rollPair(g, 1, 2)
    walk(g, north, north)
    assert.equal(g.phase, 'move')
    walk(g, east)
    assert.equal(g.phase, 'end')
    assert.ok(nextTurn(g))
    rollPair(g, 6, 6)
    walk(g, ...Array(12).fill(north))
    assert.equal(current(g).cell, FINISH)
    assert.equal(g.phase, 'end')
  }
})

test('two players race to victory while occupying separate shooting spots across several turns', () => {
  const g = newGame(2,0,undefined,()=>0)
  function pass(phase) {
    assert.equal(g.phase, phase)
    assert.ok(isMatch(JSON.parse(JSON.stringify(g))))
    if (g.challenge) takeTwoMoves(g)
    assert.ok(nextTurn(g,[],false,()=>0))
    assert.deepEqual(g.shots, [])
  }
  function attempts(first, second) {
    assert.equal(current(g).cell, g.active ? SHOTS[3] : SHOT)
    assert.equal(g.phase, 'shoot')
    assert.equal(roll(g), false)
    assert.equal(shoot(g, null), false)
    assert.ok(shoot(g, first))
    assert.equal(nextTurn(g), false)
    assert.ok(shoot(g, second))
    assert.equal(shoot(g, true), false)
    pass('end')
  }
  function advanceSecondPlayer() {
    assert.equal(g.active, 1)
    if (row(current(g).cell) === 6) {
      rollPair(g, 1, 2)
      walk(g, northEast, northEast, northEast)
    } else {
      rollPair(g, 1, 1)
      if (g.modifier) walk(g, east, -east)
      walk(g, north, north)
      pass('end')
    }
  }

  rollPair(g, 3, 1)
  walk(g, north, north, north, north)
  assert.ok(current(g).orange && !current(g).red)
  pass('card')
  advanceSecondPlayer()

  rollPair(g, 2, 1)
  // Double or Nothing added two moves, so pass through red and come back.
  walk(g, northWest, northWest, north, east, -east)
  assert.ok(current(g).red)
  pass('card')
  advanceSecondPlayer()

  // Player 1 elects to stop early. Player 2 will reach the spot on an exact roll.
  rollPair(g, 3, 3)
  walk(g, north + east, east)
  assert.equal(remaining(g), 4)
  assert.ok(stopToShoot(g))
  assert.equal(step(g, SHOT + north), false)
  attempts(false, true)
  advanceSecondPlayer()
  assert.equal(current(g).makes, 1)
  attempts(true, true)
  advanceSecondPlayer()
  assert.equal(current(g).makes, 0)
  attempts(false, false)

  assert.equal(current(g).makes, 3)
  assert.ok(shoot(g, true))
  assert.equal(current(g).makes, 4)
  assert.equal(shoot(g, true), false)
  assert.ok(unlocked(current(g)))
  pass('end')
  attempts(true, false)

  assert.equal(g.active, 0)
  assert.equal(g.round, 6)
  rollPair(g, 5, 2)
  walk(g, north, north, north, north)
  assert.equal(remaining(g), 3)
  assert.equal(g.phase, 'won')
  assert.equal(current(g).cell, FINISH)
  assert.equal(g.players[1].makes, 1)
  assert.equal(nextTurn(g), false)
  assert.equal(roll(g), false)
  assert.ok(isMatch(g))
})

test('restore accepts a saved move and rejects invalid board, dice, shooting and win states', () => {
  const g = newGame()
  rollPair(g, 2, 6)
  walk(g, northWest)
  assert.ok(isMatch(JSON.parse(JSON.stringify(g))))
  for (const invalid of [null, {}, { ...g, dice: [7, 1] }, { ...g, path: [-1] },
    { ...g, path: [FINISH, current(g).cell] }, { ...g, shots: [false,true] },
    { ...g, phase: 'shoot' }, { ...g, phase: 'won' }, { ...g, active: 2 }]) {
    assert.equal(isMatch(invalid), false)
  }
})
