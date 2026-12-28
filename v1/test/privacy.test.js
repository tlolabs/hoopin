import test from 'node:test'
import assert from 'node:assert/strict'
import { COLS, FINISH, START } from '../src/board.js'
import { beginChallengeShot, current, isMatch, migrate, newGame, nextTurn, shoot } from '../src/game.js'
import { challengeView, choose, startChallenge } from '../src/orange.js'

function card(id,count=2,teams=0,active=0,finished=[]) {
  const g=newGame(count,teams)
  const path=[START,START-COLS,START-COLS-1,START-1]
  Object.assign(g,{active,phase:'card',dice:[1,2],path})
  Object.assign(current(g),{cell:path.at(-1),trail:path.slice(0,-1),orange:true,orangeCount:1})
  for(const i of finished) Object.assign(g.players[i],{finished:true,cell:FINISH,orange:true,red:true,makes:4})
  assert.ok(startChallenge(g,id))
  return reload(g)
}

// A save, validation and any number of prompt reads must be side-effect free.
function reload(g) {
  const saved=JSON.parse(JSON.stringify(g))
  const resumed=migrate(structuredClone(saved))
  assert.ok(isMatch(resumed))
  assert.deepEqual(challengeView(resumed),challengeView(g))
  assert.deepEqual(resumed,saved)
  return resumed
}

function pick(g,player,value,round=1) {
  const {privacy}=challengeView(g)
  assert.equal(privacy.stage,'pick')
  assert.equal(privacy.player,player)
  assert.equal(privacy.round,round)
  assert.equal(privacy.rows,undefined)
  assert.equal(nextTurn(g),false)
  assert.equal(choose(g,'reveal'),false)
  assert.equal(choose(g,'continue'),false)
  assert.ok(choose(g,value))
  return reload(g)
}

function reveal(g,round=1,last=true) {
  const {privacy}=challengeView(g)
  assert.equal(privacy.stage,'ready')
  assert.equal(privacy.round,round)
  assert.equal(privacy.rows,undefined)
  assert.equal(nextTurn(g),false)
  assert.equal(choose(g,'continue'),false)
  assert.equal(choose(g,0),false)
  assert.ok(choose(g,'reveal'))
  const publicGame=reload(g)
  const result=challengeView(publicGame).privacy
  assert.equal(result.stage,'results')
  assert.equal(result.round,round)
  assert.equal(publicGame.challenge.done,last)
  const before=structuredClone(publicGame)
  assert.equal(choose(publicGame,'reveal'),false)
  assert.equal(choose(publicGame,1),false)
  assert.equal(beginChallengeShot(publicGame),false)
  assert.deepEqual(publicGame,before)
  assert.equal(nextTurn(structuredClone(publicGame)),last)
  return publicGame
}

const bonuses=g=>g.players.map(p=>p.bonus)
const rows=g=>challengeView(g).privacy.rows

test('#13 collects predictions in seat order from all unfinished teammates and rivals',()=>{
  let g=card(13,10,5,7,[1,9])
  const before=structuredClone(g.players)
  const voters=[8,0,2,3,4,5,6]
  for(const [index,player] of voters.entries()) {
    assert.equal(beginChallengeShot(g),false)
    g=pick(g,player,index%2)
  }
  assert.equal(challengeView(g).privacy?.rows,undefined)
  assert.equal(choose(g,'reveal'),false)
  assert.equal(g.challenge.shot.player,7)
  assert.ok(beginChallengeShot(g))
  g=reload(g)
  assert.equal(choose(g,'reveal'),false)
  assert.ok(shoot(g,false))
  g=reload(g)
  assert.deepEqual(g.players,before)
  g=reveal(g)
  assert.deepEqual(bonuses(g),[0,0,2,0,2,0,2,-2,2,0])
  assert.equal(rows(g).length,voters.length+1)
  for(const [i,player] of voters.entries()) {
    const row=rows(g).find(row=>row.player===player)
    assert.match(row.choice,i%2?/make/i:/miss/i)
    assert.equal(row.win,i%2===0)
  }
  assert.ok(nextTurn(g))
  assert.equal(g.active,8)
  assert.ok(isMatch(g))
})

