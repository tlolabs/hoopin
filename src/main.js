import { START, neighbor, row } from './board.js'
import { newGame, current, roll, canShoot, stopToShoot, step, shoot, nextTurn, isMatch,
  legalMoves, movePicker, migrate, shooter, shootingSpot, beginChallengeShot, activate, spendHeat, moveInstead } from './game.js'
import { choose } from './orange.js'
import { occupied } from './occupancy.js'
import { goals, colorCount } from './effects.js'
import { restoreLook } from './looks.js'
import { initPicker, openPicker, paintPreview, pickerArena } from './picker.js'
import { drawArena } from './arena.js'
import { projection } from './projection.js'
import { drawCourt, drawPieces } from './court.js'
import { shotLayout, shotResult, aimFromDrag, drawShot } from './shot.js'
import { cheer, hit, unlockSound, setSound } from './sound.js'
import { $, refresh, aimStatus, dismiss, showCard, inventory, heatShop, handoff, rules, styles, victory, standings, showDice, soundButton, showSaveConflict } from './ui.js'

const saveKey='hoopin-match-v1'
let lastSave, stale=false
let g=newGame()
let resume=false
let settings={sound:true,theme:'classic',overhead:false,easy:false}
try {
  lastSave=localStorage.getItem(saveKey)
  const save=JSON.parse(lastSave)
  const restored=migrate(save?.game)
  if (isMatch(restored)) {
    g=restored
    // The original game wrote a blank match even if nobody had rolled.
    const blank=g.phase==='roll' && g.round===1 && g.active===0 &&
      g.players.every(p=>!p.look && p.cell===START && !p.orange && !p.red && !p.makes)
    resume=!blank
    g.teamCount ??= 0
    g.players.forEach((p,i)=>{
      p.look=restoreLook(p.look,i)
      p.team ??= 0
      p.finished ??= g.phase==='won' && g.active===i
    })
  }
  if (['classic','neon','sunset'].includes(save?.theme)) settings.theme=save.theme
  settings.sound=save?.sound!==false
  settings.overhead=save?.overhead===true
  settings.easy=save?.easy===true
} catch { /* The standalone file can run without local storage. */ }

// Compare against exactly what this tab read or wrote. A suspended tab may
// receive its storage event after the next click, so check on every write too.
function syncStorage(next) {
  if (stale) return false
  if (lastSave===undefined) return true
  try {
    if (localStorage.getItem(saveKey)===lastSave) {
      if (next!==undefined && next!==lastSave) {
        localStorage.setItem(saveKey,next)
        lastSave=next
      }
      return true
    }
  } catch { return true } // Storage disabled or full. Keep playing in memory.
  stale=locked=true
  setSound(false)
  showSaveConflict()
  return false
}
window.addEventListener('storage',e=>{
  if (e.key===saveKey || e.key===null) syncStorage()
})
window.addEventListener('pageshow',()=>syncStorage())

function save() {
  // Commit a release immediately, even if sound settings change or
  // the window closes before the flight animation has finished.
  const game=released??g
  return syncStorage(JSON.stringify({game,...settings}))
}

setSound(settings.sound)
const scene=$('scene')
const root=$('game')
const dialog=$('dialog')
const picker=$('picker')
const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const ctx=scene.getContext('2d')
const arena=$('arena')
const back=arena.getContext('2d')
const floor=document.createElement('canvas')
const floorCtx=floor.getContext('2d')
let l, shot, ratio, hover, move, drag, aim, flight, released
let swipeStart, suppressClick=false
let startTime=0, rolling=0, lastFrame=-100, lastDice=0, cheerUntil=0
let backgroundKey='', toastTimer, celebration=0
let celebratedWin=g.phase==='won'
let locked=false, handedOff=false
let setupPlayer
const seconds=()=>performance.now()/1000
const blind=()=>!!g.challenge?.shot?.blind
const easyShot=()=>settings.easy && !blind()
const arc=$('shotArc')
function setArc(value) {
  arc.value=value
  $('arcValue').textContent=value+'°'
}
arc.oninput=()=>{
  setArc(arc.value)
  if (aim) {
    aim.angle=Number(arc.value)
    updateAim(true)
  }
}

