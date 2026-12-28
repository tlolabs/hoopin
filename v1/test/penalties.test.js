import test from 'node:test'
import assert from 'node:assert/strict'
import { boardFor, COLS, FINISH, START, TARGET } from '../src/board.js'
import { current, isMatch, legalMoves, movePicker, newGame, nextTurn, remaining, roll, step } from '../src/game.js'
import { redCards } from '../src/effects.js'
import { relocate } from '../src/occupancy.js'

const red = START - COLS
// Two reds in the same row let Defensive Slides reach a second fresh red.
const leftRed = 2 * COLS + 1
const rightRed = leftRed + 6
const across = Array.from({length:6}, (_,i) => leftRed + 1 + i)

function resume(g) {
  const saved = JSON.parse(JSON.stringify(g))
  assert.ok(isMatch(saved))
  return saved
}

function draw(g, penalty, route = [START + 1, red]) {
  const index = redCards.findIndex(card => card.id === penalty)
  assert.ok(index >= 0)
  assert.ok(roll(g, () => route.length===6 ? .4 : 0))
  for (const cell of route.slice(0,-1)) assert.ok(step(g, cell))
  assert.ok(step(g, route.at(-1), () => (index + .5) / redCards.length))
  assert.equal(g.phase, 'card')
  assert.equal(current(g).red, true)
  assert.equal(g.penalty, penalty)
  assert.equal(resume(g).penalty, penalty)
  assert.ok(nextTurn(g))
}

// Cross red when it is open, otherwise use the neighboring lane.
function playOthers(g) {
  for (let i = 1; i < g.players.length; i++) {
    assert.equal(g.active, i)
    assert.ok(roll(g, () => 0))
    const via = legalMoves(g).includes(red) ? red : START + 1
    assert.ok(step(g, via, () => assert.fail('drew during transit')))
    assert.ok(step(g, START))
    assert.equal(current(g).red, false)
    assert.ok(nextTurn(g))
  }
}

test('consecutive backs retrace actual steps across turns without resolving another card', () => {
  // Four players bring both red spaces near Start into play.
  const g = newGame(4)
  assert.ok(roll(g, () => .25))
  for (const cell of [START - 1, START - 2, START - 1, red - 1]) assert.ok(step(g, cell))
  assert.ok(nextTurn(g))
  playOthers(g)
  const saved = resume(g)
  draw(saved, 'back', [red - COLS, red])
  assert.equal(saved.players[0].cell, START - 1)
  assert.equal(boardFor(saved.players.length)[START - 1], 'orange')
  assert.equal(saved.players[0].orange, false)
  assert.equal(saved.players[0].red, true)
  assert.equal(saved.active, 1)
  assert.equal(saved.phase, 'roll')
  playOthers(saved)
  draw(saved, 'back', [red - 2, red - COLS - 3])
  assert.equal(saved.players[0].cell, START - 2)

  const short = newGame()
  draw(short, 'back')
  assert.equal(short.players[0].cell, START)
})

test('return to Start preserves the player’s goals', () => {
  const g = newGame()
  Object.assign(current(g), { cell:red - 2 * COLS, orange:true, makes:3 })
  draw(g, 'start', [red - COLS, red])
  const p = resume(g).players[0]
  assert.equal(p.cell, START)
  assert.ok(p.red && p.orange)
  assert.equal(p.makes, 3)
})

test('skip passes over exactly one turn, including when both players draw it', () => {
  const g = newGame()
  draw(g, 'skip')
  playOthers(g)
  assert.equal(g.round, 2)
  playOthers(g)
  assert.equal(g.round, 3)
  assert.equal(g.active, 0)

  const both = newGame()
  draw(both, 'skip')
  const secondRed = boardFor(both.players.length).findIndex((type,n) => type==='red' && n!==red)
  current(both).cell = secondRed + 2*COLS
  draw(both, 'skip', [secondRed + COLS, secondRed])
  assert.equal(both.round, 3)
  assert.equal(both.active, 0)
  assert.equal(both.phase, 'roll')
})

test('the last active teammate loses exactly one round on a skip', () => {
  const g = newGame(2,1)
  Object.assign(g.players[1], { cell:FINISH, finished:true, orange:true, red:true, makes:TARGET })
  draw(g, 'skip')
  assert.equal(g.round, 3)
  assert.equal(g.active, 0)
  assert.equal(g.phase, 'roll')
  assert.ok(isMatch(g))
})