test('#13 lets a lone remaining shooter take the shot without any secret choices',()=>{
  let g=card(13,2,1,1,[0])
  assert.ok(!challengeView(g).privacy)
  assert.ok(beginChallengeShot(g))
  assert.ok(shoot(g,true))
  g=reload(g)
  assert.ok(g.challenge.done)
  assert.ok(!challengeView(g).privacy)
  assert.deepEqual(bonuses(g),[0,4])
  assert.equal(current(g).makes,0)
})

test('partner cards still give a lone remaining player one saved reroll',()=>{
  for(const id of [21,24,37]) {
    const g=card(id,2,1,0,[1])
    assert.ok(g.challenge.done)
    assert.ok(!challengeView(g).privacy)
    assert.equal(current(g).powers.reroll,1)
    assert.ok(nextTurn(g))
    assert.equal(current(g).powers.reroll,1)
  }
})

test('#21 the attacker wins in three public rounds, with one reward and one penalty',()=>{
  let g=card(21,4,2)
  assert.equal(choose(g,2),false)
  assert.ok(choose(g,3))
  const before=structuredClone(g.players)
  for(const [round,drive,guard] of [[1,0,1],[2,1,1],[3,1,0]]) {
    const other=pick(structuredClone(g),3,1-drive,round)
    g=pick(g,3,drive,round)
    assert.deepEqual(challengeView(g),challengeView(other))
    g=pick(g,0,guard,round)
    assert.deepEqual(g.players,before)
    g=reveal(g,round,round===3)
    for(const [player,lane] of [[3,drive],[0,guard]]) {
      const row=rows(g).find(row=>row.player===player)
      assert.match(row.choice,lane?/right/i:/left/i)
      assert.equal(row.win,player===(drive===guard?0:3))
    }
    if(round<3) {
      assert.deepEqual(g.players,before)
      assert.ok(choose(g,'continue'))
      g=reload(g)
    }
  }
  assert.deepEqual(g.players.map(p=>p.powers.reroll),[0,0,0,1])
  assert.deepEqual(bonuses(g),[-2,0,0,0])
})

test('#24 all four pairs stay indistinguishable before reveal and pay out exactly once',()=>{
  let partnerView,readyView
  for(const [first,second,expected] of [[0,0,[3,3]],[0,1,[0,5]],[1,0,[5,0]],[1,1,[-3,-3]]]) {
    let g=card(24)
    assert.ok(choose(g,1))
    g=pick(g,0,first)
    partnerView??=challengeView(g)
    assert.deepEqual(challengeView(g),partnerView)
    g=pick(g,1,second)
    readyView??=challengeView(g)
    assert.deepEqual(challengeView(g),readyView)
    assert.deepEqual(bonuses(g),[0,0])
    g=reveal(g)
    assert.deepEqual(bonuses(g),expected)
    for(const row of rows(g)) {
      assert.match(row.choice,(row.player?second:first)?/shoot/i:/pass/i)
      assert.equal(row.win,expected[row.player]>0)
    }
    assert.ok(nextTurn(g))
    assert.deepEqual(bonuses(g),expected)
    assert.equal(nextTurn(g),false)
  }
})

test('#37 a first-try match earns an Early Stop each',()=>{
  let g=card(37)
  assert.ok(choose(g,1))
  g=reveal(pick(pick(g,0,1),1,1))
  assert.deepEqual(g.players.map(p=>p.powers.stop),[1,1])
  assert.deepEqual(bonuses(g),[0,0])
})