function drawFloor() {
  floorCtx.clearRect(0,0,l.w,l.h)
  drawCourt(floorCtx,l,settings.theme,g.players.length)
}
function resize() {
  cancelSwipe()
  const w=root.clientWidth||window.innerWidth, h=root.clientHeight||window.innerHeight
  ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(4400000/(w*h)))
  for (const c of [scene,arena,floor]) {
    c.width=Math.round(w*ratio)
    c.height=Math.round(h*ratio)
    c.getContext('2d').setTransform(ratio,0,0,ratio,0,0)
  }
  l=projection(w,h,settings.overhead)
  shot=shotLayout(w,h,g.phase==='shoot'?shootingSpot(g):2)
  root.classList.toggle('compact',l.compact)
  root.classList.toggle('short',h<545)
  backgroundKey=''
  drawFloor()
  paint(seconds())
}
function celebrate(amount) {
  cheerUntil=seconds()+1.85
  cheer(amount)
}
function toast(message,duration=1200) {
  const el=$('toast')
  clearTimeout(toastTimer)
  el.hidden=!message
  el.textContent=message
  if(message) toastTimer=setTimeout(()=>el.hidden=true,duration)
}

function paint(time) {
  if (dialog.dataset.privacy) {
    if (backgroundKey!=='privacy') {
      const canvas=$('privacyArena')
      canvas.width=arena.width
      canvas.height=arena.height
      const context=canvas.getContext('2d')
      context.setTransform(ratio,0,0,ratio,0,0)
      pickerArena(context,l,settings.theme)
      backgroundKey='privacy'
    }
    return
  }
  if (!picker.hidden) {
    if (backgroundKey!=='picker') {
      pickerArena(back,l,settings.theme)
      backgroundKey='picker'
    }
    paintPreview(reduced ? 0 : time)
    return
  }
  const shooting=g.phase==='shoot'
  const cheering=cheerUntil>time && (reduced || (Math.floor((cheerUntil-time)*4)%2===0))
  const key=settings.theme+shooting+':'+cheering
  if (key!==backgroundKey) {
    const {w,h,cx}=l
    drawArena(back,shooting?{w,h,cx,top:h*.68,bottom:h*.9,far:w*.94,near:w*1.08}:l,settings.theme,cheering?1:0)
    backgroundKey=key
  }
  ctx.clearRect(0,0,l.w,l.h)
  if (shooting) {
    const who=shooter(g)
    drawShot(ctx,shot,{aim,flight,blind:blind(),easy:easyShot(),elapsed:time-startTime,look:g.players[who].look,
      number:who+1,theme:settings.theme,time:reduced?0:time})
  } else {
    ctx.drawImage(floor,0,0,l.w,l.h)
    drawPieces(ctx,l,g,{time,hover,move,reduced})
  }
  if (celebration>time&&!reduced) {
    ctx.save()
    const elapsed=3-(celebration-time)
    for(let i=0;i<120;i++) {
      const x=(i*.618%1)*l.w+Math.sin(time*2+i)*26
      const y=(elapsed*(.43+i%19/30)-(i*.153%1)) * l.h
      ctx.setTransform(ratio,0,0,ratio,x*ratio,y*ratio)
      ctx.rotate(i+time*4)
      ctx.fillStyle=['#ffda26','#fa5c3c','#4bd2ff','#fff','#21f7b1'][i%5]
      ctx.fillRect(0,0,10*Math.cos(i+time*5),6)
    }
    ctx.restore()
  }
}

function finishRollAnimation() {
  rolling=0
  locked=false
  $('dice').classList.remove('rolling')
}
function frame(ms) {
  if (stale) return
  requestAnimationFrame(frame)
  const time=ms/1000
  const busy=rolling||flight||move||celebration>time
  if (time-lastFrame < (busy ? .012 : reduced ? .12 : .031)) return
  lastFrame=time
  if (rolling) {
    if (time>=rolling) {
      finishRollAnimation()
      sync()
    } else if (time>lastDice+.07) {
      lastDice=time
      showDice(g.dice.map((_,i)=>1+Math.floor(time*(71+i*32))%6))
    }
  }
  if (move) {
    move.progress=Math.min(1,Math.max(0,(time-move.start)/.135))
    if (move.progress>=1) move=null
  }
  if (flight) animateShot(time)
  paint(time)
}

