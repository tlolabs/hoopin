import test from 'node:test'
import assert from 'node:assert/strict'
import { boardFor, COLS, FINISH, SHOT, START, TARGET } from '../src/board.js'
import { beginChallengeShot, current, isMatch, newGame, nextTurn, roll, shoot, step, teamProgress } from '../src/game.js'
import { choose } from '../src/orange.js'

const ready = { orange:true, red:true, makes:TARGET }
const lineup = (...ids) => ids.map((team,i) => ({team, name:'P' + (i + 1)}))

function roundTrip(g) {
  const saved = JSON.parse(JSON.stringify(g))
  assert.ok(isMatch(saved), 'restore ' + g.phase)
  assert.deepEqual(saved, g)
  return saved
}

// Put the acting player two steps from a target, then resolve it through real moves.
function land(g, target, goals, draw = 0) {
  Object.assign(current(g), goals, {cell:target + 2 * COLS})
  assert.ok(roll(g, () => 0))
  assert.ok(step(g, target + COLS))
  assert.ok(step(g, target, () => draw))
}

function cross(g, phase = 'end') {
  land(g, FINISH, ready)
  assert.equal(g.phase, phase)
  assert.equal(current(g).finished, true)
  roundTrip(g)
}

test('independent, cooperative and competing lineups cover every valid player and team count', () => {
  for (let n = 2; n <= 10; n++) {
    for (let teams = 0; teams <= Math.floor(n / 2); teams++) {
      const g = newGame(n, teams)
      assert.equal(g.teamCount, teams)
      g.players.forEach((p, i) => {
        assert.equal(p.team, teams ? i % teams + 1 : 0)
        assert.equal(p.finished, false)
      })
      roundTrip(g)
    }
    assert.throws(() => newGame(n, Math.floor(n / 2) + 1), RangeError)
  }
  assert.equal(newGame().teamCount, 0)
  const custom = newGame(5, 2, lineup(2, 2, 1, 1, 1))
  assert.deepEqual(teamProgress(custom, 1).members.map(p => p.name), ['P3','P4','P5'])
  roundTrip(custom)
})

test('setup and restore reject invalid team counts, IDs and one-member teams', () => {
  for (const n of [-1, 1.5, '2', 6]) {
    assert.throws(() => newGame(10, n), RangeError)
    assert.equal(isMatch({...newGame(10, 2), teamCount:n}), false)
  }
  for (const ids of [[1,1,1,2], [1,1,1,1], [0,1,2,2], [1,1,2,3], [1,1,2,1.5], [1,1,2,'2']]) {
    assert.throws(() => newGame(4, 2, lineup(...ids)), RangeError)
    const g = newGame(4, 2)
    g.players.forEach((p,i) => { p.team = ids[i] })
    assert.equal(isMatch(g), false)
  }
  assert.throws(() => newGame(2, 0, lineup(1,1)), RangeError)
})

test('a qualified teammate can cross early but cannot lend a color or basket to a teammate', () => {
  for (const missing of [{orange:false}, {red:false}, {makes:TARGET - 1}]) {
    const g = newGame(2, 1)
    cross(g)
    assert.ok(nextTurn(g))
    land(g, FINISH, {...ready, ...missing})
    assert.equal(g.phase, 'end')
    assert.equal(current(g).finished, false)
    assert.deepEqual(teamProgress(g,1), {members:g.players, ready:1, finished:1, won:false})
    roundTrip(g)
    assert.ok(nextTurn(g))
    assert.equal(g.active, 1)
    assert.equal(g.round, 2)
    cross(g, 'won')
    assert.equal(nextTurn(g), false)
  }
})

test('one finisher on each team cannot combine into a win, even if everyone qualifies', () => {
  const g = newGame(4, 2)
  g.players.forEach(p => Object.assign(p, ready))
  cross(g)
  assert.ok(nextTurn(g))
  cross(g)
  for (const id of [1,2]) {
    const { ready, finished, won } = teamProgress(g,id)
    assert.deepEqual([ready, finished, won], [2,1,false])
  }
  assert.ok(nextTurn(g))
  cross(g, 'won')
  assert.ok(teamProgress(g,1).won)
  assert.equal(teamProgress(g,2).won, false)
  assert.equal(g.players[3].cell, START)
  assert.equal(isMatch({...g, active:3, phase:'roll'}), false)
})

test('only two members need to cross once all personal goals are complete', () => {
  const g = newGame(5, 2, lineup(2,2,2,1,1))
  Object.assign(g.players[2], ready)
  cross(g)
  assert.ok(nextTurn(g))
  cross(g, 'won')
  assert.equal(g.players[2].finished, false)
  assert.equal(teamProgress(g,2).ready, 3)
  assert.equal(teamProgress(g,2).finished, 2)
  assert.equal(teamProgress(g,1).ready, 0)
})

