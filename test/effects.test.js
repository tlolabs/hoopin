import test from 'node:test'
import assert from 'node:assert/strict'
import {BOARD, COLS, ROWS, START, TARGET, row} from '../src/board.js'
import {
  redCards, powerNames, penaltyDefaults, validEffects, applyRed,
  activePenalties, clearPenalty, givePower, usePower, goals, unlocked,
  needsShots, colorCount, creditBasket, creditColor, recordShot, touchSideline,
} from '../src/effects.js'

function match() {
  const players = [START, BOARD.indexOf('red')].map(cell => ({
    cell, makes:0, red:false, orange:false, ...penaltyDefaults(),
  }))
  const g = {players,active:1}
  const p = players[1]
  creditColor(p,'red')
  return {g,p,other:players[0],red:(id,rng) => applyRed(g,id,rng)}
}

test('21 distinct red cards apply to the landing player and survive a save', () => {
  assert.equal(new Set(redCards.map(c => c.id)).size,21)
  assert.equal(new Set(redCards.map(c => c.name)).size,21)
  for (const {id,description} of redCards) {
    const {p,other,red} = match()
    const before = structuredClone(other)
    assert.ok(description)
    assert.ok(red(id,() => .5))
    assert.deepEqual(other,before)
    assert.ok(validEffects(JSON.parse(JSON.stringify(p))),id)
  }
})

test('Backcourt Violation chooses a free space near Start and falls back to Start in those rows', () => {
  const first = (ROWS-3)*COLS
  for (const random of [0,.5,.999]) {
    const {p,other,red} = match()
    p.trail = [p.cell+COLS]
    other.cell = first
    red('teleport', () => random)
    assert.ok(row(p.cell) >= ROWS-3)
    assert.notEqual(p.cell,other.cell)
    assert.notEqual(p.cell,START)
    assert.deepEqual(p.trail,[])
    assert.equal(p.orange,false)
    red('teleport', () => assert.fail('no random draw needed'))
    assert.equal(p.cell,START)
  }
})

test('recorded steps retrace only as far as the first occupied space', () => {
  const {p,other,red} = match()
  p.trail = [p.cell+COLS+1,p.cell+COLS,p.cell+1]
  other.cell = p.trail[1]
  const destination = p.trail[2]
  red('back')
  assert.equal(p.cell,destination)
  assert.equal(p.trail.length,2)
  red('back')
  assert.equal(p.cell,destination)
})

test('a waived basket costs one existing credit or the next make, never a miss', () => {
  const {p,red} = match()
  assert.ok(creditBasket(p))
  red('waved')
  assert.equal(p.makes,0)
  assert.equal(p.waved,false)
  red('waved')
  assert.equal(recordShot(p,{made:false},[false]),false)
  assert.ok(p.waved)
  const shots = [false,true]
  assert.equal(recordShot(p,{made:true},shots),false)
  assert.deepEqual(shots,[false,false])
  assert.equal(p.makes,0)
  assert.ok(creditBasket(p))
  assert.equal(p.makes,1)
  assert.equal(clearPenalty(p,'waved'),false)
})

test('Off the Glass and Pressure Cooker require regular shot results even after four makes', () => {
  const {p,red} = match()
  // Legacy matches may only have the original boolean goal flags.
  Object.assign(p,{orange:true,makes:TARGET})
  assert.ok(unlocked(p))
  red('glass')
  red('pressure')
  assert.ok(needsShots(p))
  assert.equal(unlocked(p),false)
  recordShot(p,{made:true},[true])
  recordShot(p,{made:true},[true])
  assert.ok(p.glass && p.pressure)
  recordShot(p,{made:false,banked:true},[false])
  assert.ok(p.glass)
  recordShot(p,{made:true,banked:true},[false,true])
  assert.equal(p.glass,false)
  assert.ok(p.pressure)
  // A rebound can complete the pair of consecutive makes.
  recordShot(p,{made:true},[false,true,true])
  assert.equal(p.makes,TARGET)
  assert.equal(needsShots(p),false)
  assert.ok(unlocked(p))
})

