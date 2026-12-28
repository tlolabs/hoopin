import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { JSDOM, VirtualConsole } from 'jsdom'
import { projection } from '../src/projection.js'
import { shotLayout, shotResult } from '../src/shot.js'
import { COLS, START, FINISH, SHOT, SHOTS } from '../src/board.js'
import { newGame } from '../src/game.js'

const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8')
const storage='hoopin-match-v1'
const picks=[
  {name:'Alex',look:{gender:'girl',skin:5,hair:'braids',hairColor:3,uniform:6,shoes:'retro',shoeColor:1}},
  {name:'Max',look:{gender:'boy',skin:0,hair:'fade',hairColor:4,uniform:4,shoes:'speed',shoeColor:5}},
]
const roster=game=>game.players.map(({name,look})=>({name,look}))

// Exercise the actual bundled script with an in-memory DOM and native
// canvas. Supply the few bits that need a window system in a real game.
function load(t,initial,width=1120,height=740,AudioContext,seed) {
  let now=0, nextFrame
  const errors=[]
  const console=new VirtualConsole()
  console.on('jsdomError',e=>errors.push(e.cause?.stack||e.message))
  const {window:w}=new JSDOM(html,{
    url:'https://hoopin.invalid/',runScripts:'dangerously',virtualConsole:console,pretendToBeVisual:true,
    beforeParse(w) {
      if (seed!==undefined) {
        w.Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      }
      w.innerWidth=width
      w.innerHeight=height
      w.structuredClone=structuredClone
      w.AudioContext=AudioContext
      w.performance.now=()=>now
      w.requestAnimationFrame=cb=>{nextFrame=cb}
      w.HTMLCanvasElement.prototype.getBoundingClientRect=()=>({left:0,top:0,width,height})
      w.HTMLCanvasElement.prototype.setPointerCapture=()=>{}
      w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
      w.HTMLDialogElement.prototype.close=function(){this.open=false}
      if(initial) w.localStorage.setItem(storage,JSON.stringify(initial))
    },
  })
  t.after(()=>{w.close();assert.deepEqual(errors,[])})
  assert.deepEqual(errors,[])
  const by=id=>w.document.getElementById(id)
  function tick(dt=640) { now+=dt; nextFrame(now);assert.deepEqual(errors,[]) }
  const state=()=>JSON.parse(w.localStorage.getItem(storage))
  const key=k=>w.document.body.dispatchEvent(new w.KeyboardEvent('keydown',{key:k,code:k===' '?'Space':k,bubbles:true}))
  const pointer=(type,x,y)=>by('scene').dispatchEvent(new w.PointerEvent(type,{clientX:x,clientY:y,pointerId:1,bubbles:true}))
  function pick(selector) {
    const button=by('picker').querySelector(selector)
    assert.ok(button,selector)
    button.click()
  }
  function choose(id,count) {
    const select=by(id)
    assert.equal(select.tagName,'SELECT')
    select.value=String(count)
    assert.equal(select.value,String(count))
    select.dispatchEvent(new w.Event('change',{bubbles:true}))
    assert.deepEqual(errors,[])
  }
  function customize(i,{name,look={}}) {
    pick('[data-player="'+i+'"]')
    const input=by('playerName')
    input.value=name
    input.dispatchEvent(new w.Event('input',{bubbles:true}))
    for(const [key,value] of Object.entries(look)) {
      pick('[data-key="'+key+'"][data-value="'+value+'"]')
    }
  }
  function startGame() {
    assert.equal(by('picker').hidden,false)
    by('startGame').click()
    assert.equal(by('picker').hidden,true)
    assert.deepEqual(errors,[])
  }
  function tap(n) {
    const {x,y}=projection(width,height,state().overhead).tile(n)
    pointer('click',x,y)
    tick(160)
  }
  function pull(power,angle=52) {
    const l=shotLayout(width,height)
    by('shotArc').value=angle
    const x=l.x
    const y=l.y+power*l.drag
    pointer('pointerdown',l.x,l.y)
    pointer('pointermove',x,y)
    return ()=>pointer('pointerup',x,y)
  }
  const drag=(power,angle)=>pull(power,angle)()
  function setRoll(...values) {
    w.Math.random=()=>((values.shift()||1)-.5)/6
  }
  function rollPair(a,b,redDraw) {
    // Default orange draw is Double or Nothing. Red fixtures use card IDs.
    setRoll(a,b,.5+6*(redDraw ? (redDraw-.5)/21 : 4.5/40))
    by('action').click()
    assert.ok(by('action').disabled)
    tick()
    assert.equal(by('action').textContent,(a+b)+' moves left')
  }
  return {by,state,tick,tap,pull,drag,key,setRoll,rollPair,pick,choose,customize,startGame}
}

function touch(play,type,x,y) {
  const scene=play.by('scene')
  const {PointerEvent}=scene.ownerDocument.defaultView
  scene.dispatchEvent(new PointerEvent(type,{
    pointerType:'touch',isPrimary:true,pointerId:7,clientX:x,clientY:y,bubbles:true,
  }))
}

test('a phone swipe can move in all eight directions, one step per gesture',t=>{
  const game=newGame()
  const origin=game.players[0].cell=START-5*COLS
  const play=load(t,{game},844,390)
  play.rollPair(6,6)
  const view=projection(844,390)
  let cell=origin
  const path=[cell]
  for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1],[1,1],[-1,-1]]) {
    // Releasing over the previous square would backtrack if the browser's
    // synthetic click were treated as a second move.
    const {x,y}=view.tile(cell)
    touch(play,'pointerdown',x-dx*64,y-dy*64)
    touch(play,'pointermove',x,y)
    touch(play,'pointerup',x,y)
    touch(play,'click',x,y)
    play.tick(160)
    cell+=dx+dy*COLS
    path.push(cell)
    assert.deepEqual(play.state().game.path,path)
  }
  assert.equal(cell,origin)
})

test('touch movement respects blocked spaces, restrictions, cancellation and taps',t=>{
  const game=newGame()
  game.players[0].horizontal=1
  game.players[1].cell=START+1
  const play=load(t,{game},320,568)
  play.rollPair(2,2)
  for (const [x,y,end] of [[210,250,'pointerup'],[160,200,'pointerup'],[90,250,'pointercancel']]) {
    touch(play,'pointerdown',160,250)
    touch(play,'pointermove',x,y)
    touch(play,end,x,y)
    const tile=projection(320,568).tile(START-1)
    touch(play,'click',tile.x,tile.y)
    assert.deepEqual(play.state().game.path,[START])
  }
  const {x,y}=projection(320,568).tile(START-1)
  touch(play,'pointerdown',x+3,y)
  touch(play,'pointerup',x,y)
  touch(play,'click',x,y)
  assert.deepEqual(play.state().game.path,[START,START-1])
})

test('a swipe onto a 3PT space does not shoot until requested',t=>{
  const game=newGame()
  game.players[0].cell=SHOT+COLS
  const play=load(t,{game},390,844)
  play.rollPair(2,2)
  const {x,y}=projection(390,844).tile(SHOT)
  touch(play,'pointerdown',x,y+52)
  touch(play,'pointerup',x,y)
  touch(play,'click',x,y)
  assert.equal(play.state().game.phase,'move')
  assert.equal(play.by('action').textContent,'Shoot now')
  play.by('action').click()
  play.drag(.7)
  play.tick(4500)
  assert.deepEqual(play.state().game.shots,[true])
})

test('a swipe away from the small Finish tile can still win the race',t=>{
  const game=newGame()
  Object.assign(game.players[0],{cell:FINISH+COLS,makes:4,red:true,orange:true})
  const play=load(t,{game},844,390)
  play.rollPair(3,3)
  touch(play,'pointerdown',320,250)
  touch(play,'pointerup',320,200)
  assert.equal(play.state().game.phase,'won')
  assert.equal(play.by('dialog').open,true)
})

test('a blocked audio device cannot prevent rolling and completing a turn',t=>{
  class BlockedAudio { constructor(){throw new Error('Device unavailable')} }
  const play=load(t,undefined,844,390,BlockedAudio)
  play.startGame()
  passTurn(play)
  assert.equal(play.state().game.active,1)
  assert.equal(play.state().game.phase,'roll')
})

