import test from 'node:test'
import assert from 'node:assert/strict'
import { BOARD, boardFor, START, SHOTS, COLS } from '../src/board.js'
import { choose, startChallenge } from '../src/orange.js'
import { newGame, isMatch, migrate, nextTurn } from '../src/game.js'
import { onCourt } from '../src/occupancy.js'

function legacy(cells) {
  return {phase:'roll',active:0,round:3,dice:[0,0],shots:[],path:[],
    players:cells.map((cell,i)=>({name:'P'+i,cell,red:false,orange:false,makes:0}))}
}

test('pre-deck saves keep the active shooter and separate the rest of a stack',()=>{
  const old=legacy([40,40,40,40,40,40,40,40,112,112])
  old.active=3
  old.phase='shoot'
  const g=migrate(old)
  assert.ok(isMatch(g))
  assert.equal(g.players[3].cell,SHOTS[2])
  assert.equal(g.players[9].cell,START)
  assert.equal(new Set(g.players.filter(onCourt).map(p=>p.cell)).size,8)
  assert.equal(g.players.filter(p=>SHOTS.includes(p.cell)).length,5)
  assert.deepEqual(migrate(g),g)
})

test('a pending original color survives relocation of a corner, wing or sideline',()=>{
  for(const [n,type] of [[9,'red'],[28,'orange'],[34,'yellow'],[17,'yellow'],[35,'orange'],[18,'yellow']]) {
    const old=legacy([n,112])
    old.phase='card'
    old.dice=[1,1]
    old.path=[n]
    if (type!=='yellow') old.players[0][type]=true
    if(type==='red') old.penalty='skip'
    const g=migrate(old,()=>0)
    assert.ok(isMatch(g))
    assert.equal(g.players[0].cell,Math.floor(n/9)*COLS+n%9+1)
    assert.equal(g.penalty,type==='red'?'skip':null)
    assert.equal(g.challenge?.id,type==='orange'?1:undefined)
    if (type!=='orange') {
      assert.ok(nextTurn(g))
      assert.ok(isMatch(g))
      assert.equal(g.legacyCard,undefined)
    }
  }
})

test('a fixed-board save keeps a pending card when its space becomes yellow',()=>{
  for (const color of ['red','orange']) {
    const old=newGame(2,0,undefined,()=>0)
    const landing=BOARD.indexOf(color)
    assert.equal(boardFor(2)[landing],'yellow')
    Object.assign(old,{version:3,phase:'card',path:[landing],spent:[landing,START+1]})
    Object.assign(old.players[0],{cell:landing,heat:3,[color]:true})
    if (color==='red') old.penalty='horizontal'
    else startChallenge(old,5)
    const g=migrate(old,()=>assert.fail('existing draw and stars must survive'))
    assert.ok(isMatch(g))
    assert.equal(g.legacyCard,color)
    assert.deepEqual(g.spent,old.spent)
    assert.deepEqual(g.golden,old.golden)
    assert.equal(g.players[0].heat,3)
    assert.equal(g.penalty,old.penalty)
    assert.deepEqual(g.challenge,old.challenge)
    assert.deepEqual(migrate(structuredClone(g)),g)
    if (color==='orange') assert.ok(choose(g,0))
    assert.ok(nextTurn(g))
    assert.equal(g.players[0][color==='red'?'horizontal':'bonus'],2)
    assert.equal(g.legacyCard,undefined)
    assert.ok(isMatch(g))
  }
})

test('new saves reject duplicate positions, unknown cards and damaged challenge inputs',()=>{
  const g=newGame()
  g.players[0].cell=g.players[1].cell=SHOTS[0]
  assert.equal(isMatch(g),false)
  g.players[1].cell=START
  assert.ok(isMatch(g))
  g.phase='card'
  for(const challenge of [{id:41},{id:1,done:false,draws:[],answers:[],shot:{spot:-1,player:0,blind:false}}]) {
    assert.equal(isMatch({...g,challenge}),false)
  }
})

test('older replenishing games keep only the remaining allowance of saved twinkles',()=>{
  const noDraw=()=>assert.fail('moving a saved twinkle')
  for (const version of [3,4]) {
    const old=newGame(2,0,undefined,()=>0)
    Object.assign(old,{version,phase:'card',goldenCard:'ticket',spent:[START+2]})
    old.players[0].cell=START+2
    old.players[0].powers.ticket=1
    const g=migrate(old,noDraw)
    assert.ok(isMatch(g))
    assert.deepEqual(g.golden,[0,1])
    assert.equal(g.goldenCard,'ticket')
    assert.ok(nextTurn(g))
    assert.deepEqual(migrate(structuredClone(g),noDraw),g)

    old.players[1].goldenTouch=true
    old.spent.push(START+3)
    assert.deepEqual(migrate(old,noDraw).golden,[0])
    old.goldenCard='fire'
    old.players[0].heat=5
    old.spent.push(START+4)
    assert.deepEqual(migrate(old,noDraw).golden,[])
    assert.deepEqual(old.golden,[0,1,2])
  }
})