test('Sideline Sprints needs two different edges and restarts on a fresh draw', () => {
  const {p,red} = match()
  Object.assign(p,{orange:true,makes:TARGET})
  red('sprints')
  touchSideline(p,START)
  touchSideline(p,COLS)
  touchSideline(p,2*COLS)
  assert.equal(p.sprints,2)
  red('sprints')
  touchSideline(p,2*COLS-1)
  assert.equal(p.sprints,1)
  assert.equal(unlocked(p),false)
  touchSideline(p,COLS)
  assert.ok(unlocked(p))
})

test('Technical Foul and Overturned Call respect each color and doubled requirements', () => {
  const {p,red} = match()
  red('technical')
  assert.equal(creditColor(p,'orange'),false)
  assert.equal(colorCount(p,'orange'),0)
  assert.ok(creditColor(p,'orange'))
  red('overtime',() => 0)
  assert.equal(goals(p).orange,2)
  red('technical')
  assert.equal(creditColor(p,'orange'),false)
  assert.equal(colorCount(p,'orange'),1)
  assert.ok(creditColor(p,'orange'))
  assert.equal(colorCount(p,'orange'),2)
  red('technical')
  assert.equal(colorCount(p,'orange'),0)
  assert.equal(p.orange,false)
  assert.ok(p.red)
  red('overturned')
  assert.equal(colorCount(p,'red'),0)
  assert.ok(creditColor(p,'red'))
  red('overturned')
  assert.equal(p.red,false)
})

test('Double Overtime doubles each goal only once and Coach’s Challenge clears just one', () => {
  const {p,red} = match()
  creditColor(p,'orange')
  p.makes = TARGET
  for (let i=0;i<4;i++) red('overtime',() => 0)
  assert.deepEqual(goals(p),{orange:2,red:2,makes:8})
  assert.deepEqual(p.doubled,['orange','red','makes'])
  assert.equal(p.makes,TARGET)
  assert.equal(colorCount(p,'orange'),1)
  assert.equal(colorCount(p,'red'),1)
  assert.equal(unlocked(p),false)
  creditColor(p,'orange')
  creditColor(p,'red')
  for (let i=0;i<TARGET;i++) assert.ok(creditBasket(p))
  assert.equal(creditBasket(p),false)
  assert.ok(unlocked(p))
  assert.equal(activePenalties(p).length,3)
  assert.ok(clearPenalty(p,'overtime:makes'))
  assert.deepEqual(goals(p),{orange:2,red:2,makes:4})
  assert.equal(p.makes,4)
  assert.ok(validEffects(p))
  assert.ok(unlocked(p))
})

test('Ejected clears position, basket count and both colors without undoing other effects', () => {
  const {p,red} = match()
  p.makes = 3
  creditColor(p,'orange')
  red('ankle')
  red('ejected')
  assert.equal(p.cell,START)
  assert.equal(p.makes,0)
  assert.equal(colorCount(p,'red'),0)
  assert.equal(colorCount(p,'orange'),0)
  assert.ok(p.sprained)
  assert.equal(clearPenalty(p,'ejected'),false)
})

test('Coach’s Challenge lists and removes each pending effect independently', () => {
  const {p,red} = match()
  const ids = ['skip','horizontal','opponent','lowest','waved','turnover','foul','press',
    'technical','pressure','loose','glass','sprints','ankle']
  for (const id of ids) red(id)
  assert.deepEqual(activePenalties(p).map(item => item.id),ids)
  for (const id of ids) {
    assert.ok(clearPenalty(p,id))
    assert.equal(clearPenalty(p,id),false)
    assert.ok(validEffects(p))
  }
  assert.deepEqual(activePenalties(p),[])
})

test('power-ups stack and are spent one at a time with validation on restore', () => {
  const {p,other} = match()
  for (const id of Object.keys(powerNames)) {
    assert.ok(givePower(p,id))
    assert.ok(givePower(p,id))
    assert.equal(other.powers[id],0)
    assert.ok(usePower(p,id))
    assert.equal(p.powers[id],1)
    assert.ok(usePower(p,id))
    assert.equal(usePower(p,id),false)
  }
  assert.equal(givePower(p,'unknown'),false)
  assert.equal(usePower(p,'constructor'),false)
  assert.ok(validEffects(p))
  for (const patch of [{foul:4},{press:3},{powers:{}},{doubled:['red','red']},{doubled:['finish']},
    {powers:{...p.powers,shield:-1}},{bonus:.5},{sprints:4},{loose:1},{makes:8}]) {
    assert.equal(validEffects({...p,...patch}),false)
  }
})
