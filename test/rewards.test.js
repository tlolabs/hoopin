import test from 'node:test'
import assert from 'node:assert/strict'
import { BOARD, boardFor, COLS, FINISH, SHOTS, START, neighbors } from '../src/board.js'
import { activate, canMoveInstead, current, isMatch, migrate, moveInstead, newGame,
  nextTurn, remaining, roll, shoot, spendHeat, step, stopToShoot } from '../src/game.js'
import { givePower } from '../src/effects.js'
import { choose } from '../src/orange.js'
import { relocate } from '../src/occupancy.js'

const zero=()=>0
const fresh=()=>newGame(2,0,undefined,zero)
const cells=(color,count=2)=>boardFor(count).flatMap((kind,n)=>kind===color?[n]:[])
const noDraw=()=>assert.fail('an inactive or crossed tile drew a reward')
function resume(g) {
  const restored=migrate(JSON.parse(JSON.stringify(g)),noDraw)
  assert.ok(isMatch(restored))
  assert.deepEqual(restored,g)
  return restored
}

test('all players share the same three Golden Squares across turns and rounds',()=>{
  for (let count=2;count<=10;count++) {
    for (const teams of [0,Math.floor(count/2)]) {
      const g=newGame(count,teams,undefined,()=>.47)
      const original=g.golden.slice()
      assert.equal(original.length,3)
      assert.equal(new Set(original).size,3)
      assert.ok(original.every(n=>boardFor(count)[n]==='yellow'))
      for (let i=0;i<2*count;i++) {
        assert.ok(roll(g,zero))
        assert.ok(step(g,START+1,noDraw))
        assert.ok(step(g,START,noDraw))
        assert.ok(nextTurn(g,[],false,noDraw))
        assert.deepEqual(g.golden,original)
      }
      assert.equal(g.round,3)
      resume(g)
    }
  }
})

test('three pickups exhaust the match, including across reloads and a return to a spent spot',()=>{
  let g=fresh()
  const a=START+1, b=START+2, c=START+3
  g.golden=[a,b,c]
  let draws=0
  const draw=()=>{ draws++; return 0 }
  for (const [via,dest,left] of [[a,b,[a,c]],[a-COLS,a,[c]],[b-COLS,c,[]]]) {
    assert.ok(roll(g,zero))
    assert.ok(step(g,via,noDraw))
    assert.ok(step(g,dest,draw))
    assert.equal(g.goldenCard,'touch')
    assert.equal(current(g).heat,0)
    assert.deepEqual(g.golden,left)
    assert.ok(g.spent.includes(dest))
    g=resume(g)
    assert.ok(nextTurn(g,[],false,noDraw))
    assert.deepEqual(g.golden,left)
  }
  assert.equal(draws,3)
  assert.deepEqual(g.players.map(p=>p.powers.touch),[2,1])
  assert.ok(roll(g,zero))
  assert.ok(step(g,a-COLS,noDraw))
  assert.ok(step(g,b,noDraw))
  assert.equal(g.goldenCard,null)
  assert.equal(current(g).heat,0)
  assert.ok(nextTurn(g,[],false,noDraw))
  assert.equal(g.round,3)
  assert.deepEqual(resume(g).golden,[])
})

test('the whole court shares spent yellow, golden, red and orange landings',()=>{
  for (const type of ['yellow','golden','red','orange']) {
    const g=fresh()
    const dest={yellow:START+2,golden:START+2,red:START-COLS,orange:START-2*COLS+1}[type]
    const via=type==='orange'?START-COLS+1:START+1
    if (type==='golden') g.golden=[dest,0,1]
    assert.ok(roll(g,zero))
    assert.ok(step(g,via,noDraw))
    assert.ok(step(g,dest,()=>4.5/40))
    assert.deepEqual(g.spent,[dest])
    const saved=resume(g)
    if (type==='orange') assert.ok(choose(saved,0))
    assert.ok(nextTurn(saved))
    assert.ok(relocate(saved,saved.players[0],START))
    assert.ok(roll(saved,zero))
    assert.ok(step(saved,via,noDraw))
    assert.ok(step(saved,dest,noDraw))
    assert.equal(saved.phase,'end')
    assert.equal(current(saved).heat,0)
    assert.equal(current(saved).red,false)
    assert.equal(current(saved).orange,false)
    assert.deepEqual(saved.spent,[dest])
    assert.equal(saved.goldenCard,null)
    assert.equal(saved.penalty,null)
    assert.equal(saved.challenge,null)
    resume(saved)
  }
})