function start(lineup,teamCount,easy) {
  const countChanged=lineup.length!==g.players.length
  g=newGame(lineup.length,teamCount,lineup)
  if (countChanged) drawFloor()
  settings.easy=easy
  celebratedWin=false
  move=hover=aim=drag=null
  celebration=cheerUntil=0
  toast('')
  sync()
  scene.focus({preventScroll:true})
}
function setup(playerIndex) {
  if (stale) return
  // The roll is already saved. Let Players interrupt the animation without
  // rerolling or leaving a delayed screen update behind the picker.
  if (rolling) finishRollAnimation()
  if (locked || !picker.hidden) return
  cancelSwipe()
  if(dialog.open) dismiss()
  toast('')
  setupPlayer=playerIndex
  openPicker(g,true,playerIndex,settings.easy)
  paint(seconds())
}
function completeTurn(block=false) {
  const skipped=[]
  const red=!!g.penalty
  if (!nextTurn(g,skipped,block)) return
  if (dialog.open) dismiss()
  const result=red && !g.penalty && g.phase!=='won' ? g.lastRed : ''
  toast(skipped.length===1 ? skipped[0]+' skips a turn' :
    skipped.length ? skipped.length+' players skipped a turn' : result,2400)
  move=hover=aim=drag=null
  sync()
  if (!dialog.open) scene.focus({preventScroll:true})
}
function resumeBoard() {
  if (dialog.open) dismiss()
  move=hover=drag=aim=null
  toast('')
  sync()
  if (!dialog.open) scene.focus({preventScroll:true})
}
function use(id,value) {
  if (!activate(g,id,value)) return
  if (id==='perfect') handedOff=false
  resumeBoard()
}
function redeem(id) {
  if (!spendHeat(g,id)) return
  if (g.penalty) return completeTurn(true)
  resumeBoard()
  if (id!=='moves' && !dialog.open) inventory(g,use)
}
function sync() {
  cancelSwipe()
  if (!save()) return
  if (g.phase==='shoot') {
    shot=shotLayout(l.w,l.h,shootingSpot(g))
    arc.disabled=false
    setArc(52)
  }
  refresh(g,settings)
  scene.style.cursor=''
  if(g.phase==='card') showCard(g,{
    done:()=>completeTurn(),
    shield:()=>completeTurn(true),
    heatShield:()=>redeem('shield'),
    wild:()=>use('mvp','shield'),
    choose:value=>{if(choose(g,value)) sync()},
    shoot:()=>{if(beginChallengeShot(g)) resumeBoard()},
  })
  if(g.phase==='move' && !handedOff && (g.loanFrom!=null || movePicker(g)!==current(g))) {
    handoff(g,()=>{
      handedOff=true
      dismiss()
      scene.focus({preventScroll:true})
    })
  }
  if(g.phase==='won') {
    if (!celebratedWin) {
      celebratedWin=true
      celebrate(.9)
      celebration=seconds()+3
    }
    victory(g,()=>setup())
  }
  paint(seconds())
}

function action() {
  if (locked || dialog.open || !picker.hidden) return
  unlockSound()
  if(g.phase==='roll') {
    locked=true
    handedOff=false
    roll(g)
    if (!save()) return
    rolling=seconds()+(reduced ? .04 : .55)
    $('action').textContent='Rolling…'
    $('action').disabled=true
    $('dice').classList.add('rolling')
    for(let i=0;i<5;i++) hit(500+i*71,.063,i*.081)
    scene.focus({preventScroll:true})
  } else if (g.phase==='end') completeTurn()
  else if (stopToShoot(g)) {
    move=hover=null
    celebrate(.24)
    sync()
    scene.focus({preventScroll:true})
  } else if (g.phase==='won'||g.phase==='card') sync()
}

function walk(to) {
  if (locked||dialog.open||!picker.hidden||g.phase!=='move') return
  const p=current(g), from=p.cell
  const before=colorCount(p,'orange')+colorCount(p,'red')
  if (!step(g,to)) {
    if (to!==null) toast(occupied(g,to,p) ? 'Space occupied' :
      p.horizontal && row(to)!==row(from) ? 'Left or right only' :
      p.press && row(to)<=row(from) ? 'Move toward Start' : 'One space at a time',950)
    return
  }
  toast('')
  if (!reduced) move={from,progress:0,start:seconds()}
  hover=null
  hit()
  if (g.goldenCard || (g.phase==='card' && colorCount(p,'orange')+colorCount(p,'red')>before)) celebrate(.36)
  if (p.finished && g.phase==='end') celebrate(.65)
  if (g.phase==='shoot') celebrate(.24)
  sync()
}

function updateAim(keyboard=false) {
  const preview=easyShot() && aim?.power>0 ? shotResult(shot,aim) : null
  const kind=preview?.banked?'Bank shot':preview?.swish?'Swish':'Rim contact'
  aimStatus(aim,{easy:easyShot(),blind:blind(),ready:preview?.made,kind,keyboard})
  paint(seconds())
}
function cancelDrag() {
  drag=aim=null
  if (g.phase==='shoot'&&!flight) updateAim()
}