test('opening src/index.html directly selects the offline game before any module requests',t=>{
  const source=new URL('../src/index.html',import.meta.url)
  const launcher=new JSDOM(readFileSync(source,'utf8'))
  t.after(()=>launcher.window.close())
  const scripts=launcher.window.document.scripts
  assert.equal(scripts.length,1)
  assert.equal(scripts[0].src,'')
  assert.equal(scripts[0].type,'')
  // Run the actual source entry as a classic script. Capture the navigation
  // because jsdom cannot navigate to a second HTML document.
  for(const url of [source.href,'http://localhost/Hoopin/src/']) {
    const targets=[]
    runInNewContext(scripts[0].textContent,{location:{replace:path=>targets.push(new URL(path,url).href)}})
    assert.deepEqual(targets,[new URL('../dist/index.html',url).href])
  }
  assert.doesNotMatch(html,/gameEntry|%DEV%|\.\.\/dist\/index\.html/)
})

test('the top-level file launches the built game, which starts without a server or web storage',t=>{
  const root=new URL('../index.html',import.meta.url)
  const launcher=new JSDOM(readFileSync(root,'utf8'),{url:root.href})
  t.after(()=>launcher.window.close())
  const doc=launcher.window.document
  const refresh=doc.querySelector('meta[http-equiv="refresh"]').content
  const url=new URL(refresh.match(/^0;\s*url=(.+)$/i)[1],root)
  assert.equal(url.href,new URL('../dist/index.html',import.meta.url).href)
  assert.equal(doc.querySelector('a').href,url.href)
  const errors=[]
  const {window:w}=new JSDOM(readFileSync(url,'utf8'),{
    url:url.href,runScripts:'dangerously',
    virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e.message)),
    beforeParse(w) {w.requestAnimationFrame=()=>0},
  })
  t.after(()=>w.close())
  const by=id=>w.document.getElementById(id)
  assert.equal(by('picker').hidden,false)
  by('startGame').click()
  assert.equal(by('picker').hidden,true)
  by('setup').querySelector('span').click()
  assert.equal(by('picker').hidden,false)
  assert.deepEqual(errors,[])
})

test('standalone bundle starts with embedded fonts, arena cheer and functional controls',t=>{
  assert.doesNotMatch(html,/<script src=|<link rel="stylesheet"/)
  assert.match(html,/data:audio\/mpeg;base64,/)
  assert.equal(html.match(/woff2;base64,/g).length,3)
  const {by,state,startGame,choose,customize}=load(t)
  startGame()
  assert.equal(by('roster').children.length,2)
  assert.equal(by('dice').children.length,2)
  assert.equal(by('action').textContent,'Roll dice')
  by('help').click()
  assert.ok(by('dialog').open)
  by('back').click()
  by('sound').click()
  by('view').click()
  by('theme').click()
  by('dialog').querySelector('[data-choice="neon"]').click()
  assert.equal(state().sound,false)
  assert.equal(state().overhead,true)
  assert.equal(state().theme,'neon')
  by('setup').click()
  choose('playerCount',4)
  customize(0,{name:'Fran'})
  startGame()
  assert.equal(state().game.players.length,4)
  assert.equal(by('playerTurn').textContent,'Fran’s turn')
  assert.equal(by('dialog').open,false)
})

test('fresh loads randomize every slot once and retain the displayed looks through start and resume',t=>{
  function lineup(seed) {
    const play=load(t,undefined,390,844,undefined,seed)
    const selection=()=>Object.fromEntries(Array.from(
      play.by('picker').querySelectorAll('[data-key][aria-pressed=true]'),
      ({dataset:{key,value}})=>[key,['skin','hairColor','uniform','shoeColor'].includes(key)?Number(value):value]
    ))
    const first=selection()
    play.choose('playerCount',10)
    const looks=Array.from({length:10},(_,i)=>{
      play.pick('[data-player="'+i+'"]')
      return selection()
    })
    assert.deepEqual(looks[0],first)
    assert.equal(new Set(looks.slice(0,8).map(look=>look.uniform)).size,8)
    assert.equal(new Set(looks.map(look=>look.uniform+'-'+look.hair)).size,10)
    play.choose('playerCount',2)
    play.choose('playerCount',10)
    play.startGame()
    assert.deepEqual(play.state().game.players.map(p=>p.look),looks)
    return play.state()
  }
  const a=lineup(42), b=lineup(1001)
  a.game.players.forEach((p,i)=>assert.notDeepEqual(p.look,b.game.players[i].look))
  const resumed=load(t,a,390,844,undefined,1001)
  assert.deepEqual(roster(resumed.state().game),roster(a.game))
})

test('first launch requires starting a game and saves each player’s own name and look',t=>{
  const {by,state,key,customize,startGame,tick}=load(t)
  assert.equal(state(),null)
  for(const k of [' ','Escape']) {
    key(k)
    tick()
    assert.equal(by('picker').hidden,false)
    assert.equal(state(),null)
  }
  picks.forEach((player,i)=>customize(i,player))
  assert.equal(state(),null)
  startGame()
  assert.deepEqual(roster(state().game),picks)
  const resumed=load(t,state())
  assert.equal(resumed.by('picker').hidden,true)
  assert.equal(resumed.by('playerTurn').textContent,'Alex’s turn')
  resumed.rollPair(2,3)
  assert.deepEqual(roster(resumed.state().game),picks)
})

test('canceling setup discards draft names, looks and team changes without losing the move',t=>{
  const {by,state,key,customize,startGame,pick,choose,rollPair}=load(t)
  startGame()
  rollPair(2,3)
  key('ArrowUp')
  const before=state()
  by('setup').click()
  assert.equal(by('picker').hidden,false)
  choose('playerCount',10)
  choose('teamCount',5)
  customize(0,picks[0])
  pick('[data-team="2"]')
  key('ArrowRight')
  assert.deepEqual(state(),before)
  by('cancelSetup').click()
  assert.equal(by('picker').hidden,true)
  assert.deepEqual(state(),before)
  key('ArrowLeft')
  assert.deepEqual(state().game.path,[START,START-COLS,START-COLS-1])
  assert.deepEqual(roster(state().game),roster(before.game))
})

test('scoreboard portraits open the matching player and Cancel preserves a live game',t=>{
  const game=newGame(10,5)
  game.active=4
  game.players[9].name='Jules'
  const {by,state,rollPair,key}=load(t,{game},390,844)
  rollPair(2,4)
  key('ArrowUp')
  const before=state()
  by('roster').children[9].querySelector('canvas').click()
  assert.equal(by('picker').hidden,false)
  assert.equal(by('playerName').value,'Jules')
  assert.equal(by('slots').children[9].getAttribute('aria-pressed'),'true')
  assert.equal(by('teamOptions').children[4].getAttribute('aria-pressed'),'true')
  by('cancelSetup').click()
  assert.deepEqual(state(),before)
  assert.equal(by('roster').ownerDocument.activeElement,by('roster').children[9])
  by('roster').children[1].querySelector('.name').click()
  assert.equal(by('playerName').value,'Player 2')
  key('Escape')
  assert.equal(by('picker').hidden,true)
  assert.deepEqual(state(),before)
})

test('Players responds during a dice roll and returns to the same roll after Cancel',t=>{
  const {by,state,startGame,tick}=load(t)
  startGame()
  by('action').click()
  const before=state()
  assert.equal(before.game.phase,'move')
  by('setup').click()
  tick(900)
  assert.equal(by('picker').hidden,false)
  by('cancelSetup').click()
  assert.equal(by('dice').classList.contains('rolling'),false)
  assert.deepEqual(state(),before)
  const [a,b]=before.game.dice
  assert.equal(by('action').textContent,(a+b)+' moves left')
})

test('an orange draw survives reload and a fresh yellow adds Heat without a dialog',t=>{
  const {by,state,rollPair,tap,startGame,setRoll}=load(t,undefined,390,844)
  setRoll() // Keep the three stars away from Start.
  startGame()
  rollPair(1,1)
  tap(START-3*COLS)
  assert.equal(state().game.path.length,1)
  tap(START-COLS+1)
  assert.equal(by('action').textContent,'1 move left')
  tap(START-2*COLS+1)
  assert.equal(by('dialogTitle').textContent,'Double or Nothing')
  assert.ok(state().game.players[0].orange)
  const resumed=load(t,state())
  assert.equal(resumed.by('picker').hidden,true)
  assert.equal(resumed.by('dialogTitle').textContent,'Double or Nothing')
  resumed.by('dialogBody').querySelector('[data-value="0"]').click()
  assert.equal(resumed.state().game.players[0].bonus,2)
  resumed.by('resolve').click()
  assert.equal(resumed.state().game.active,1)
  resumed.rollPair(1,1)
  resumed.key('ArrowUp')
  resumed.key('ArrowUp')
  assert.equal(resumed.by('dialog').open,false)
  assert.equal(resumed.state().game.players[1].heat,1)
  assert.match(resumed.by('hint').textContent,/\+1 Heat/)
  assert.equal(resumed.by('heat').querySelectorAll('.lit').length,1)
  assert.equal(resumed.state().game.players[1].red,false)
})

