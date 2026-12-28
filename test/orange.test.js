import test from 'node:test'
import assert from 'node:assert/strict'
import {START,COLS} from '../src/board.js'
import {beginChallengeShot,current,isMatch,newGame,nextTurn,roll,shoot,step} from '../src/game.js'
import {orangeCards,startChallenge,challengeView,choose,validChallenge} from '../src/orange.js'

const orange=START-2*COLS+1
const trail=[START,START+1,START-COLS+1,START-COLS,START-2*COLS]
const miss={made:false}, swish={made:true,swish:true}, bank={made:true,banked:true}
const dice=(...faces)=>()=>((faces.shift()??1)-.5)/6
function setup(id,random=dice(),init=()=>{}) {
  const game=newGame()
  Object.assign(game,{phase:'card',path:[...trail,orange],dice:[2,3]})
  Object.assign(current(game),{trail:[...trail],cell:orange,orange:true,orangeCount:1})
  init(game)
  assert.ok(startChallenge(game,id,random))
  return game
}

// Use real turn transitions and validate every saved prompt, shot and
// result. Restore before each response to catch rerolls and double rewards.
function run(game,actions,random=dice()) {
  for(const action of actions) {
    game=JSON.parse(JSON.stringify(game))
    assert.ok(isMatch(game))
    assert.equal(nextTurn(game),false)
    const before=structuredClone(game)
    const view=challengeView(game)
    assert.deepEqual(game,before)
    if(game.challenge.shot) {
      assert.ok(beginChallengeShot(game))
      assert.ok(isMatch(game))
      assert.ok(shoot(game,action,random))
    } else {
      assert.ok(view.choices.some(b=>b.value===action),JSON.stringify({view,action}))
      assert.ok(choose(game,action,random))
    }
    assert.ok(isMatch(game))
  }
  return game
}
function play(id,actions,faces=[],init) {
  const random=dice(...faces)
  const game=run(setup(id,random,init),actions,random)
  assert.equal(game.challenge.done,true,JSON.stringify(challengeView(game)))
  assert.equal(game.active,0)
  const resolved=structuredClone(game)
  assert.equal(choose(game,0),false)
  assert.equal(beginChallengeShot(game),false)
  assert.deepEqual(game,resolved)
  assert.ok(nextTurn(game))
  assert.ok(isMatch(game))
  return game.players
}

test('every orange card is reachable on landing and cannot be dismissed early',()=>{
  assert.equal(orangeCards.length,40)
  assert.equal(new Set(orangeCards.map(c=>c.name)).size,40)
  for(let id=1;id<=40;id++) {
    const g=newGame()
    assert.ok(roll(g,()=>0))
    assert.ok(step(g,START-COLS))
    assert.equal(g.challenge,null)
    assert.ok(step(g,orange,()=>(id-.5)/40))
    assert.equal(g.challenge.id,id)
    assert.equal(g.challenge.done,false)
    // Only Silence the Crowd starts private. Partner and opponent picks stay public.
    assert.equal(!!challengeView(g).privacy,id===13)
    assert.equal(nextTurn(g),false)
    assert.ok(isMatch(g))
    const before=structuredClone(g)
    assert.equal(choose(g,'invalid'),false)
    assert.deepEqual(g,before)
  }
})

test('01–05 • buzzer, streak, tied jump ball, rerolling just one die and taking a risk',()=>{
  assert.equal(play(1,[swish])[0].bonus,3)
  assert.equal(play(1,[miss])[0].bonus,-3)
  assert.equal(play(2,[swish,bank])[0].makes,1)
  assert.equal(play(2,[swish,miss])[0].bonus,0)
  assert.equal(play(2,[miss,miss])[0].cell,trail.at(-2))
  assert.deepEqual(play(3,[1,0,0,0,0],[3,3,1,4]).map(p=>p.bonus),[-3,3])
  assert.equal(play(4,[0,1],[3,2,4])[0].powers.reroll,1)
  assert.equal(play(5,[0])[0].bonus,2)
  assert.equal(play(5,[1,swish])[0].bonus,6)
})

test('06 • Pass the Rock moves an eligible turn forward exactly once',()=>{
  const g=newGame(4)
  g.phase='card'
  g.players[1].skip=true
  g.players[2].playedEarly=true
  startChallenge(g,6)
  assert.deepEqual(challengeView(g).choices.map(c=>c.value),[3])
  assert.ok(choose(g,3))
  assert.ok(nextTurn(g))
  assert.equal(g.active,3)
  g.phase='end'
  assert.ok(nextTurn(g))
  assert.equal(g.active,0)
  assert.equal(g.round,2)
  g.phase='card'
  g.loanFrom=3
  g.players[1].skip=true
  g.players[2].playedEarly=true
  startChallenge(g,6)
  assert.ok(g.challenge.done)
  assert.equal(g.passTo,null)
})