function release() {
  if (!aim?.power||g.phase!=='shoot'||locked) return cancelDrag()
  locked=true
  flight=shotResult(shot,aim)
  // Resolve once, including any random challenge follow-up. Sound changes
  // and mid-flight reloads must commit exactly the same outcome.
  released=structuredClone(g)
  shoot(released,flight)
  $('shotTools').hidden=true
  arc.disabled=true
  if (!save()) return
  startTime=seconds()
  drag=aim=null
  $('aimLabel').parentElement.classList.remove('ready')
  $('aimLabel').textContent='Shot away!'
  $('shotTip').textContent=''
  hit(240,.125)
}
function animateShot(time) {
  const elapsed=time-startTime
  if (flight.bankTime!==null&&elapsed>=flight.bankTime&&!flight.bankSoundPlayed) {
    flight.bankSoundPlayed=true
    hit(185)
  }
  if (elapsed>=flight.eventTime&&!flight.scored) {
    flight.scored=true
    const message=flight.made?(flight.banked?'Banked it!':flight.swish?'Swish!':'In off the rim!'):flight.contact==='rim'?'Off the rim!':Math.abs(flight.side)>.4?(flight.side<0?'Wide left!':'Wide right!'):flight.x<1?'Too short!':'Too far!'
    $('aimLabel').textContent=message
    $('aimLabel').parentElement.classList.toggle('ready',easyShot() && flight.made)
    $('shotTip').textContent=g.challenge?g.players[shooter(g)].name:
      current(g).waved && flight.made?'Basket waved off':current(released).makes+'/'+goals(current(released)).makes+' made'
    if(flight.made) celebrate(.76)
    else hit(flight.contact==='rim'?610:145,.155)
  }
  if (elapsed>=Math.max(flight.duration,flight.eventTime+.82)) {
    g=released
    released=flight=null
    locked=false
    sync()
  }
}

function position(e) {
  const r=scene.getBoundingClientRect()
  return [(e.clientX-r.left)*l.w/r.width,(e.clientY-r.top)*l.h/r.height]
}

// A swipe anywhere on the court moves one square, even when a projected
// tile is smaller than a fingertip. Short motions keep normal tap behavior.
function swipeTarget(e) {
  const dx=e.clientX-swipeStart.x, dy=e.clientY-swipeStart.y
  if (Math.hypot(dx,dy)<24) return undefined
  const sector=Math.PI/4
  const angle=Math.round(Math.atan2(dy,dx)/sector)*sector
  return neighbor(current(g).cell,Math.round(Math.cos(angle)),Math.round(Math.sin(angle)))
}
function cancelSwipe() {
  if (swipeStart) suppressClick=true
  swipeStart=hover=null
}
scene.addEventListener('click',e=>{
  // Some touch devices send a click after the pointer has been released.
  if (suppressClick) { suppressClick=false; return }
  if (locked||dialog.open||g.phase!=='move') return
  const tile=l.pick(...position(e))
  if (tile===current(g).cell && canShoot(g)) action()
  else walk(tile)
})
scene.addEventListener('pointerdown',e=>{
  suppressClick=false
  if (locked||dialog.open||!picker.hidden||e.button!==0||drag) return
  if (g.phase==='move' && e.pointerType==='touch' && e.isPrimary) {
    swipeStart={x:e.clientX,y:e.clientY,id:e.pointerId}
    scene.setPointerCapture(e.pointerId)
    return
  }
  if (g.phase!=='shoot') return
  const [x,y]=position(e)
  if(Math.hypot(x-shot.x,y-shot.y)>Math.max(42,shot.r*2.6)) {
    toast('Start on the ball',800)
    return
  }
  e.preventDefault()
  unlockSound()
  toast('')
  drag={x,y,id:e.pointerId}
  scene.setPointerCapture(e.pointerId)
})
scene.addEventListener('pointermove',e=>{
  if (locked||dialog.open) return
  const [x,y]=position(e)
  if (drag&&drag.id===e.pointerId) {
    aim=aimFromDrag(shot,x-drag.x,y-drag.y,Number(arc.value))
    updateAim()
  } else if (swipeStart && swipeStart.id===e.pointerId) {
    hover=swipeTarget(e)
  } else if (g.phase==='move') {
    hover=l.pick(x,y)
    scene.style.cursor=legalMoves(g).includes(hover)||(canShoot(g)&&hover===current(g).cell)?'pointer':''
  }
})
scene.addEventListener('pointerleave',()=>{ hover=null })
scene.addEventListener('pointerup',e=>{
  if (swipeStart && swipeStart.id===e.pointerId) {
    const to=swipeTarget(e)
    swipeStart=hover=null
    suppressClick=to!==undefined
    if (suppressClick) walk(to)
    return
  }
  if (!drag||drag.id!==e.pointerId) return
  const [x,y]=position(e)
  aim=aimFromDrag(shot,x-drag.x,y-drag.y,Number(arc.value))
  release()
})
for (const name of ['lostpointercapture','pointercancel']) scene.addEventListener(name,e=>{
  if (swipeStart && swipeStart.id===e.pointerId) cancelSwipe()
  if(drag&&drag.id===e.pointerId) cancelDrag()
})
window.addEventListener('blur',cancelSwipe)
const directions={
  ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],
  q:[-1,-1],e:[1,-1],z:[-1,1],c:[1,1],
}
window.addEventListener('keydown',e=>{
  if (stale) return
  if (!picker.hidden) {
    if (e.key==='Escape'&&!e.isComposing) $('cancelSetup').click()
    return
  }
  if (dialog.open||locked||e.metaKey||e.altKey||e.ctrlKey) return
  if(e.key==='Escape') return cancelDrag()
  if(drag) return
  if (g.phase==='shoot' && e.target===arc && e.key.startsWith('Arrow')) return
  if (g.phase==='shoot' && ['a','d'].includes(e.key.toLowerCase())) {
    e.preventDefault()
    aim??={angle:Number(arc.value),power:.55,dir:0}
    aim.dir=Math.min(15,Math.max(-15,aim.dir+(e.key.toLowerCase()==='a'?-1:1)))
    updateAim(true)
    return
  }
  const direction=directions[e.key]
  if (direction) {
    e.preventDefault()
    if(g.phase==='shoot') {
      if (!e.key.startsWith('Arrow')) return
      if(!aim) aim={angle:Number(arc.value),power:.55,dir:0}
      aim.angle=Math.min(75,Math.max(25,aim.angle-direction[1]))
      setArc(aim.angle)
      aim.power=Math.min(1,Math.max(.01,aim.power+direction[0]*.01))
      updateAim(true)
    } else if(!e.repeat) walk(neighbor(current(g).cell,...direction))
  } else if (e.code==='Space'||e.key==='Enter') {
    if (e.target.closest?.('button')) return
    e.preventDefault()
    if (e.repeat) return
    unlockSound()
    if(g.phase==='shoot') {
      if (aim?.power) release()
      else {
        aim={angle:Number(arc.value),power:.55,dir:0}
        updateAim(true)
      }
    } else action()
  }
})