test('after every tile of a required color is spent a missing credit remains attainable without a redraw',()=>{
  for (const color of ['red','orange']) {
    for (let count=2;count<=10;count++) {
      const g=newGame(count,1,undefined,zero)
      g.spent=cells(color,count)
      const p=current(g)
      p.doubled=[color]
      p[color]=true
      assert.ok(roll(g,zero))
      assert.ok(step(g,START-COLS+1,noDraw))
      assert.ok(step(g,color==='red'?START-COLS:START-2*COLS+1,noDraw))
      assert.equal(p[color+'Count'],2)
      assert.equal(g.phase,'end')
      assert.deepEqual(g.spent,cells(color,count))
      resume(g)
    }
  }
})

test('every former card location resolves according to the lineup, including in teams',()=>{
  for (let count=2;count<=10;count++) {
    const board=boardFor(count)
    for (const [n,original] of BOARD.entries()) {
      if (original!=='red' && original!=='orange') continue
      const g=newGame(count,Math.floor(count/2),undefined,zero)
      current(g).cell=n
      assert.ok(roll(g,zero))
      assert.ok(step(g,neighbors(n)[0],noDraw))
      assert.ok(step(g,n,zero))
      assert.deepEqual(g.spent,[n])
      assert.equal(!!g.penalty,board[n]==='red')
      assert.equal(!!g.challenge,board[n]==='orange')
      assert.equal(current(g).heat,board[n]==='yellow'?1:0)
      assert.ok(isMatch(g))
    }
  }
})

test('a space freed by a smaller lineup can carry a Golden Square and its saved card',()=>{
  const g=fresh()
  const n=START-1
  assert.equal(boardFor(3)[n],'orange')
  assert.equal(boardFor(2)[n],'yellow')
  g.golden=[0,1,n]
  const saved=resume(g)
  assert.ok(roll(saved,zero))
  assert.ok(step(saved,START-COLS,noDraw))
  assert.ok(step(saved,n,zero))
  assert.equal(saved.goldenCard,'touch')
  assert.equal(saved.challenge,null)
  assert.equal(current(saved).orange,false)
  resume(saved)
})

test('Heat caps at five, applies to Early Stop and stays with its player',()=>{
  const g=fresh(), p=current(g)
  givePower(p,'stop')
  p.heat=5
  assert.ok(roll(g,zero))
  assert.ok(step(g,START+1,noDraw))
  assert.ok(activate(g,'stop',null,noDraw))
  assert.deepEqual(g.spent,[START+1])
  assert.equal(p.heat,5)
  assert.ok(nextTurn(g))
  assert.equal(current(g).heat,0)
  assert.ok(roll(g,zero))
  assert.ok(step(g,START-COLS+1,noDraw))
  assert.ok(step(g,START+2,noDraw))
  assert.equal(current(g).heat,1)
  assert.equal(p.heat,5)
  resume(g)
})

test('each Heat price is enforced, grants just one reward and cannot be spent twice',()=>{
  for (const [i,id] of ['moves','reroll','rebound','shield','mvp'].entries()) {
    const g=fresh(), p=current(g)
    p.heat=i
    const before=structuredClone(g)
    assert.equal(spendHeat(g,id),false)
    assert.equal(spendHeat(g,'invalid'),false)
    assert.deepEqual(g,before)
    p.heat++
    assert.ok(spendHeat(g,id))
    assert.equal(p.heat,0)
    assert.equal(spendHeat(g,id),false)
    if (id==='moves') {
      assert.ok(roll(g,zero))
      assert.equal(remaining(g),4)
    } else assert.equal(p.powers[id],1)
    resume(g)
  }
  const g=fresh()
  current(g).heat=1
  assert.ok(roll(g,zero))
  assert.ok(step(g,START+1))
  assert.ok(spendHeat(g,'moves'))
  assert.equal(remaining(g),3)
  assert.equal(current(g).bonus,0)
  resume(g)
})