test('the Heat Meter redeems a reroll and extra moves from the board without double-spending',t=>{
  const game=newGame()
  game.players[0].heat=3
  const {by,state,rollPair,setRoll}=load(t,{game},390,844)
  rollPair(1,2)
  assert.match(by('heat').getAttribute('aria-label'),/3 of 5/)
  by('heat').click()
  const reward=id=>by('dialogBody').querySelector('[data-reward="'+id+'"]')
  assert.equal(reward('mvp').disabled,true)
  const reroll=reward('reroll')
  reroll.click()
  reroll.click()
  assert.equal(state().game.players[0].heat,1)
  assert.equal(state().game.players[0].powers.reroll,1)
  assert.equal(by('heat').querySelectorAll('.lit').length,1)
  setRoll(3,4)
  by('dialogBody').querySelector('[data-power="reroll"]').click()
  assert.equal(by('action').textContent,'7 moves left')
  by('heat').click()
  reward('moves').click()
  assert.equal(by('dialog').open,false)
  assert.equal(by('action').textContent,'9 moves left')
  assert.equal(state().game.players[0].heat,0)
  const saved=load(t,state())
  assert.equal(saved.by('action').textContent,'9 moves left')
  assert.equal(saved.by('heat').querySelectorAll('.lit').length,0)
})

test('Heat can block a red draw while keeping that tile deactivated',t=>{
  const game=newGame()
  game.players[0].heat=5
  const play=redLanding(t,20,game)
  play.by('heatShield').click()
  const saved=play.state().game
  assert.equal(saved.active,1)
  assert.equal(saved.players[0].heat,1)
  assert.equal(saved.players[0].red,true)
  assert.equal(saved.players[0].powers.shield,0)
  assert.deepEqual(saved.spent,[START-COLS])
})

test('a Golden Square stays spent across a reload and a full round until a new match',t=>{
  const game=newGame()
  game.golden=[0,1,START+2]
  const play=load(t,{game},390,844)
  play.rollPair(1,1)
  play.key('ArrowRight')
  play.key('ArrowRight')
  assert.equal(play.by('dialogTitle').textContent,'Golden Touch')
  assert.match(play.by('dialogBody').textContent,/Golden Square.*Saved in Power-ups/)
  const saved=play.state()
  assert.equal(saved.game.players[0].powers.touch,1)
  assert.deepEqual(saved.game.spent,[START+2])
  assert.deepEqual(saved.game.golden,[0,1])
  const next=load(t,saved)
  assert.deepEqual(next.state(),saved)
  next.by('resolve').click()
  assert.equal(next.state().game.players[0].powers.touch,1)
  assert.equal(next.state().game.active,1)
  assert.deepEqual(next.state().game.golden,[0,1])
  passTurn(next)
  assert.equal(next.state().game.round,2)
  assert.deepEqual(next.state().game.golden,[0,1])
  assert.deepEqual(next.state().game.spent,[START+2])
  next.by('setup').click()
  next.startGame()
  assert.equal(next.state().game.golden.length,3)
  assert.deepEqual(next.state().game.spent,[])
})

test('Move instead returns to the court and a new 3PT spot can use Golden Touch',t=>{
  const game=newGame()
  game.players[0].cell=SHOT
  game.players[0].powers.touch=1
  game.phase='shoot'
  const play=load(t,{game},390,844)
  play.by('moveInstead').click()
  assert.equal(play.by('shooter').hidden,true)
  assert.equal(play.state().game.phase,'roll')
  play.rollPair(1,2)
  play.key('q')
  play.key('ArrowLeft')
  play.key('ArrowLeft')
  assert.equal(play.state().game.players[0].cell,SHOTS[1])
  assert.equal(play.by('shooter').querySelector('h2').textContent,'Left wing')
  assert.equal(play.by('moveInstead').hidden,true)
  assert.equal(play.by('shotPowers').hidden,false)
  play.by('shotPowers').click()
  play.by('dialogBody').querySelector('[data-power="touch"]').click()
  assert.match(play.by('attempts').textContent,/Golden Touch/)
  play.drag(.7)
  play.by('moveInstead').click()
  assert.equal(play.state().game.players[0].makes,2)
  assert.equal(play.state().game.players[0].goldenTouch,false)
  assert.equal(play.state().game.phase,'shoot')
  assert.deepEqual(play.state().game.shots,[true])
})

test('Courtside Pass labels occupied destinations and swaps in the built game',t=>{
  const game=newGame()
  game.players[0].cell=START+1
  game.players[0].powers.pass=1
  Object.assign(game.players[1],{cell:SHOTS[0],name:'A <3'})
  const {by,state}=load(t,{game})
  by('powers').click()
  by('dialogBody').querySelector('[data-power="pass"]').click()
  const destinations=by('dialogBody').querySelectorAll('.options button')
  assert.equal(destinations.length,5)
  assert.equal(destinations[0].textContent,'Left corner · Swap with A <3')
  destinations[0].click()
  assert.deepEqual(state().game.players.map(p=>p.cell),[SHOTS[0],START+1])
  assert.equal(by('shooter').hidden,false)
  assert.equal(by('moveInstead').hidden,true)
})

test('Power-ups can clean a penalty, claim a credit and choose an exact move budget',t=>{
  const game=newGame()
  Object.assign(game.players[0].powers,{clean:1,ticket:1,perfect:1})
  game.players[0].sprained=true
  const {by,state}=load(t,{game})
  function power(id) {
    by('powers').click()
    by('dialogBody').querySelector('[data-power="'+id+'"]').click()
  }
  power('clean')
  assert.equal(state().game.players[0].sprained,false)
  power('ticket')
  by('dialogBody').querySelector('.options button').click()
  assert.equal(state().game.players[0].red,true)
  power('perfect')
  const options=by('dialogBody').querySelectorAll('.options button')
  assert.equal(options.length,12)
  options[11].click()
  assert.equal(by('action').textContent,'12 moves left')
  assert.equal(state().game.players[0].powers.perfect,0)
})

function redLanding(t,draw,game=newGame()) {
  game.golden=[0,1,2] // Keep the yellow landings after these penalties ordinary.
  const play=load(t,{game},390,844)
  play.rollPair(1,1,draw)
  play.key('ArrowRight')
  play.key('q')
  assert.equal(play.state().game.phase,'card')
  assert.equal(play.by('dialog').open,true)
  assert.match(play.by('dialogBody').textContent,/Red penalty/)
  assert.doesNotMatch(play.by('dialogBody').textContent,/physical/)
  return play
}

function passTurn(play) {
  play.rollPair(1,1)
  play.key('ArrowRight')
  play.key('ArrowLeft')
  play.by('action').click()
}

test('an old save keeps its in-progress path for a go-back penalty',t=>{
  const game=newGame()
  delete game.penalty
  delete game.version
  for (const p of game.players) p.cell=112
  for (const p of game.players) {
    for (const field of ['trail','skip','horizontal','opponentTurns','lowest']) delete p[field]
  }
  const via=113
  Object.assign(game,{phase:'move',dice:[1,1],path:[112,via]})
  game.players[0].cell=via
  const play=load(t,{game})
  play.setRoll(.55)
  play.key('q')
  assert.equal(play.by('dialogTitle').textContent,'Traveling')
  play.by('resolve').click()
  const p=play.state().game.players[0]
  assert.equal(p.cell,START)
  assert.equal(p.red,true)
})

test('a saved red draw resolves once and a skipped player is announced on the court',t=>{
  const play=redLanding(t,3)
  assert.equal(play.by('dialogTitle').textContent,'Benched!')
  const resumed=load(t,play.state())
  assert.equal(resumed.by('dialogTitle').textContent,'Benched!')
  resumed.by('resolve').click()
  passTurn(resumed)
  assert.equal(resumed.state().game.active,1)
  assert.equal(resumed.by('toast').textContent,'Player 1 skips a turn')
  passTurn(resumed)
  assert.equal(resumed.state().game.active,0)
})

