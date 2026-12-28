import test from 'node:test'
import assert from 'node:assert/strict'
import {COLS, SHOT, START, TARGET} from '../src/board.js'
import {applyRed, givePower, redCards} from '../src/effects.js'
import {choose} from '../src/orange.js'
import {
  activate, canUse, current, isMatch, legalMoves, newGame, nextTurn,
  remaining, roll, shoot, step, unlocked,
} from '../src/game.js'

function save(g) {
  const copy = JSON.parse(JSON.stringify(g))
  assert.ok(isMatch(copy), 'resume '+g.phase)
  return copy
}

function dice(g,...faces) {
  let i = 0
  assert.ok(roll(g, () => (faces[i++] - .5)/6))
  assert.deepEqual(g.dice, faces)
}

function walk(g,...cells) {
  for (const cell of cells) assert.ok(step(g,cell), 'step to '+cell)
}

// A two-step trip from the entrance and back, leaving the court clear.
function pass(g) {
  assert.equal(current(g).cell,START)
  dice(g,1,1)
  walk(g,START-COLS+1,START)
  assert.ok(nextTurn(g))
}

function draw(g,id) {
  const i = redCards.findIndex(card => card.id===id)
  dice(g,1,1)
  walk(g,START+1)
  assert.ok(step(g,START-COLS,() => (i+.5)/redCards.length))
  assert.equal(g.penalty,id)
}

test('Flagrant Foul draws two distinct red cards and ages previous effects only once', () => {
  const g = newGame()
  current(g).opponentTurns = 2
  draw(g,'flagrant')
  // Force Defensive Slides followed by Full-Court Press.
  const choices = [3.5/20,9.5/19]
  assert.ok(nextTurn(g,[],false,() => choices.shift()))
  assert.equal(g.penalty,'horizontal')
  assert.deepEqual(g.followUps,['press'])
  const resumed = save(g)
  assert.ok(nextTurn(resumed))
  assert.equal(resumed.penalty,'press')
  assert.ok(nextTurn(resumed))
  assert.equal(resumed.active,1)
  const p = resumed.players[0]
  assert.equal(p.opponentTurns,1)
  assert.equal(p.horizontal,2)
  assert.equal(p.press,2)
  save(resumed)
})

test('a shield can block the draw itself or the second card after the first has moved you', () => {
  for (const blockFirst of [true,false]) {
    const g = newGame()
    givePower(current(g),'shield')
    assert.equal(activate(g,'shield'),false)
    draw(g,'flagrant')
    if (!blockFirst) {
      assert.ok(nextTurn(g,[],false,() => 0))
      assert.equal(g.penalty,'back')
      assert.ok(nextTurn(g))
      assert.equal(current(g).cell,START)
      assert.equal(g.penalty,'start')
    }
    const resumed = save(g)
    assert.ok(activate(resumed,'shield'))
    assert.equal(resumed.active,1)
    assert.equal(resumed.penalty,null)
    assert.equal(resumed.players[0].powers.shield,0)
    assert.equal(resumed.players[0].red,true)
    assert.equal(resumed.players[0].cell,blockFirst ? START-COLS : START)
  }
})

test('Foul Trouble releases on doubles or after three failed attempts', () => {
  for (const release of [true,false]) {
    const g = newGame()
    applyRed(g,'foul')
    for (let i=0;i<(release?1:3);i++) {
      dice(g,1,2)
      assert.equal(g.phase,'end')
      assert.equal(current(g).foul,2-i)
      assert.equal(step(g,START-1),false)
      save(g)
      assert.ok(nextTurn(g))
      pass(g)
    }
    dice(g,3,release ? 3 : 4)
    assert.equal(current(g).foul,0)
    assert.equal(remaining(g),release?6:7)
    assert.equal(g.phase,'move')
  }
})

test('Turnover awards a bonus move to a rival and resumes the normal turn order', () => {
  const g = newGame(4,2,[1,1,2,2].map(team => ({team})))
  applyRed(g,'turnover')
  dice(g,1,1)
  assert.equal(g.active,2)
  walk(g,START+1,START+2)
  const resumed = save(g)
  assert.ok(nextTurn(resumed))
  assert.equal(resumed.active,1)
  pass(resumed)
  assert.equal(resumed.active,2)
  assert.equal(current(resumed).cell,START+2)
  assert.equal(resumed.players[0].cell,START)
  assert.equal(resumed.players[0].turnover,false)
  dice(resumed,1,2)
})

test('Full-Court Press waits out a horizontal limit, then stops at the baseline', () => {
  const g = newGame()
  const p = current(g)
  const from = START - 4*COLS - 2
  Object.assign(p,{cell:from,horizontal:1})
  applyRed(g,'press')
  dice(g,1,1)
  assert.deepEqual(legalMoves(g),[from-1,from+1])
  walk(g,from+1,from)
  assert.ok(nextTurn(g))
  pass(g)
  assert.equal(p.press,2)
  dice(g,1,1)
  assert.deepEqual(legalMoves(g),[from+COLS-1,from+COLS,from+COLS+1])
  walk(g,from+COLS+1,from+2*COLS+1)
  assert.ok(nextTurn(g))
  pass(g)
  assert.equal(p.press,1)
  dice(g,5,6)
  walk(g,START-COLS-1,START)
  assert.equal(g.phase,'end')
  assert.equal(remaining(g),9)
  assert.ok(nextTurn(g))
  assert.equal(p.press,0)
})