function waitingForLastPlayer() {
  const g = newGame(3, 1)
  cross(g)
  assert.ok(nextTurn(g))
  cross(g)
  assert.ok(nextTurn(g))
  assert.equal(g.active, 2)
  assert.equal(teamProgress(g,1).won, false)
  return roundTrip(g)
}

test('two finishers sit out on wrap and the last teammate can win with a fourth three-pointer', () => {
  const g = waitingForLastPlayer()
  land(g, SHOT, {...ready, makes:TARGET - 1})
  assert.ok(shoot(g, false))
  assert.ok(shoot(g, false))
  assert.equal(g.phase, 'end')
  assert.ok(nextTurn(g))
  assert.equal(g.round, 2)
  assert.equal(g.active, 2)
  assert.equal(g.phase, 'shoot')
  const resumed = roundTrip(g)
  assert.ok(shoot(resumed, true))
  assert.equal(resumed.phase, 'won')
  assert.equal(current(resumed).finished, false)
  assert.ok(teamProgress(resumed,1).won)
  assert.equal(nextTurn(resumed), false)
  roundTrip(resumed)
})

test('the final red or orange landing still requires card confirmation before team victory', () => {
  for (const color of ['red','orange']) {
    const g = waitingForLastPlayer()
    land(g, boardFor(g.players.length).indexOf(color), {...ready, [color]:false})
    assert.equal(current(g)[color], true)
    assert.equal(g.phase, 'card')
    const resumed = roundTrip(g)
    if (color === 'orange') {
      assert.equal(resumed.challenge.id, 1)
      assert.equal(nextTurn(resumed), false)
      assert.ok(beginChallengeShot(resumed))
      roundTrip(resumed)
      assert.ok(shoot(resumed, true))
      assert.equal(resumed.phase, 'card')
      assert.ok(resumed.challenge.done)
      assert.equal(current(resumed).bonus, 3)
      roundTrip(resumed)
    }
    assert.ok(nextTurn(resumed))
    assert.equal(resumed.phase, 'won')
    assert.equal(resumed.active, 2)
    assert.equal(resumed.round, 1)
    assert.equal(nextTurn(resumed), false)
    roundTrip(resumed)
  }
})

test('a shootout qualifying both teams preserves the acting team’s win on reload', () => {
  const g = newGame(6, 2)
  for (const p of g.players.slice(2)) Object.assign(p, ready, {cell:FINISH, finished:true})
  Object.assign(g.players[0], ready, {makes:TARGET-1})
  g.active = 1
  land(g, boardFor(g.players.length).indexOf('orange'), {...ready, orange:false}, 9.5 / 40)
  assert.equal(g.challenge.id, 10)
  assert.ok(choose(g, 0))
  for (const made of [false,false,false,true,true,true]) {
    assert.ok(beginChallengeShot(g))
    assert.ok(shoot(g, made))
  }
  assert.ok(teamProgress(g,1).won && teamProgress(g,2).won)
  const resumed = roundTrip(g)
  assert.ok(nextTurn(resumed))
  assert.equal(resumed.phase, 'won')
  assert.equal(current(roundTrip(resumed)).team, 2)
  current(resumed).makes--
  assert.equal(isMatch(resumed), false, 'the selected team must still qualify')
})

test('a red card revoking the last goal prevents a premature team victory', () => {
  const g = waitingForLastPlayer()
  land(g, boardFor(g.players.length).indexOf('red'), {...ready, red:false}, 13.5 / 21)
  assert.equal(g.penalty, 'overturned')
  assert.ok(teamProgress(g).won)
  assert.ok(nextTurn(g))
  assert.equal(current(g).red, false)
  assert.equal(teamProgress(g).won, false)
  assert.equal(g.phase, 'roll')
  assert.equal(g.round, 2)
  roundTrip(g)
})

test('restore rejects bogus finishers, premature victory, and a finished player taking a turn', () => {
  const g = newGame(2,1)
  cross(g)
  assert.equal(isMatch({...g, phase:'won'}), false)
  assert.equal(isMatch({...g, phase:'roll'}), false)
  for (const patch of [{cell:START}, {finished:1}, {red:false}, {orange:false}, {makes:3}]) {
    const invalid = structuredClone(g)
    Object.assign(current(invalid), patch)
    assert.equal(isMatch(invalid), false)
  }
  assert.ok(nextTurn(g))
  cross(g, 'won')
  assert.equal(isMatch({...g, phase:'end'}), false)
})