test('horizontal penalties guide taps and keyboard moves, including on a team',t=>{
  const play=redLanding(t,4,newGame(2,1))
  play.by('resolve').click()
  passTurn(play)
  assert.match(play.by('hint').textContent,/Left or right only/)
  assert.equal(play.by('hint').classList.contains('teamSummary'),false)
  play.rollPair(1,1)
  const before=play.state()
  play.key('q')
  play.tap(START)
  assert.equal(play.by('toast').textContent,'Left or right only')
  assert.deepEqual(play.state(),before)
  play.tap(START-COLS+1)
  assert.equal(play.by('action').textContent,'1 move left')
  play.key('ArrowRight')
  assert.equal(play.state().game.players[0].cell,START-COLS+2)
})

test('an opponent gets a named handoff before moving the active player’s piece',t=>{
  const game=newGame()
  game.players[1].name='Max <3'
  const play=redLanding(t,5,game)
  assert.match(play.by('dialogBody').textContent,/Max <3 picks your moves/)
  play.by('resolve').click()
  passTurn(play)
  assert.match(play.by('hint').textContent,/Max <3 picks moves/)
  play.rollPair(1,1)
  assert.equal(play.by('dialogTitle').textContent,'Pass to Max <3')
  play.key('ArrowRight')
  assert.equal(play.state().game.path.length,1)
  play.by('takeControl').click()
  play.key('ArrowRight')
  const saved=play.state()
  assert.equal(saved.game.players[0].cell,START-COLS+1)
  assert.equal(saved.game.players[1].cell,START)
  const resumed=load(t,saved)
  assert.equal(resumed.by('dialogTitle').textContent,'Pass to Max <3')
  resumed.by('takeControl').click()
  resumed.key('ArrowRight')
  assert.equal(resumed.by('dialog').open,false)
  assert.equal(resumed.state().game.players[0].heat,1)
  assert.equal(resumed.state().game.players[1].heat,0)
})

test('all three dice roll on screen and one tied minimum counts after a reload',t=>{
  const play=redLanding(t,6)
  play.by('resolve').click()
  passTurn(play)
  assert.equal(play.by('action').textContent,'Roll 3 dice')
  assert.equal(play.by('dice').children.length,3)
  play.setRoll(6,1,1)
  play.by('action').click()
  play.tick(125)
  assert.equal(play.by('dice').children.length,3)
  assert.deepEqual(play.state().game.dice,[6,1,1])
  play.tick()
  for (const {by} of [play,load(t,play.state())]) {
    assert.equal(by('action').textContent,'1 move left')
    assert.equal(by('dice').querySelectorAll('.counted').length,1)
    assert.ok(by('dice').children[1].classList.contains('counted'))
    assert.match(by('dice').getAttribute('aria-label'),/6, 1, 1.*lowest die counts, 1/)
  }
  play.key('ArrowRight')
  play.by('action').click()
  assert.equal(play.by('dice').children.length,2)
})

test('Easy mode is opt-in, saved for the whole match and safe to cancel during setup',t=>{
  const {by,state,startGame}=load(t)
  assert.equal(by('easyMode').checked,false)
  by('easyMode').click()
  startGame()
  const first=state()
  assert.equal(first.easy,true)
  const resumed=load(t,first)
  resumed.by('setup').click()
  assert.equal(resumed.by('easyMode').checked,true)
  resumed.by('easyMode').click()
  resumed.by('cancelSetup').click()
  assert.deepEqual(resumed.state(),first)
  resumed.by('help').click()
  assert.equal(resumed.by('helpEasy').checked,true)
  resumed.by('helpEasy').click()
  resumed.by('back').click()
  assert.equal(resumed.state().easy,false)
  assert.deepEqual(resumed.state().game,first.game)
  resumed.by('setup').click()
  assert.equal(resumed.by('easyMode').checked,false)
})

test('only Easy mode predicts a successful drag, and both modes count the same shot',t=>{
  const game=newGame()
  game.phase='shoot'
  game.players[0].cell=SHOT
  const shotTime=shotResult(shotLayout(390,844),{angle:52,power:.70}).eventTime
  for(const easy of [false,true]) {
    const {by,state,pull,tick}=load(t,{game,easy},390,844)
    const ready=()=>by('aimLabel').parentElement.classList.contains('ready')
    assert.equal(/green/i.test(by('shotTip').textContent),easy)
    const release=pull(.7)
    assert.equal(ready(),easy)
    assert.equal(/on target/i.test(by('shotTip').textContent),easy)
    assert.equal(state().game.shots.length,0)
    release()
    assert.equal(ready(),false)
    tick(shotTime*1000+100)
    assert.equal(by('aimLabel').textContent,'Swish!')
    assert.equal(ready(),easy)
    tick(4400)
    assert.equal(ready(),false)
    assert.equal(state().game.players[0].makes,1)
    const miss=pull(.30)
    assert.equal(ready(),false)
    assert.doesNotMatch(by('shotTip').textContent,/on target/i)
    miss()
    tick(4400)
    assert.deepEqual(state().game.shots,[true,false])
  }
})

test('legacy saves use the short guide and keyboard assists can be switched without spending a shot',t=>{
  const game=newGame()
  game.phase='shoot'
  game.players[0].cell=SHOT
  const {by,state,key}=load(t,{game})
  const aim=()=>{
    key(' ')
    for(let i=0;i<15;i++) key('ArrowRight')
  }
  for(const easy of [false,true,false]) {
    assert.equal(state().easy,easy)
    assert.equal(/Easy mode/.test(by('attempts').textContent),easy)
    aim()
    assert.equal(by('aimLabel').parentElement.classList.contains('ready'),easy)
    assert.deepEqual(state().game,game)
    by('help').click()
    by('helpEasy').click()
    by('back').click()
    assert.equal(by('aimLabel').parentElement.classList.contains('ready'),false)
    assert.equal(/green/i.test(by('shotTip').textContent),!easy)
    assert.deepEqual(state().game,game)
  }
  const resumed=load(t,state())
  assert.match(resumed.by('shotTip').textContent,/green/i)
  assert.deepEqual(resumed.state().game.shots,[])
})

test('touch release counts exactly once, supports misses and offers another shot or a move next turn',t=>{
  const {by,state,rollPair,key,drag,tick,startGame,setRoll}=load(t,undefined,390,844)
  setRoll()
  startGame()
  rollPair(5,5)
  for(let i=0;i<8;i++) key('ArrowUp')
  assert.equal(by('action').textContent,'Shoot now')
  by('action').click()
  assert.equal(by('shooter').hidden,false)
  assert.equal(by('moveInstead').hidden,true)
  drag(.01)
  assert.deepEqual(state().game.shots,[])
  drag(.70)
  assert.deepEqual(state().game.shots,[true])
  by('sound').click()
  drag(.70)
  assert.deepEqual(state().game.shots,[true])
  tick(4400)
  assert.equal(by('attempts').textContent,'Attempt 2 of 2')
  drag(.30)
  tick(4400)
  assert.deepEqual(state().game.shots,[true,false])
  assert.equal(by('action').textContent,'End turn')
  by('action').click()
  rollPair(1,1)
  key('ArrowUp')
  key('ArrowRight')
  by('action').click()
  assert.equal(state().game.phase,'shoot')
  assert.equal(by('moveInstead').hidden,false)
  assert.equal(by('attempts').textContent,'Attempt 1 of 2')
  assert.equal(state().game.players[0].makes,1)
  key(' ')
  for(let i=0;i<15;i++) key('ArrowRight')
  key(' ')
  tick(4400)
  assert.equal(state().game.players[0].makes,2)
  assert.equal(by('moveInstead').hidden,true)
})

test('an unlocked finish stops early, and a rematch keeps the picks but resets goals and board',t=>{
  const game=newGame(3)
  picks.forEach((player,i)=>Object.assign(game.players[i],player))
  Object.assign(game.players[0],{cell:FINISH+COLS,red:true,orange:true,makes:4})
  const {by,state,rollPair,tap,startGame}=load(t,{game})
  rollPair(6,6)
  tap(FINISH)
  assert.equal(by('dialogTitle').textContent,'Alex wins!')
  by('again').click()
  startGame()
  assert.deepEqual(roster(state().game),roster(game))
  assert.equal(state().game.players[0].name,'Alex')
  assert.equal(state().game.players[0].cell,START)
  assert.equal(state().game.players[0].makes,0)
  assert.equal(state().game.players[0].orange,false)
})