test('Loose Ball randomizes each legal step and records the actual path', () => {
  const g = newGame()
  const p = current(g)
  applyRed(g,'loose')
  g.players[1].cell = START-COLS-1
  dice(g,1,1)
  assert.ok(step(g,START+1,() => 0))
  assert.equal(p.cell,START-COLS)
  const options = legalMoves(g)
  assert.ok(step(g,p.cell+1,() => (options.indexOf(START)+.5)/options.length))
  assert.equal(p.cell,START)
  assert.deepEqual(p.trail,[START,START-COLS])
  assert.ok(nextTurn(g))
  assert.equal(p.loose,false)
})

test('Sprained Ankle survives a three-die penalty, and movement bonuses never reduce a turn to zero', () => {
  const g = newGame()
  const p = current(g)
  applyRed(g,'ankle')
  applyRed(g,'lowest')
  p.bonus = -5
  dice(g,4,2,6)
  assert.equal(remaining(g),1)
  walk(g,START+1)
  assert.ok(nextTurn(g))
  pass(g)
  dice(g,5)
  assert.equal(remaining(g),5)
  save(g)
})

test('Sideline Sprints ignores crossings and records stops on opposite sides', () => {
  const g = newGame()
  const p = current(g)
  const left = 9*COLS
  Object.assign(p,{cell:left+1,red:true,orange:true,makes:TARGET})
  applyRed(g,'sprints')
  dice(g,1,1)
  walk(g,left,left+1)
  assert.equal(p.sprints,3)
  assert.ok(nextTurn(g))
  pass(g)
  dice(g,1,1)
  walk(g,left+COLS+1,left)
  assert.equal(p.sprints,2)
  assert.equal(unlocked(p),false)
  assert.ok(nextTurn(g))
  pass(g)
  dice(g,5,5)
  for (let i=1;i<COLS;i++) walk(g,left+i)
  assert.equal(p.sprints,0)
  assert.ok(unlocked(p))
})

test('a saved Offensive Rebound can clear two extra shooting requirements after four makes', () => {
  const g = newGame()
  const p = current(g)
  Object.assign(p,{cell:SHOT+2*COLS,makes:TARGET,red:true,orange:true})
  applyRed(g,'pressure')
  applyRed(g,'glass')
  givePower(p,'rebound')
  dice(g,1,1)
  walk(g,SHOT+COLS,SHOT)
  assert.equal(g.phase,'shoot')
  assert.ok(shoot(g,false))
  assert.equal(activate(g,'rebound'),false)
  assert.ok(shoot(g,true))
  assert.ok(activate(g,'rebound'))
  const resumed = save(g)
  assert.ok(shoot(resumed,{made:true,banked:true}))
  assert.equal(resumed.phase,'end')
  assert.ok(unlocked(current(resumed)))
  assert.equal(current(resumed).makes,TARGET)
  assert.equal(current(resumed).powers.rebound,0)
  save(resumed)
})

test('die changes and rerolls are single-use and lock in the accepted result', () => {
  for (const id of ['change','reroll']) {
    const g = newGame()
    const p = current(g)
    givePower(p,'reroll')
    givePower(p,'change')
    assert.equal(canUse(g,id),false)
    dice(g,1,2)
    assert.equal(activate(g,'change',{index:2,face:5}),false)
    assert.equal(activate(g,'change',{index:0,face:7}),false)
    assert.ok(activate(g,id,{index:1,face:6},() => .99))
    assert.equal(remaining(g),id==='change'?7:12)
    assert.equal(p.powers[id],0)
    const resumed = save(g)
    assert.equal(canUse(resumed,'reroll'),false)
    assert.equal(canUse(resumed,'change'),false)
  }
})

test('Move Bank saves exactly the unused steps for one future roll, including a long saved path', () => {
  const g = newGame()
  const p = current(g)
  givePower(p,'bank')
  dice(g,5,6)
  assert.equal(activate(g,'bank'),false)
  walk(g,START+1)
  assert.ok(activate(g,'bank'))
  assert.equal(p.bonus,10)
  assert.equal(p.powers.bank,0)
  assert.ok(nextTurn(g))
  pass(g)
  dice(g,6,6)
  assert.equal(remaining(g),22)
  assert.equal(p.bonus,0)
  for (let i=0;i<8;i++) walk(g,START+2,START+1)
  assert.equal(remaining(save(g)),6)
})

test('Early Stop draws the current orange card and Pass the Rock advances exactly one seat early', () => {
  const g = newGame(3)
  givePower(current(g),'stop')
  dice(g,5,5)
  walk(g,START-1)
  assert.ok(activate(g,'stop',null,() => 5.5/40))
  assert.equal(g.challenge.id,6)
  assert.equal(current(g).orange,true)
  assert.equal(current(g).powers.stop,0)
  assert.equal(choose(g,g.active),false)
  assert.ok(choose(g,2))
  assert.ok(nextTurn(g))
  assert.equal(g.active,2)
  const resumed = save(g)
  pass(resumed)
  assert.equal(resumed.active,1)
  pass(resumed)
  assert.equal(resumed.active,0)
  assert.equal(resumed.round,2)
})

test('MVP exchanges for exactly one of its five named powers', () => {
  const g = newGame()
  const p = current(g)
  for (const id of ['shield','reroll','stop','rebound','bank']) {
    givePower(p,'mvp')
    assert.equal(activate(g,'mvp','change'),false)
    assert.equal(activate(g,'mvp','mvp'),false)
    assert.ok(activate(g,'mvp',id))
    assert.equal(p.powers.mvp,0)
    assert.equal(p.powers[id],1)
    assert.equal(activate(g,'mvp',id),false)
  }
  save(g)
})
