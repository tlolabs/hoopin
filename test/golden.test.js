import test from 'node:test'
import assert from 'node:assert/strict'
import { COLS, FINISH, SHOTS, START, TARGET } from '../src/board.js'
import { activePenalties, givePower } from '../src/effects.js'
import { activate, beginChallengeShot, current, isMatch, migrate, moveInstead,
  newGame, nextTurn, remaining, roll, shoot, shootingSpot, step } from '../src/game.js'
import { goldenCards } from '../src/rewards.js'

function reload(g) {
  const copy=migrate(JSON.parse(JSON.stringify(g)),()=>assert.fail('redrew on reload'))
  assert.ok(isMatch(copy), 'resume '+g.phase)
  assert.deepEqual(copy,g)
  return copy
}

function blocked(g,id,value) {
  const before=structuredClone(g)
  assert.equal(activate(g,id,value),false)
  assert.deepEqual(g,before)
}

test('each golden draw settles once, with On Fire filling Heat immediately',()=>{
  const ids=['touch','pass','clean','fire','perfect','ticket']
  assert.deepEqual(goldenCards.map(card=>card.id),ids)
  for (const [index,id] of ids.entries()) {
    const g=newGame()
    g.golden=[0,1,START+2]
    current(g).heat=2
    assert.ok(roll(g,()=>0))
    assert.ok(step(g,START+1))
    assert.ok(step(g,START+2,()=>(index+.5)/ids.length))
    assert.equal(g.phase,'card')
    assert.equal(g.goldenCard,id)
    assert.equal(isMatch({...g,goldenCard:'unknown'}),false)
    const saved=reload(g)
    const p=current(saved)
    assert.equal(p.heat,id==='fire'?5:2)
    assert.equal(p.powers[id],id==='fire'?undefined:1)
    const earned=structuredClone(p.powers)
    assert.ok(nextTurn(saved))
    assert.equal(saved.goldenCard,null)
    assert.deepEqual(saved.players[0].powers,earned)
    assert.equal(saved.players[1].heat,0)
    reload(saved)
  }
})

test('Golden Touch survives a miss and a waved basket, then doubles only one regular make',()=>{
  let g=newGame()
  const p=current(g)
  Object.assign(p,{cell:SHOTS[1],waved:true,pressure:true})
  givePower(p,'touch')
  givePower(p,'touch')
  blocked(g,'touch')
  g.phase='shoot'
  assert.ok(activate(g,'touch'))
  blocked(g,'touch')
  assert.ok(shoot(g,false))
  assert.ok(shoot(g,true))
  assert.equal(p.makes,0)
  assert.equal(p.goldenTouch,true)
  assert.ok(nextTurn(g))
  assert.ok(roll(g,()=>0))
  assert.ok(step(g,START+1))
  assert.ok(step(g,START))
  assert.ok(nextTurn(g))
  g=reload(g)
  assert.ok(shoot(g,true))
  assert.equal(current(g).makes,2)
  assert.equal(current(g).powers.touch,1)
  assert.equal(current(g).goldenTouch,false)
  assert.equal(current(g).pressure,true)
  assert.ok(shoot(g,true))
  assert.equal(current(g).makes,3)
  assert.equal(current(g).pressure,false)
  reload(g)
})

test('an orange challenge cannot use or consume golden powers',()=>{
  const g=newGame()
  const p=current(g)
  for (const id of ['touch','clean','ticket']) givePower(p,id)
  p.glass=true
  assert.ok(roll(g,()=>0))
  assert.ok(step(g,START-COLS))
  assert.ok(step(g,START-2*COLS+1,()=>0))
  assert.ok(beginChallengeShot(g))
  blocked(g,'clean')
  blocked(g,'ticket','red')
  blocked(g,'touch')
  p.goldenTouch=true
  assert.ok(shoot(g,true))
  assert.equal(p.goldenTouch,true)
  assert.equal(p.makes,0)
  reload(g)
})