test('starting a new lineup immediately repaints card spaces without resizing the window',t=>{
  const width=1440,height=900
  const {by,choose,startGame,setRoll,state}=load(t,undefined,width,height)
  const view=projection(width,height)
  const ctx=by('scene').getContext('2d')
  const green=cell=>{
    const [x,y]=view.project(cell%COLS+.2,Math.floor(cell/COLS)+.38)
    return ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data[1]
  }
  for (const count of [10,2,5]) {
    if (by('picker').hidden) by('setup').click()
    choose('playerCount',count)
    choose('teamCount',1)
    setRoll()
    startGame()
    assert.equal(state().game.players.length,count)
    assert.equal(green(81)<85,count===10,'red at full capacity')
    assert.equal(green(68)<170,count>=5,'orange from five players')
  }
})

test('a good landing plays the embedded cheer, and muting stops it without losing the turn',async t=>{
  const events=[]
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){}}
  class Audio {
    state='running'
    currentTime=0
    createOscillator(){return {frequency:param,connect:g=>g,start(){},stop(){}}}
    createGain(){return {gain:param,connect(){}}}
    createBufferSource(){return {connect:g=>g,start:()=>events.push('cheer'),stop:()=>events.push('stop')}}
    async decodeAudioData(data) {
      events.push(data.byteLength)
      return {}
    }
  }
  const {by,key,rollPair,state,startGame}=load(t,undefined,900,650,Audio)
  startGame()
  rollPair(1,1)
  await new Promise(resolve=>setImmediate(resolve))
  const bytes=readFileSync(new URL('../assets/arena-cheer.mp3',import.meta.url)).length
  assert.deepEqual(events,[bytes])
  key('ArrowUp')
  assert.deepEqual(events,[bytes])
  key('e')
  assert.deepEqual(events,[bytes,'cheer'])
  by('dialogBody').querySelector('[data-value="0"]').click()
  by('resolve').click()
  by('sound').click()
  assert.deepEqual(events,[bytes,'cheer','stop'])
  rollPair(2,2)
  for(let i=0;i<4;i++) key('ArrowUp')
  assert.equal(state().game.players[1].orange,true)
  assert.deepEqual(events,[bytes,'cheer','stop'])
})

test('a blank legacy save goes to Player Select, while a live legacy match keeps its progress',t=>{
  const game=newGame(3)
  delete game.teamCount
  for(const p of game.players) {
    delete p.look
    delete p.team
    delete p.finished
  }
  game.players[1].name='Dev'
  const fresh=load(t,{game})
  assert.equal(fresh.by('picker').hidden,false)
  fresh.pick('[data-player="1"]')
  assert.equal(fresh.by('playerName').value,'Dev')
  game.round=4
  game.active=1
  Object.assign(game.players[1],{makes:2,red:true,cell:START-3*COLS})
  const resumed=load(t,{game})
  assert.equal(resumed.by('picker').hidden,true)
  const saved=resumed.state().game
  assert.equal(saved.round,4)
  assert.equal(saved.active,1)
  assert.equal(saved.teamCount,0)
  assert.ok(saved.players.every(p=>p.team===0 && p.finished===false))
  assert.equal(saved.players[1].makes,2)
  assert.equal(saved.players[1].red,true)
  assert.equal(saved.players[1].cell,game.players[1].cell)
  assert.deepEqual(roster(saved).map(p=>p.look),newGame(3).players.map(p=>p.look))
})

test('slot ten retains its name and uniform after temporarily shrinking the lineup',t=>{
  const {by,pick,choose,customize,state,startGame}=load(t,undefined,375,750,undefined,42)
  const hero=()=>by('preview').getContext('2d').getImageData(290,170,270,510).data
  const first=hero()
  choose('playerCount',10)
  customize(9,picks[0])
  assert.notDeepEqual(hero(),first)
  choose('playerCount',2)
  choose('playerCount',10)
  pick('[data-player="9"]')
  assert.equal(by('playerName').value,picks[0].name)
  for(const [key,value] of Object.entries(picks[0].look)) {
    const matches=by('picker').querySelectorAll('[data-key="'+key+'"][aria-pressed=true]')
    assert.equal(matches.length,1)
    assert.equal(matches[0].dataset.value,String(value))
  }
  startGame()
  assert.equal(state().game.players.length,10)
  assert.deepEqual(roster(state().game)[9],picks[0])
  assert.equal(by('roster').children[9].style.getPropertyValue('--team'),'#f6f9ff')
})

test('ten independent players each get a turn before the next round',t=>{
  const {by,state,choose,startGame,rollPair,key,setRoll}=load(t)
  assert.deepEqual(Array.from(by('playerCount').options,o=>o.value),['2','3','4','5','6','7','8','9','10'])
  choose('playerCount',10)
  assert.equal(by('teamCount').value,'0')
  setRoll()
  startGame()
  assert.equal(state().game.teamCount,0)
  assert.ok(state().game.players.every(p=>p.team===0))
  const routes=[
    ['q','q'],['q','ArrowUp'],['ArrowUp','ArrowUp'],['e','e'],
    ['q','ArrowLeft'],['e','ArrowRight'],['ArrowLeft','ArrowLeft'],['ArrowRight','ArrowRight'],
    ['ArrowLeft','ArrowUp'],['ArrowRight','ArrowUp'],
  ]
  for(let i=0;i<10;i++) {
    const {game}=state()
    assert.equal(game.round,1)
    assert.equal(game.active,i)
    assert.equal(game.players[i].cell,START)
    assert.equal(by('playerTurn').textContent,game.players[i].name+'’s turn')
    rollPair(1,1)
    routes[i].forEach(key)
    assert.equal(state().game.players[i].heat,1)
    assert.equal(by('action').textContent,'End turn')
    by('action').click()
  }
  assert.equal(state().game.round,2)
  assert.equal(state().game.active,0)
  assert.equal(new Set(state().game.players.map(p=>p.cell)).size,10)
})

test('the selector allows at most one team per pair of players, or none',t=>{
  const {by,state,choose,startGame}=load(t)
  const options=()=>Array.from(by('teamCount').options).filter(o=>!o.disabled).map(o=>o.value)
  assert.deepEqual(options(),['0','1'])
  choose('playerCount',10)
  assert.deepEqual(options(),['0','1','2','3','4','5'])
  choose('teamCount',5)
  choose('playerCount',7)
  assert.deepEqual(options(),['0','1','2','3'])
  assert.equal(by('teamCount').value,'3')
  choose('playerCount',3)
  choose('teamCount',1)
  startGame()
  assert.equal(state().game.teamCount,1)
  assert.deepEqual(state().game.players.map(p=>p.team),[1,1,1])
  by('setup').click()
  choose('teamCount',0)
  startGame()
  assert.equal(state().game.teamCount,0)
  assert.deepEqual(state().game.players.map(p=>p.team),[0,0,0])
})

test('five teams start balanced, require a valid swap and retain those assignments for a rematch',t=>{
  const {by,state,choose,pick,customize,startGame}=load(t)
  choose('playerCount',10)
  choose('teamCount',5)
  startGame()
  const initial=state()
  assert.equal(initial.game.teamCount,5)
  assert.deepEqual(initial.game.players.map(p=>p.team),[1,2,3,4,5,1,2,3,4,5])
  by('setup').click()
  customize(9,picks[0])
  pick('[data-team="2"]')
  assert.ok(by('startGame').disabled)
  by('startGame').click()
  assert.equal(by('picker').hidden,false)
  assert.deepEqual(state(),initial)
  pick('[data-player="1"]')
  pick('[data-team="5"]')
  assert.equal(by('startGame').disabled,false)
  startGame()
  const save=state()
  const teams=[1,5,3,4,5,1,2,3,4,2]
  assert.deepEqual(save.game.players.map(p=>p.team),teams)
  assert.deepEqual(roster(save.game)[9],picks[0])

  // Restore late in a round, with one Team 2 member already across the finish.
  const {game}=save
  game.active=9
  game.round=8
  const ready={red:true,orange:true,makes:4}
  Object.assign(game.players[6],ready,{cell:FINISH,finished:true})
  Object.assign(game.players[9],ready,{cell:FINISH+COLS})
  const resumed=load(t,save)
  assert.equal(resumed.by('picker').hidden,true)
  assert.deepEqual(resumed.state().game,game)
  resumed.rollPair(1,1)
  resumed.tap(FINISH)
  assert.equal(resumed.state().game.phase,'won')
  assert.equal(resumed.by('dialogTitle').textContent,'Team 2 wins!')
  resumed.by('again').click()
  assert.equal(resumed.by('playerCount').value,'10')
  assert.equal(resumed.by('teamCount').value,'5')
  resumed.startGame()
  const fresh=resumed.state().game
  assert.equal(fresh.teamCount,5)
  assert.deepEqual(fresh.players.map(p=>p.team),teams)
  assert.deepEqual(roster(fresh),roster(game))
  assert.ok(fresh.players.every(p=>!p.finished && !p.orange && !p.red && !p.makes && p.cell===START))
})