test('horizontal blocks all vertical and diagonal steps for only the next two rounds', () => {
  const g = newGame()
  draw(g, 'horizontal')
  for (const round of [2,3]) {
    playOthers(g)
    assert.equal(g.round, round)
    assert.ok(roll(g, () => 0))
    for (const dz of [-COLS, COLS]) {
      for (const dx of [-1,0,1]) assert.equal(step(g, current(g).cell + dz + dx), false)
    }
    assert.equal(remaining(g), 2)
    assert.ok(step(g, red + 1))
    assert.ok(step(g, red + 2))
    assert.ok(nextTurn(g))
  }
  playOthers(g)
  assert.ok(roll(g, () => 0))
  assert.ok(step(g, red + 2 - COLS))
})

test('a second red landing can affect the roll while the horizontal limit is still active', () => {
  const g = newGame(10)
  current(g).cell = leftRed + 2 * COLS
  draw(g, 'horizontal', [leftRed + COLS, leftRed])
  playOthers(g)
  draw(g, 'lowest', across)
  const saved = resume(g)
  playOthers(saved)
  saved.golden = [0,1,2]
  assert.ok(roll(saved, () => 0))
  assert.deepEqual(saved.dice, [1,1,1])
  assert.equal(step(saved, rightRed + COLS), false)
  assert.equal(remaining(saved), 1)
  assert.ok(step(saved, rightRed - 1))
  assert.equal(saved.phase, 'end')
  assert.equal(current(saved).heat, 1)
})

test('renewing horizontal on red keeps the original opponent countdown', () => {
  const g = newGame(10)
  draw(g, 'horizontal')
  playOthers(g)
  // A swap can move the restricted player to a row with two unused reds.
  assert.ok(relocate(g, current(g), leftRed + 2))
  draw(g, 'opponent', [leftRed + 1, leftRed])
  playOthers(g)
  assert.equal(movePicker(g), g.players[1])
  draw(g, 'horizontal', across)
  const saved = resume(g)
  for (const picker of [1,0]) {
    playOthers(saved)
    assert.ok(roll(saved, () => 0))
    assert.equal(movePicker(saved), saved.players[picker])
    const { cell } = current(saved)
    assert.deepEqual(legalMoves(saved), [cell - 1, cell + 1])
    assert.ok(step(saved, rightRed - 1))
    assert.ok(step(saved, rightRed - 2))
    assert.ok(nextTurn(saved))
  }
  playOthers(saved)
  assert.ok(roll(saved, () => 0))
  assert.ok(step(saved, rightRed - 2 - COLS))
})

test('the next opponent chooses moves for two turns while the penalized player keeps the piece', () => {
  const teams = [1,1,2,2].map(team => ({team}))
  for (const [g, picker] of [[newGame(),1], [newGame(4,2,teams),2], [newGame(2,1),1]]) {
    draw(g, 'opponent')
    for (let turn = 0; turn < 2; turn++) {
      playOthers(g)
      assert.equal(g.active, 0)
      assert.ok(roll(g, () => 0))
      assert.equal(movePicker(g), g.players[picker])
      assert.ok(step(g, red + 1))
      assert.equal(g.players[0].cell, red + 1)
      assert.equal(movePicker(g).cell, START)
      assert.ok(step(g, red + 2))
      assert.ok(nextTurn(g))
    }
    playOthers(g)
    assert.ok(roll(g, () => 0))
    assert.equal(movePicker(g), current(g))
  }
})

test('three dice give only the lowest value once, including ties and saved moves', () => {
  for (const dice of [[6,2,4], [1,1,5], [5,4,2]]) {
    const g = newGame()
    draw(g, 'lowest')
    playOthers(g)
    let i = 0
    assert.ok(roll(g, () => (dice[i++] - .5) / 6))
    assert.deepEqual(g.dice, dice)
    const saved = resume(g)
    assert.equal(roll(saved), false)
    assert.equal(remaining(saved), Math.min(...dice))
    saved.golden = [0,1,2]
    for (let j = 1; j <= Math.min(...dice); j++) assert.ok(step(saved, red + j))
    assert.equal(saved.phase, 'end')
    assert.equal(current(saved).heat, 1)
    const after = resume(saved)
    assert.ok(nextTurn(after))
    playOthers(after)
    assert.ok(roll(after, () => .5))
    assert.deepEqual(after.dice, [4,4])
    assert.equal(remaining(after), 8)
  }
})

test('restore rejects invalid penalty cards and three-die rolls', () => {
  const g = newGame()
  assert.equal(isMatch({...g, penalty:'skip'}), false)
  assert.equal(isMatch({...g, dice:[3,3,3]}), false)
  assert.ok(roll(g, () => 0))
  assert.ok(step(g, START + 1))
  assert.ok(step(g, red, () => 0))
  assert.ok(isMatch(g))
  for (const penalty of [null, 'unknown']) assert.equal(isMatch({...g, penalty}), false)
  for (const dice of [[2,0,3], [2,1,3]]) assert.equal(isMatch({...g, dice}), false)
})