test('buying two steps after a negative roll adds both to the minimum movement budget',()=>{
  const g=fresh()
  Object.assign(current(g),{heat:1,bonus:-6})
  assert.ok(roll(g,zero))
  assert.equal(remaining(g),1)
  assert.ok(spendHeat(g,'moves'))
  assert.equal(remaining(g),3)
  resume(g)
})

test('a fresh turn on any 3PT spot can roll and shoot from a new spot without an extra roll',()=>{
  for (const from of SHOTS) {
    const g=fresh()
    g.players[1].cell=from
    assert.ok(roll(g,zero))
    assert.ok(step(g,START+1))
    assert.ok(step(g,START))
    assert.ok(nextTurn(g))
    const saved=resume(g)
    assert.ok(canMoveInstead(saved))
    assert.ok(shoot(g,false))
    assert.equal(moveInstead(g),false)
    assert.ok(moveInstead(saved))
    assert.equal(moveInstead(saved),false)
    assert.equal(saved.phase,'roll')
    assert.ok(roll(saved,()=>.99))
    const dest=from===SHOTS[2]?SHOTS[1]:SHOTS[2]
    while (current(saved).cell!==dest) {
      const cell=current(saved).cell
      const dx=Math.sign(dest%COLS-cell%COLS)
      const dz=Math.sign(Math.floor(dest/COLS)-Math.floor(cell/COLS))
      assert.ok(step(saved,cell+dx+dz*COLS,noDraw))
    }
    assert.ok(stopToShoot(saved))
    assert.equal(moveInstead(saved),false)
    assert.equal(roll(saved),false)
    assert.deepEqual(saved.spent,[])
    assert.ok(shoot(saved,true))
    assert.equal(current(saved).makes,1)
    resume(saved)
  }
})

test('old saves retain powers and convert a pending physical card to Heat once, even on the new red',()=>{
  for (const cell of [START+1,10*COLS+8]) {
    const old=fresh()
    old.version=2
    for (const key of ['spent','golden','goldenCard']) delete old[key]
    for (const p of old.players) {
      delete p.heat
      delete p.goldenTouch
      for (const key of ['touch','perfect','clean','ticket','pass']) delete p.powers[key]
    }
    current(old).cell=cell
    current(old).powers.shield=2
    old.phase='card'
    old.path=[cell]
    const g=migrate(old,zero)
    assert.equal(g.phase,'end')
    assert.deepEqual(g.spent,[cell])
    assert.equal(current(g).powers.shield,2)
    assert.equal(current(g).heat,1)
    assert.equal(current(g).red,false)
    resume(g)
  }
})

test('upgrading a pending red or orange draw deactivates its landing without replacing the draw',()=>{
  for (const dest of [START-COLS,START-2*COLS+1]) {
    const old=fresh()
    assert.ok(roll(old,zero))
    assert.ok(step(old,START-COLS+1))
    assert.ok(step(old,dest,zero))
    old.version=2
    for (const key of ['spent','golden','goldenCard']) delete old[key]
    const g=migrate(old,()=>.99)
    assert.deepEqual(g.spent,[dest])
    assert.equal(g.penalty,old.penalty)
    assert.deepEqual(g.challenge,old.challenge)
    assert.equal(current(g).heat,0)
    resume(g)
  }
})

test('a legacy yellow that completed the final teammate’s sideline goal still wins on upgrade',()=>{
  const old=newGame(3,1)
  for (const p of old.players) Object.assign(p,{orange:true,red:true,makes:4})
  for (const p of old.players.slice(1)) Object.assign(p,{finished:true,cell:FINISH})
  current(old).cell=0
  Object.assign(old,{phase:'card',path:[1,0],version:2})
  const g=migrate(old,zero)
  assert.equal(g.phase,'won')
  assert.deepEqual(g.spent,[0])
  resume(g)
})

test('invalid Heat, duplicate tiles, spent stars and deactivated shooting spaces cannot be loaded',()=>{
  const g=fresh()
  for (const spent of [[START],[FINISH],SHOTS,[START+1,START+1],[0],[-1],null]) assert.equal(isMatch({...g,spent}),false)
  for (const golden of [[1,2,START-2*COLS+1],[0,0],[0,1,2,4],SHOTS,[START-COLS],[START],null]) assert.equal(isMatch({...g,golden}),false)
  for (const heat of [-1,1.5,6,'1']) {
    current(g).heat=heat
    assert.equal(isMatch(g),false)
  }
})