test('a two-player cooperative team needs separate finish crossings before winning',t=>{
  const game=newGame(2,1)
  game.players.forEach((p,i)=>Object.assign(p,{cell:FINISH+COLS+i,orange:true,red:true,makes:4}))
  const {by,state,rollPair,tap}=load(t,{game})
  rollPair(2,2)
  tap(FINISH)
  assert.equal(state().game.phase,'end')
  assert.deepEqual(state().game.players.map(p=>p.finished),[true,false])
  assert.equal(by('dialog').open,false)
  assert.match(by('hint').textContent,/Sit out/)
  assert.match(by('teamProgress').textContent,/2\/2 ready · 1\/2 finished/)
  by('action').click()
  assert.equal(state().game.active,1)
  rollPair(1,2)
  tap(FINISH)
  assert.equal(state().game.phase,'won')
  assert.deepEqual(state().game.players.map(p=>p.finished),[true,true])
  assert.equal(by('dialogTitle').textContent,'Team 1 wins!')
})

function twoFinished() {
  const game=newGame(5,2)
  game.active=4
  game.round=5
  for(const i of [0,2]) Object.assign(game.players[i],{cell:FINISH,finished:true,makes:4,orange:true,red:true})
  Object.assign(game.players[4],{red:true,makes:4,name:'Kai <3'})
  return game
}

test('returning to Start for a final red card keeps the team win after confirmation',t=>{
  const game=twoFinished()
  Object.assign(game.players[4],{red:false,orange:true})
  const play=redLanding(t,2,game)
  assert.equal(play.by('dialogTitle').textContent,'Out of Bounds')
  assert.equal(play.by('resolve').textContent,'Apply penalty')
  play.by('resolve').click()
  assert.equal(play.state().game.players[4].cell,START)
  assert.equal(play.by('dialogTitle').textContent,'Team 1 wins!')
  assert.equal(load(t,play.state()).state().game.phase,'won')
})

test('standings group teammates, show personal goals and preserve the current move',t=>{
  const game=twoFinished()
  const {by,state,rollPair,key}=load(t,{game},390,844)
  assert.equal(by('round').textContent,'Team 1 · Round 5')
  assert.equal(by('roster').querySelectorAll('.finished').length,2)
  rollPair(1,1)
  key('ArrowUp')
  const before=state()
  by('standings').click()
  const tables=by('results').querySelectorAll('table')
  assert.equal(tables.length,2)
  assert.match(tables[0].caption.textContent,/2\/3 ready · 2\/2 finished/)
  assert.equal(tables[1].tBodies[0].rows.length,2)
  assert.deepEqual(Array.from(tables[0].querySelector('tr.active').cells,c=>c.textContent),
    ['Kai <3','–','✓','4/4','–'])
  by('back').click()
  assert.equal(by('dialog').open,false)
  assert.deepEqual(state(),before)
  key('e')
  assert.equal(state().game.phase,'card')
  assert.equal(by('dialogTitle').textContent,'Double or Nothing')
  const resumed=load(t,state())
  assert.equal(resumed.by('dialogTitle').textContent,'Double or Nothing')
  resumed.by('dialogBody').querySelector('[data-value="0"]').click()
  resumed.by('resolve').click()
  assert.equal(resumed.by('dialogTitle').textContent,'Team 1 wins!')
  assert.equal(resumed.by('dialogBody').querySelector('.winners').textContent,'Player 1 · Player 3 · Kai <3')
  assert.equal(resumed.state().game.players[4].finished,false)
  assert.equal(resumed.state().game.phase,'won')
})

test('a winning release that completes the last personal goal survives a mid-flight reload',t=>{
  const game=twoFinished()
  Object.assign(game.players[4],{cell:SHOT,orange:true,makes:3})
  game.phase='shoot'
  const {by,state,drag,tick}=load(t,{game},390,844)
  assert.equal(by('shooterName').textContent,'Team 1 · Kai <3 · 3/4 made')
  drag(.7)
  const released=state()
  assert.equal(released.game.phase,'won')
  assert.equal(released.game.players[4].makes,4)
  tick(4400)
  assert.equal(by('dialogTitle').textContent,'Team 1 wins!')
  assert.deepEqual(state(),released)
  const resumed=load(t,released)
  assert.equal(resumed.by('dialogTitle').textContent,'Team 1 wins!')
  assert.equal(resumed.by('goals').querySelector('[data-goal="finish"]').classList.contains('done'),false)
  assert.deepEqual(resumed.state(),released)
})

test('the start queue stays off court and neither tap nor keyboard can enter an occupied space',t=>{
  const game=newGame(10)
  game.players[1].cell=START-COLS
  const play=load(t,{game},390,844)
  play.rollPair(1,1)
  const before=play.state()
  play.key('ArrowUp')
  play.tap(START-COLS)
  assert.deepEqual(play.state(),before)
  assert.equal(play.by('toast').textContent,'Space occupied')
  play.key('q')
  assert.equal(play.state().game.players[0].cell,START-COLS-1)
})

test('the MVP card resolves all three shots, survives a mid-flight reload and earns one exchange',t=>{
  const first=load(t,{game:newGame(),easy:true},390,844)
  first.setRoll(1,1,6.45,3.5)
  first.by('action').click()
  first.tick()
  first.key('ArrowUp')
  first.key('e')
  assert.equal(first.by('dialogTitle').textContent,'MVP Challenge')
  const position=first.state().game.players[0].cell
  first.by('takeShot').click()
  assert.equal(first.by('shooter').querySelector('h2').textContent,'Free throw')
  first.drag(.50)
  const released=first.state()
  first.by('sound').click()
  assert.deepEqual(first.state().game,released.game)
  first.tick(4500)
  assert.deepEqual(first.state().game,released.game)
  const play=load(t,released)
  for (const [name,power] of [['Top of the key',.7],['Half court',.94]]) {
    play.by('takeShot').click()
    assert.equal(play.by('shooter').querySelector('h2').textContent,name)
    play.drag(power)
    play.tick(5000)
  }
  const player=play.state().game.players[0]
  assert.equal(player.powers.mvp,1)
  assert.equal(player.makes,0)
  assert.equal(player.cell,position)
  play.by('resolve').click()
  passTurn(play)
  play.by('powers').click()
  play.by('dialogBody').querySelector('[data-power="mvp"]').click()
  play.by('dialogBody').querySelector('.options button').click()
  assert.equal(play.state().game.players[0].powers.mvp,0)
  assert.equal(play.state().game.players[0].powers.shield,1)
  play.rollPair(1,1,20)
  play.key('ArrowLeft')
  play.key('ArrowDown')
  assert.equal(play.by('dialogTitle').textContent,'Ejected!')
  play.by('shield').click()
  const protectedPlayer=play.state().game.players[0]
  assert.equal(protectedPlayer.red,true)
  assert.equal(protectedPlayer.orange,true)
  assert.equal(protectedPlayer.powers.shield,0)
})

test('active Double Overtime goals agree across the HUD, roster and standings',t=>{
  const game=newGame()
  Object.assign(game.players[0],{doubled:['orange','red','makes'],red:true,orange:true,makes:4})
  const {by}=load(t,{game})
  assert.match(by('roster').firstChild.title,/4\/8 threes · Orange 1\/2 · Red 1\/2/)
  assert.equal(by('goals').querySelector('[data-goal=red] b').textContent,'1/2')
  assert.match(by('goals').querySelector('[data-goal=shots]').textContent,/8 threes4\/8/)
  by('standings').click()
  assert.deepEqual(Array.from(by('results').querySelectorAll('tr.active td'),c=>c.textContent).slice(1),['1/2','1/2','4/8','–'])
})

test('Ice the Shooter suppresses Easy mode until the challenge ends',t=>{
  const play=load(t,{game:newGame(),easy:true})
  play.setRoll(1,1,.5+6*32.5/40)
  play.by('action').click()
  play.tick()
  play.key('ArrowUp')
  play.key('e')
  assert.equal(play.by('dialogTitle').textContent,'Ice the Shooter')
  const choose=n=>play.by('dialogBody').querySelector('[data-value="'+n+'"]').click()
  choose(1)
  choose(2)
  play.by('takeShot').click()
  const release=play.pull(.7)
  assert.equal(play.by('aimLabel').textContent,'Guides off')
  assert.doesNotMatch(play.by('shotTip').textContent,/green|on target/i)
  release()
  play.tick(4500)
  assert.equal(play.state().easy,true)
  assert.equal(play.state().game.players[0].powers.shield,1)
})