$('action').onclick=action
$('heat').onclick=()=>{if(!locked && !dialog.open) heatShop(g,redeem)}
$('powers').onclick=$('shotPowers').onclick=()=>{
  if (locked || dialog.open || g.challenge) return
  cancelDrag()
  inventory(g,use)
}
$('moveInstead').onclick=()=>{
  if (!locked && !dialog.open && moveInstead(g)) resumeBoard()
}
$('standings').onclick=()=>{if(!locked) standings(g)}
$('setup').onclick=()=>setup()
$('roster').onclick=e=>{
  const row=e.target.closest('button[data-index]')
  if (row) setup(Number(row.dataset.index))
}
$('theme').onclick=()=>{if(!locked) styles(settings.theme,theme=>{settings.theme=theme;resize();sync()})}
$('view').onclick=()=>{
  if (locked) return
  settings.overhead=!settings.overhead
  resize()
  sync()
}
$('help').onclick=()=>{
  if (locked) return
  cancelDrag()
  if (g.phase==='shoot') scene.focus({preventScroll:true})
  rules(settings.easy,easy=>{
    settings.easy=easy
    if (!save()) return
    if (g.phase==='shoot') refresh(g,settings)
  })
}
$('sound').onclick=()=>{
  if (stale) return
  settings.sound=!settings.sound
  if (!save()) return
  setSound(settings.sound)
  if (settings.sound) {unlockSound();hit(440)}
  $('sound').blur()
  soundButton(settings.sound)
}
window.addEventListener('resize',()=>{ if(drag) cancelDrag();resize() })
document.addEventListener('pointerdown',unlockSound,{once:true})
document.addEventListener('keydown',unlockSound,{once:true})
initPicker(start,()=>{
  sync()
  const trigger=$('roster').children[setupPlayer] ?? $('setup')
  if (!dialog.open) trigger.focus({preventScroll:true})
})
if (!resume) openPicker(g,false,0,settings.easy)
resize()
if (resume) sync()
document.fonts?.ready.then(resize)
requestAnimationFrame(frame)
