import test from 'node:test'
import assert from 'node:assert/strict'
import { START, SHOTS, COLS } from '../src/board.js'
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