test('a banked three completes the extra shooting goal and unlocks movement',t=>{
  const game=newGame()
  Object.assign(game.players[0],{cell:SHOT,makes:4,glass:true})
  game.phase='shoot'
  const play=load(t,{game,easy:true})
  const release=play.pull(.81)
  assert.match(play.by('shotTip').textContent,/Bank shot/)
  release()
  play.tick(4200)
  assert.equal(play.state().game.players[0].glass,false)
  assert.equal(play.state().game.phase,'end')
  assert.equal(play.state().game.players[0].makes,4)
})

test('all three complete deck guides are available without spending the turn',t=>{
  const {by,state}=load(t,{game:newGame()})
  const before=state()
  by('help').click()
  assert.match(by('dialogBody').textContent,/Privacy Mode.*Lock In.*Reveal Results/)
  const titles=color=>Array.from(by('dialogBody').querySelectorAll('.deck.'+color+' h3'),h=>h.textContent)
  const red=titles('red'),orange=titles('orange')
  assert.equal(titles('yellow').length,6)
  assert.equal(titles('yellow').at(-1),'6. Golden Ticket')
  assert.equal(red.length,21)
  assert.equal(red.at(-1),'21. Double Overtime')
  assert.equal(orange.length,40)
  assert.equal(orange.at(-1),'40. MVP Challenge')
  by('back').click()
  assert.deepEqual(state(),before)
})

function dealPair(t,id,teams=0) {
  const game=newGame(2,teams)
  game.players.forEach((p,i)=>Object.assign(p,picks[i]))
  const play=load(t,{game,theme:'neon'},844,390)
  play.setRoll(1,1,.5+6*(id-.5)/40)
  play.by('action').click()
  play.tick()
  play.key('ArrowUp')
  play.key('e')
  assert.equal(play.state().game.challenge.id,id)
  assert.equal(play.by('dialog').dataset.privacy,undefined)
  const partner=play.by('dialogBody').querySelector('[data-value="1"]')
  partner.click()
  partner.click() // a detached partner button cannot submit a private choice
  return play
}

function privacyStage(play,screen) {
  const dialog=play.by('dialog')
  assert.ok(dialog.open)
  assert.equal(dialog.dataset.privacy,screen)
  assert.equal(dialog.querySelector('.close').hidden,true)
  assert.equal(play.by('privacyArena').hidden,false)
  assert.equal(dialog.querySelector('[title],[role="status"],[aria-live]'),null)
  if(screen!=='results') assert.equal(dialog.querySelector('.revealRow'),null)
  if(screen!=='pick') assert.equal(dialog.querySelector('.privateChoices,[aria-pressed]'),null)
}

function pressPrivacy(play,id) {
  play.tick(500)
  const b=play.by(id)
  assert.ok(b && !b.disabled,id)
  b.click()
  return b
}

function ready(play,name) {
  privacyStage(play,'handoff')
  assert.equal(play.by('dialogTitle').textContent,'Pass the device to '+name)
  assert.ok(play.by('dialogBody').querySelector('.privacyPlayer canvas'))
  pressPrivacy(play,'privacyReady')
  privacyStage(play,'pick')
  assert.ok(play.by('lockIn').disabled)
  assert.equal(play.by('dialogBody').querySelector('[aria-pressed=true]'),null)
  return [...play.by('dialogBody').querySelectorAll('.privateChoices button')]
}

test('a newer save immediately covers a private pick and prevents stale commits',t=>{
  const play=dealPair(t,24,1)
  const {by,state}=play
  const [pass]=ready(play,'Alex')
  pass.click()
  const lock=by('lockIn')
  const w=by('scene').ownerDocument.defaultView
  const newer={...state(),sound:false}
  w.localStorage.setItem(storage,JSON.stringify(newer))
  w.dispatchEvent(new w.StorageEvent('storage',{key:storage,newValue:JSON.stringify(newer)}))
  assert.equal(by('dialog').dataset.privacy,undefined)
  assert.ok(by('reloadMatch'))
  assert.equal(by('dialogBody').querySelector('.privateChoices'),null)
  assert.equal(by('dialog').dispatchEvent(new w.Event('cancel',{cancelable:true})),false)
  lock.click()
  assert.deepEqual(state(),newer)
})