test('07–11 • partner shots, shields, Fast Break busts, shootout and die powers',()=>{
  assert.deepEqual(play(7,[1,0,swish],[5]).map(p=>p.bonus),[5,5])
  assert.equal(play(8,[1],[4,3])[0].powers.shield,1)
  assert.equal(play(9,[0,0,1],[2,6])[0].bonus,4)
  const [bust]=play(9,[0,0,0],[2,6,1])
  assert.equal(bust.bonus,0)
  assert.equal(bust.cell,trail.at(-2))
  const [loser,winner]=play(10,[1,miss,swish,miss,bank,swish,miss])
  assert.equal(winner.makes,1)
  assert.equal(loser.cell,trail.at(-3))
  assert.equal(play(11,[0],[5,5,1])[0].powers.change,1)
  assert.equal(play(11,[0],[6,6,6])[0].powers.shield,1)
})

test('12–16 • penalty removal, audience calls, ties, busts and stealing one power',()=>{
  assert.equal(play(12,[swish,'ankle'],[],g=>{current(g).sprained=true})[0].sprained,false)
  assert.equal(play(12,[swish,'overtime:makes'],[],g=>{current(g).doubled=['makes']})[0].doubled.length,0)
  assert.deepEqual(play(13,[1,swish,'reveal']).map(p=>p.bonus),[4,2])
  assert.equal(play(14,[0,1,0],[3,3,5])[0].powers.stop,1)
  assert.equal(play(15,[0,0,0,0],[6,6,5,4])[0].makes,1)
  assert.equal(play(15,[0,0,0,0],[6,6,6,6])[0].cell,trail.at(-3))
  const players=play(16,[1,swish,'mvp'],[],g=>{g.players[1].powers.mvp=1})
  assert.deepEqual(players.map(p=>p.powers.mvp),[1,0])
  assert.equal(play(16,[1,swish])[0].powers.reroll,1)
})

test('17 • Around the World visits the whole arc, with second chances and no regular shot credit',()=>{
  let g=setup(17)
  const seen=[]
  for(const shot of [swish,miss,swish,swish,bank,swish]) {
    seen.push(g.challenge.shot.spot)
    g=run(g,[shot])
    if(!shot.made) g=run(g,[1])
  }
  assert.deepEqual(seen,[0,1,1,2,3,4])
  assert.equal(current(g).makes,0)
  assert.equal(current(g).bonus,5)
  assert.equal(current(g).powers.shield,1)
  assert.equal(current(g).cell,orange)
  assert.equal(play(17,[swish,miss,0])[0].bonus,1)
  assert.equal(play(17,[swish,miss,1,miss])[0].cell,trail.at(-2))
})

test('18–23 • countdown, distant shots, holding dice, private defense, And One and rebounds',()=>{
  assert.deepEqual(play(18,[2,2],[6,6,6,6]).map(p=>p.bonus),[0,5])
  assert.equal(setup(19).challenge.shot.spot,6)
  assert.equal(play(19,[swish])[0].makes,2)
  assert.equal(play(19,[bank],[],g=>{current(g).makes=4})[0].powers.shield,1)
  assert.equal(play(20,[0,0],[1,2,3,3,3,4,5])[0].powers.shield,1)
  const defense=run(setup(21),[1,1])
  assert.ok(challengeView(defense).private)
  assert.doesNotMatch(challengeView(defense).text,/right/i)
  assert.equal(play(21,[1,1,1,'reveal','continue',0,0,'reveal'])[0].powers.reroll,1)
  const [p]=play(22,[bank,swish])
  assert.equal(p.makes,1)
  assert.equal(p.powers.reroll,1)
  assert.equal(play(23,[0,0,0],[1,2,3,4,5,5])[0].powers.rebound,1)
})

test('24–29 • private passes, clean swishes, Crossover, sixes, drafting and free throws',()=>{
  assert.deepEqual(play(24,[1,1,0,'reveal']).map(p=>p.bonus),[5,0])
  assert.deepEqual(play(24,[1,1,1,'reveal']).map(p=>p.bonus),[-3,-3])
  assert.equal(play(25,[bank])[0].bonus,2)
  assert.equal(play(25,[swish])[0].powers.reroll,1)
  const swapped=play(26,[1,0,0,1],[1,6],g=>{g.players[1].cell=START+2})
  assert.deepEqual(swapped.map(p=>p.cell),[START+2,orange])
  assert.ok(swapped.every(p=>!p.trail.length))
  const [p]=play(27,[0],[6,1,3,6,6,2])
  assert.equal(p.powers.shield,1)
  assert.equal(p.powers.reroll,1)
  assert.equal(play(28,[1,0,0,0,2,0],[1,2,3,4,6])[0].bonus,4)
  assert.equal(play(29,[swish,swish])[0].powers.stop,1)
})