test('#37 two misses retrace once, stopping before an occupied space and respecting an empty trail',()=>{
  let g=card(37)
  g.players[1].cell=START-COLS
  const before=structuredClone(g.players)
  assert.ok(choose(g,1))
  g=reveal(pick(pick(g,0,0),1,1),1,false)
  assert.deepEqual(g.players,before)
  assert.ok(choose(g,'continue'))
  g=pick(pick(g,0,2,2),1,0,2)
  assert.deepEqual(g.players,before)
  g=reveal(g,2)
  assert.equal(current(g).cell,START-COLS-1)
  assert.deepEqual(current(g).trail,[START,START-COLS])
  assert.deepEqual(g.players[1],before[1])
  assert.match(rows(g).find(row=>row.player===0).reward,/1 step/i)
  assert.doesNotMatch(rows(g).find(row=>row.player===1).reward,/[12] step/i)
  assert.deepEqual(bonuses(g),[0,0])
})

// The original prompts stored a zero for each “I'm ready”, even if the
// player hadn't selected an answer before closing the game.
function oldMatch(id,answers) {
  const g=newGame()
  g.phase='card'
  g.challenge={id,answers,draws:[],played:true,done:false}
  return g
}

test('old saves preserve locked choices and resume the next private pick',()=>{
  let g=migrate(oldMatch(24,[1,0,1,0]))
  g=pick(reload(g),1,0)
  assert.deepEqual(bonuses(reveal(g)),[5,0])

  // After a stop and a drive, the attacker had locked in left in round three.
  g=migrate(oldMatch(21,[1,0,1,0,1,0,1,0,0,0,0,0]))
  g=pick(reload(g),0,0,3)
  assert.deepEqual(bonuses(reveal(g,3)),[0,-2])

  // The pair missed, then the first player picked right for the second pass.
  g=migrate(oldMatch(37,[1,0,1,0,0,0,2]))
  g=pick(reload(g),1,2,2)
  assert.deepEqual(bonuses(reveal(g,2)),[3,3])

  const old=oldMatch(13,[0,1])
  old.phase='shoot'
  old.challenge.shot={player:0,spot:2,blind:false}
  g=reload(migrate(old))
  assert.equal(choose(g,'reveal'),false)
  assert.ok(shoot(g,true))
  assert.deepEqual(bonuses(reveal(g)),[4,2])
})

test('an old completed round can be revealed, while an old settled card stays settled',()=>{
  const round=reload(migrate(oldMatch(37,[1,0,1,0,2])))
  // Tapping Ready alone on an old second attempt didn't commit another pick.
  const unfinished=migrate(oldMatch(37,[1,0,1,0,2,0]))
  assert.deepEqual(challengeView(unfinished),challengeView(round))
  const result=reveal(round,1,false)
  assert.ok(choose(result,'continue'))
  assert.equal(challengeView(reload(result)).privacy.round,2)

  const settled=newGame()
  settled.phase='card'
  settled.challenge={id:24,done:true,played:true,result:'Both passed!',dice:[]}
  for(const p of settled.players) p.bonus=3
  const resumed=reload(settled)
  assert.equal(choose(resumed,'reveal'),false)
  assert.ok(nextTurn(resumed))
  assert.deepEqual(bonuses(resumed),[3,3])
})

test('invalid secret choices, shot substitutions and impossible phase changes are rejected',()=>{
  const g=card(24)
  assert.ok(choose(g,1))
  const before=structuredClone(g)
  for(const value of [2,null,'1',{made:true}]) assert.equal(choose(g,value),false)
  assert.deepEqual(g,before)
  assert.equal(isMatch({...g,phase:'shoot'}),false)
  assert.equal(isMatch({...g,challenge:{...g.challenge,shot:{player:0,spot:2,blind:false}}}),false)
  assert.equal(isMatch(migrate(oldMatch(24,[1,0,7]))),false)

  const settled=reveal(pick(pick(g,0,0),1,1))
  const forged=structuredClone(before)
  forged.challenge.privacy=settled.challenge.privacy
  assert.equal(isMatch(forged),false)
  forged.challenge.done=true
  forged.challenge.result='Both shot!'
  forged.challenge.dice=[]
  assert.equal(isMatch(forged),false)
  settled.challenge.privacy.rows[0].player=settled.challenge.privacy.rows[1].player
  assert.equal(isMatch(settled),false)
  settled.challenge.privacy.rows[0].player=99
  assert.equal(isMatch(settled),false)
})