test('Hero Ball conceals draft picks on focus changes and reload, blocks shortcuts and cannot skip a handoff',t=>{
  let play=dealPair(t,24,1)
  const initial=play.state()
  play=load(t,initial,375,667)
  const {by}=play
  const dialog=by('dialog'),doc=dialog.ownerDocument,w=doc.defaultView
  const style=w.getComputedStyle(dialog)
  assert.equal(style.position,'fixed')
  assert.equal(style.maxHeight,'none')
  assert.equal(style.maxWidth,'none')
  assert.equal(style.animation,'none')
  assert.equal(style.backgroundColor,'rgb(7, 13, 45)')
  assert.match(by('dialogBody').textContent,/#1 · Team 1/)
  const [pass,shoot]=ready(play,'Alex')
  assert.equal(doc.activeElement,by('dialogTitle'))
  by('lockIn').click()
  shoot.click()
  pass.click()
  assert.equal(pass.getAttribute('aria-pressed'),'true')
  assert.equal(shoot.getAttribute('aria-pressed'),'false')
  assert.equal(by('lockIn').disabled,false)
  const staleLock=by('lockIn')
  for(const id of ['theme','view','help','setup','powers','standings','action','sound','startGame']) by(id).click()
  by('roster').children[1].click()
  dialog.querySelector('.close').click()
  assert.equal(dialog.dispatchEvent(new w.Event('cancel',{cancelable:true})),false)
  for(const key of ['Escape','ArrowUp','q',' ','Enter']) play.key(key)
  for(const key of ['Enter',' ']) {
    assert.equal(staleLock.dispatchEvent(new w.KeyboardEvent('keydown',{key,repeat:true,cancelable:true,bubbles:true})),false)
    assert.equal(staleLock.dispatchEvent(new w.KeyboardEvent('keydown',{key,ctrlKey:true,cancelable:true,bubbles:true})),false)
  }
  assert.ok(by('picker').hidden)
  assert.deepEqual(play.state(),initial)
  privacyStage(play,'pick')
  w.dispatchEvent(new w.Event('blur'))
  privacyStage(play,'handoff')
  assert.equal(staleLock.isConnected,false)
  assert.doesNotMatch(by('dialogBody').textContent,/Shoot/i)
  pressPrivacy(play,'privacyReady')
  privacyStage(play,'handoff')
  w.dispatchEvent(new w.Event('focus'))
  ready(play,'Alex')[1].click()
  Object.defineProperty(doc,'hidden',{value:true,configurable:true})
  doc.dispatchEvent(new w.Event('visibilitychange'))
  privacyStage(play,'handoff')
  Object.defineProperty(doc,'hidden',{value:false})
  doc.dispatchEvent(new w.Event('visibilitychange'))
  ready(play,'Alex')[0].click()
  w.dispatchEvent(new w.Event('pagehide'))
  w.dispatchEvent(new w.Event('pageshow'))
  privacyStage(play,'handoff')
  ready(play,'Alex')[1].click()
  const lock=pressPrivacy(play,'lockIn')
  const locked=play.state()
  assert.notDeepEqual(locked,initial)
  lock.click()
  pass.click()
  staleLock.click()
  by('privacyReady').click()
  privacyStage(play,'handoff')
  assert.deepEqual(play.state(),locked)
  assert.equal(doc.activeElement,by('dialogTitle'))
  assert.doesNotMatch(dialog.textContent,/Shoot|Alex/i)
  ready(play,'Max')[1].click()
  assert.deepEqual(play.state(),locked)

  // Reload with a draft, then with both picks locked, then after settlement.
  play=load(t,play.state())
  ready(play,'Max')[0].click()
  pressPrivacy(play,'lockIn')
  play.by('revealResults').click()
  privacyStage(play,'ready')
  assert.equal(play.by('dialogTitle').textContent,'Ready to Reveal')
  assert.doesNotMatch(play.by('dialogBody').textContent,/Shoot|Pass|Alex|Max/i)
  assert.deepEqual(play.state().game.players.map(p=>p.bonus),[0,0])
  play=load(t,play.state())
  privacyStage(play,'ready')
  const reveal=pressPrivacy(play,'revealResults')
  play.by('privacyContinue').click()
  reveal.click()
  privacyStage(play,'results')
  const rows=play.by('dialogBody').querySelectorAll('.revealRow')
  assert.match(rows[0].textContent,/Alex.*Shoot.*\+5 moves/)
  assert.match(rows[1].textContent,/Max.*Pass.*No change/)
  play=load(t,play.state())
  privacyStage(play,'results')
  const done=pressPrivacy(play,'privacyContinue')
  done.click()
  assert.deepEqual(play.state().game.players.map(p=>p.bonus),[5,0])
  assert.equal(play.state().game.active,1)
  assert.equal(play.by('dialog').dataset.privacy,undefined)
  assert.equal(play.by('privacyArena').hidden,true)
  assert.equal(play.by('dialogBody').children.length,0)
  play.by('standings').click()
  assert.equal(play.by('dialogTitle').textContent,'Standings')
})

test('a final team goal waits for the public reveal and Continue before declaring the win',t=>{
  const play=load(t,{game:twoFinished()})
  play.setRoll(1,1,.5+6*23.5/40)
  play.by('action').click()
  play.tick()
  play.key('ArrowUp')
  play.key('e')
  play.by('dialogBody').querySelector('[data-value="1"]').click()
  for(const name of ['Kai <3','Player 2']) {
    ready(play,name)[0].click()
    pressPrivacy(play,'lockIn')
  }
  privacyStage(play,'ready')
  pressPrivacy(play,'revealResults')
  privacyStage(play,'results')
  const settled=play.state()
  assert.equal(settled.game.phase,'card')
  assert.deepEqual(settled.game.players.map(p=>p.bonus),[0,3,0,0,3])
  const restored=load(t,settled)
  pressPrivacy(restored,'privacyContinue')
  assert.equal(restored.by('dialogTitle').textContent,'Team 1 wins!')
  assert.equal(restored.by('dialog').dataset.privacy,undefined)
  assert.equal(restored.state().game.phase,'won')
  assert.deepEqual(restored.state().game.players,settled.game.players)
})

test('Lockdown Defense and No-Look Pass reveal one round at a time and conceal both fresh picks',t=>{
  for(const id of [21,37]) {
    let play=dealPair(t,id)
    const [a,b]=id===21?['Max','Alex']:['Alex','Max']
    for(const round of [1,2]) {
      const choices=ready(play,a)
      assert.equal(choices.length,id===21?2:3)
      choices[round===1?0:1].click()
      pressPrivacy(play,'lockIn')
      play=load(t,play.state(),768,1024)
      privacyStage(play,'handoff')
      assert.doesNotMatch(play.by('dialogBody').textContent,/Left|Center|Right|Scored|Stopped/i)
      const options=ready(play,b)
      options[id===21?round-1:round===1?2:1].click()
      pressPrivacy(play,'lockIn')
      privacyStage(play,'ready')
      assert.doesNotMatch(play.by('dialogBody').textContent,/Left|Center|Right/i)
      assert.ok(play.state().game.players.every(p=>p.bonus===0 && p.powers.reroll===0))
      pressPrivacy(play,'revealResults')
      privacyStage(play,'results')
      const visible=play.by('dialogBody').textContent
      play=load(t,play.state())
      privacyStage(play,'results')
      assert.equal(play.by('dialogBody').textContent,visible)
      if(round===1) {
        assert.match(visible,id===21?/Drive Left.*Guard Left/:/Left.*Right/)
        assert.equal(play.state().game.challenge.done,false)
      } else {
        assert.match(visible,id===21?/Drive Right.*−2 moves.*Guard Right.*Saved Reroll/:/Center.*\+3 moves.*Center.*\+3 moves/)
        assert.equal(play.state().game.challenge.done,true)
      }
      pressPrivacy(play,'privacyContinue')
      if(round===1) {
        play.by('privacyReady').click()
        privacyStage(play,'handoff')
      }
    }
    assert.equal(play.by('dialog').open,false)
    assert.deepEqual(play.state().game.players.map(p=>p.bonus),id===21?[0,-2]:[3,3])
    assert.equal(play.state().game.players[0].powers.reroll,id===21?1:0)
  }
})

test('Silence the Crowd keeps nine team predictions private through the shot and awards them once on reveal',t=>{
  const game=newGame(10,5)
  const names=['Sky','Ace','Drew','Toni','Kim','Alex','Lee','Pat','Remy','Kit']
  game.players.forEach((p,i)=>p.name=names[i])
  let play=load(t,{game,easy:true},390,844)
  const stage=expected=>privacyStage(play,expected)
  const press=id=>pressPrivacy(play,id)
  const concealed=()=>{
    assert.equal(play.by('dialog').querySelector('.privateChoices,.revealRow,[aria-pressed=true]'),null)
    assert.doesNotMatch(play.by('access').textContent,/\b(Make|Miss|Incorrect|Correct)\b/)
    assert.ok(play.state().game.players.every(p=>p.bonus===0))
    assert.equal(play.state().game.challenge.done,false)
  }
  play.setRoll(1,1,.5+6*12.5/40)
  press('action')
  play.tick()
  play.key('ArrowUp')
  play.key('e')
  assert.equal(play.state().game.challenge.id,13)
  for(let i=1;i<10;i++) {
    if(i===5) play=load(t,play.state(),1024,768)
    stage('handoff')
    concealed()
    assert.ok(play.by('dialogBody').textContent.includes(names[i]))
    assert.equal(play.by('revealResults'),null)
    press('privacyReady')
    stage('pick')
    const choices=play.by('dialogBody').querySelectorAll('.privateChoices button')
    assert.equal(choices.length,2)
    assert.ok(play.by('lockIn').disabled)
    const before=play.state()
    choices[1-i%2].click()
    choices[i%2].click()
    assert.equal(choices[i%2].getAttribute('aria-pressed'),'true')
    assert.equal(choices[1-i%2].getAttribute('aria-pressed'),'false')
    assert.deepEqual(play.state(),before)
    press('lockIn')
    concealed()
  }
  stage('shot')
  play=load(t,play.state())
  stage('shot')
  concealed()
  assert.equal(play.by('revealResults'),null)
  press('takeShot')
  assert.equal(play.by('dialog').open,false)
  assert.match(play.by('shooterName').textContent,/Sky · Silence the Crowd/)
  play.pull(.7)
  assert.match(play.by('aimLabel').textContent,/70%/)
  concealed()
  play=load(t,play.state())
  assert.equal(play.state().game.phase,'shoot')
  assert.equal(play.by('shooter').hidden,false)
  assert.equal(play.by('dialog').open,false)
  assert.equal(play.by('revealResults'),null)
  play.drag(.7)
  const released=play.state()
  assert.equal(play.by('dialog').open,false)
  concealed()
  play.tick(4500)
  stage('ready')
  assert.deepEqual(play.state(),released)
  concealed()
  // A reload during flight must reach the same gate, without a second shot.
  play=load(t,released)
  stage('ready')
  concealed()
  assert.equal(play.by('takeShot'),null)
  const reveal=play.by('revealResults')
  press('revealResults')
  stage('results')
  const awarded=play.state()
  assert.deepEqual(awarded.game.players.map(p=>p.bonus),[4,2,0,2,0,2,0,2,0,2])
  assert.equal(awarded.game.players[0].makes,0)
  reveal.click()
  assert.deepEqual(play.state(),awarded)
  play=load(t,awarded,390,844)
  stage('results')
  assert.deepEqual(play.state(),awarded)
  const rows=Array.from(play.by('dialogBody').querySelectorAll('.revealRow'))
  assert.equal(rows.length,10)
  for(const [i,name] of names.entries()) {
    const row=rows.find(el=>el.textContent.includes(name))
    assert.ok(row?.querySelector('canvas'),name)
    assert.match(row.textContent,i===0?/Made/:i%2?/Make/:/Miss/)
    assert.match(row.textContent,i===0?/\+4 moves/:i%2?/\+2 moves/:/No change/)
  }
  press('privacyContinue')
  assert.equal(play.by('dialog').open,false)
  assert.equal(play.state().game.challenge,null)
  assert.equal(play.state().game.active,1)
  assert.deepEqual(play.state().game.players,awarded.game.players)
  play.setRoll(1,1)
  press('action')
  play.tick()
  assert.equal(play.by('action').textContent,'4 moves left')
  assert.equal(play.state().game.modifier,2)
  assert.equal(play.state().game.players[1].bonus,0)
})