test('30–35 • money ball, honest trades, group awards, blind shots, triples and shot risks',()=>{
  assert.equal(play(30,[1,swish,bank,swish])[0].bonus,7)
  assert.equal(play(30,[1,swish,miss,swish])[0].bonus,0)
  const [trade]=play(31,['shield'])
  assert.equal(trade.powers.shield,1)
  assert.equal(trade.cell,START)
  const blocked=setup(31,dice(),g=>{g.players[1].cell=trail.at(-2)})
  assert.equal(choose(blocked,'stop'),false)
  assert.deepEqual(challengeView(blocked).choices.map(c=>c.value),['pass'])
  assert.deepEqual(play(32,[swish,miss]).map(p=>p.bonus),[2,2])
  assert.deepEqual(run(setup(33),[1,4]).challenge.shot,{player:0,spot:4,blind:true})
  assert.equal(play(33,[1,4,miss])[1].bonus,3)
  assert.equal(play(34,[0,0],[1,1,1,1,2,3,6,6])[0].bonus,3)
  assert.equal(play(35,[8,swish])[0].bonus,8)
  assert.equal(play(35,[4,3,miss])[0].cell,trail.at(-2))
})

test('36–40 • replay all misses, hidden lanes, glass, partner risk and the MVP Wild Card',()=>{
  assert.equal(play(36,[miss,miss,swish,swish,miss,swish])[1].powers.shield,1)
  assert.deepEqual(play(37,[1,1,0,'reveal','continue',2,2,'reveal']).map(p=>p.bonus),[3,3])
  assert.equal(play(38,[3,bank])[0].powers.bank,1)
  assert.deepEqual(play(39,[1,3,2],[3,6]).map(p=>p.powers.reroll),[1,1])
  const [p]=play(40,[swish,bank,swish])
  assert.equal(p.powers.mvp,1)
  assert.equal(p.makes,0)
})

test('Knockout draws once after three tied rounds, even after a reload',()=>{
  for(const [outcome,winner] of [[swish,0],[miss,1]]) {
    const g=run(setup(36),Array(5).fill(outcome),()=>assert.fail('early draw'))
    assert.match(challengeView(g).text,/tie triggers a draw/)
    let draws=0
    const settled=run(g,[outcome],()=>{draws++; return winner ? .99 : 0})
    assert.equal(draws,1)
    assert.ok(settled.challenge.done)
    const saved=JSON.parse(JSON.stringify(settled))
    assert.ok(isMatch(saved))
    assert.match(challengeView(saved).text,/Tiebreak draw/)
    assert.ok(nextTurn(saved))
    assert.equal(saved.players[winner].powers.shield,1)
    assert.equal(saved.players[winner].bonus,4)
    assert.equal(saved.players[1-winner].powers.shield,0)
    assert.equal(saved.players[1-winner].bonus,0)
  }
})

test('Knockout resets the tie count on elimination and draws only among survivors',()=>{
  const g=newGame(3)
  g.phase='card'
  assert.ok(startChallenge(g,36))
  const tied=run(g,[
    swish,swish,swish, miss,miss,miss, miss,swish,swish,
    swish,swish, miss,miss,
  ],()=>assert.fail('early draw'))
  assert.match(challengeView(tied).text,/Round 6/)
  const settled=run(tied,[swish,swish],()=>0)
  assert.ok(settled.challenge.done)
  assert.deepEqual(settled.players.map(p=>p.bonus),[0,4,0])
})

test('Knockout resumes a long legacy tie and settles on the next tied round',()=>{
  const g=setup(36)
  g.challenge.answers=Array(100).fill({made:true,swish:true,banked:false})
  g.challenge.played=true
  assert.ok(isMatch(g))
  assert.match(challengeView(g).text,/Round 51/)
  const settled=run(g,[miss,miss],()=>.99)
  assert.ok(settled.challenge.done)
  assert.equal(settled.players[1].powers.shield,1)
  assert.ok(nextTurn(settled))
})

test('recorded random draws and shot locations survive reload and reject corrupt state',()=>{
  const game=setup(30,dice(1,4,6))
  assert.equal(validChallenge(game),true)
  const original=challengeView(game)
  assert.equal(new Set(original.choices.map(c=>c.value)).size,3)
  const resumed=run(game,[original.choices[0].value])
  assert.equal(validChallenge(resumed),true)
  resumed.challenge.shot.spot=6
  assert.equal(validChallenge(resumed),false)
  game.challenge.draws.pop()
  assert.equal(validChallenge(game),false)
})