test('Courtside Pass takes open or occupied spots and never grants another roll',()=>{
  for (const occupied of [true,false]) {
    const g=newGame()
    const [p,q]=g.players
    Object.assign(p,{cell:START+1,trail:[START],bonus:3})
    if (occupied) Object.assign(q,{cell:SHOTS[3],trail:[SHOTS[3]+1],makes:2})
    givePower(p,'pass')
    blocked(g,'pass',START)
    assert.ok(activate(g,'pass',SHOTS[3]))
    assert.equal(shootingSpot(g),3)
    assert.equal(q.cell,occupied?START+1:START)
    assert.equal(q.makes,occupied?2:0)
    assert.deepEqual([p.trail,q.trail],[[],[]])
    assert.equal(p.powers.pass,0)
    assert.equal(p.bonus,3)
    assert.deepEqual(g.spent,[])
    const saved=reload(g)
    assert.equal(moveInstead(saved),false)
    assert.ok(shoot(saved,true))
    assert.ok(shoot(saved,false))
    assert.equal(saved.phase,'end')
  }
})

test('Courtside Pass and Perfect Play cannot bypass a forced roll or replace one already made',()=>{
  const g=newGame()
  const p=current(g)
  p.cell=SHOTS[0]
  givePower(p,'pass')
  givePower(p,'perfect')
  blocked(g,'pass',p.cell)
  for (const penalty of [{foul:1},{foul:0,turnover:true}]) {
    Object.assign(p,penalty)
    blocked(g,'pass',SHOTS[1])
    blocked(g,'perfect',6)
  }
  p.turnover=false
  assert.ok(roll(g,()=>0))
  blocked(g,'pass',SHOTS[1])
  blocked(g,'perfect',6)
})

test('Clean Slate clears restrictions and doubled goals without restoring lost progress',()=>{
  const g=newGame()
  const p=current(g)
  givePower(p,'clean')
  blocked(g,'clean')
  Object.assign(p,{doubled:['orange','red','makes'],makes:6,red:true,redCount:2,
    sprints:3,press:2,opponentTurns:1,technical:true,turnover:true,sprained:true,heat:3})
  assert.ok(activate(g,'clean'))
  assert.deepEqual(activePenalties(p),[])
  assert.equal(p.makes,TARGET)
  assert.equal(p.redCount,1)
  assert.equal(p.orangeCount,0)
  assert.equal(p.heat,3)
  assert.equal(p.powers.clean,0)
  reload(g)
})

test('Perfect Play picks one to twelve steps and preserves the next roll’s modifiers',()=>{
  for (let count=1;count<=12;count++) {
    const g=newGame(2,0,undefined,()=>0)
    const p=current(g)
    Object.assign(p,{bonus:4,lowest:true})
    for (const id of ['perfect','reroll','change']) givePower(p,id)
    for (const n of [0,13,3.5,'2']) blocked(g,'perfect',n)
    assert.ok(activate(g,'perfect',count))
    assert.equal(p.powers.perfect,0)
    assert.equal(p.bonus,4)
    assert.equal(remaining(g),count)
    const resumed=reload(g)
    blocked(resumed,'reroll')
    blocked(resumed,'change',{index:0,face:2})
    for (let i=0;i<count;i++) assert.ok(step(resumed,i%2?START:START+1))
    assert.equal(remaining(resumed),0)
    assert.equal(current(resumed).bonus,4)
    assert.equal(current(resumed).lowest,true)
    reload(resumed)
  }
})

test('a Golden Ticket covers one missing color credit and leaves Technical Foul pending',()=>{
  const g=newGame()
  const p=current(g)
  Object.assign(p,{doubled:['orange'],technical:true,red:true})
  givePower(p,'ticket')
  givePower(p,'ticket')
  blocked(g,'ticket','red')
  blocked(g,'ticket','makes')
  assert.ok(activate(g,'ticket','orange'))
  assert.equal(p.orangeCount,1)
  assert.equal(p.technical,true)
  assert.equal(p.powers.ticket,1)
  const resumed=reload(g)
  assert.ok(activate(resumed,'ticket','orange'))
  assert.equal(current(resumed).orangeCount,2)
  assert.equal(current(resumed).technical,true)
  assert.deepEqual(resumed.spent,[])
  reload(resumed)
})

test('Clean Slate and Golden Ticket can complete a team win immediately',()=>{
  for (const id of ['clean','ticket']) {
    const g=newGame(3,1)
    for (const p of g.players) Object.assign(p,{red:true,orange:true,makes:TARGET})
    for (const p of g.players.slice(1)) Object.assign(p,{finished:true,cell:FINISH})
    Object.assign(current(g),{cell:SHOTS[2],glass:id==='clean',red:id==='clean'})
    g.phase=id==='clean'?'shoot':'roll'
    givePower(current(g),id)
    assert.ok(activate(g,id,'red'))
    assert.equal(g.phase,'won')
    assert.equal(current(g).powers[id],0)
    reload(g)
  }
})
