import { SKINS, COLORS, COLOR_NAMES, HAIR_COLORS, HAIRSTYLES, SHOES, randomLook, teamColor } from './looks.js'
import { MIN_PLAYERS, MAX_PLAYERS, MAX_TEAMS, FINISHERS, defaultTeam, teamLimit, validTeams } from './game.js'
import { drawPlayer, drawSneaker } from './player.js'
import { portrait } from './portraits.js'
import { drawArena } from './arena.js'
import { icon } from './icons.js'

const $ = id => document.getElementById(id)
const picker = $('picker')
const playerName = $('playerName')
const preview = $('preview').getContext('2d')
const shoeNames = ['Court','High-tops','Speed','Retro']
const capitalize = s => s[0].toUpperCase()+s.slice(1)
const pressed = (el, selected) => el.setAttribute('aria-pressed', String(selected))
const fallback = i => 'Player '+(i+1)
let draft, count, selected, teams

// The opening scene shares the crowd and lighting with the selected arena.
export function pickerArena(c, {w,h,cx}, theme) {
  const compact = w < 760 && h > w
  const top = h*(compact ? .33 : .64)
  drawArena(c,{w,h,cx,top,bottom:h,far:w*.93,near:w*1.31},theme)
  c.save()
  const floor=top-w*.018
  const base=c.createLinearGradient(0,floor,0,h)
  base.addColorStop(0,'#6b92c4')
  base.addColorStop(.18,'#244a91')
  base.addColorStop(1,'#080f35')
  c.fillStyle=base
  c.fillRect(0,floor,w,h-floor)
  c.lineWidth=1.25
  c.strokeStyle='#c7deff35'
  for(let k=-14;k<=14;k++) {
    c.beginPath()
    c.moveTo(cx+w*k/26,floor)
    c.lineTo(cx+w*k/8,h)
    c.stroke()
  }
  for(let i=0;i<10;i++) {
    const d=i/10
    const y=floor+(h-floor)*(.2*d+.8*d*d)
    c.fillStyle='#b5d8ff25'
    c.fillRect(0,y,w,1)
  }
  c.strokeStyle='#cdf2ff8c'
  c.lineWidth=Math.max(3,w*.005)
  c.beginPath()
  c.ellipse(cx,floor+h*.2,w*.46,h*.15,0,0,2*Math.PI)
  c.stroke()
  const shade=c.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,'#050d2ebe')
  shade.addColorStop(.34,'#0c194352')
  shade.addColorStop(.7,'#050b2691')
  shade.addColorStop(1,'#030a25ed')
  c.fillStyle=shade
  c.fillRect(0,0,w,h)
  c.restore()
}

function podium(c, color) {
  function ellipse(x,y,w,h,fill,stroke,width) {
    c.beginPath()
    c.ellipse(x,y,w,h,0,0,Math.PI*2)
    c.fillStyle=fill
    c.fill()
    if (stroke) {
      c.strokeStyle=stroke
      c.lineWidth=width
      c.stroke()
    }
  }
  const edge=c.createLinearGradient(80,0,880,0)
  for(const [t,shade] of [[0,'#071438'],[.24,'#234f98'],[.5,'#0d255c'],[.76,'#234f98'],[1,'#071438']]) {
    edge.addColorStop(t,shade)
  }
  ellipse(480,852,457,98,'#02092188')
  ellipse(480,836,436,98,edge,'#020821',10)
  ellipse(480,821,435,98,edge,color,7)
  const top=c.createRadialGradient(480,804,7,480,804,425)
  top.addColorStop(0,'#4d79d6')
  top.addColorStop(.79,'#132864')
  top.addColorStop(1,'#213f81')
  c.save()
  c.shadowColor=color
  c.shadowBlur=23
  ellipse(480,799,432,98,top,'#adf5ff',9)
  c.restore()
  ellipse(480,799,405,85,'#ffffff0a',color,7)
  ellipse(480,799,366,70,color+'50','#ffffff5c',3)
  ellipse(480,794,236,39,'#020b3f55')
  ellipse(480,796,210,25,'#030d35aa')
}

export function drawLineupPlayer(ctx,look,number,color,bounce) {
  ctx.clearRect(0,0,960,960)
  podium(ctx,color)
  drawPlayer(ctx,465,800,748,{look,number,bounce})
}

export function paintPreview(time) {
  const {look}=draft[selected]
  const bounce=1-Math.abs(Math.cos(time*3.5))
  drawLineupPlayer(preview,look,selected+1,COLORS[look.uniform],bounce)
}

function option(key, value, title) {
  const b=document.createElement('button')
  b.type='button'
  b.dataset.key=key
  b.dataset.value=value
  b.setAttribute('aria-label', title)
  b.title=title
  b.onclick=()=>{
    draft[selected].look[key]=value
    updateLook()
  }
  $(key).append(b)
  return b
}

function swatches(key,palette) {
  palette.forEach(({name,base},i)=>{
    const b=option(key,i,name)
    b.style.setProperty('--swatch',base)
    b.innerHTML=icon('check')
  })
}

function labelPlayer(i) {
  const name=draft[i].name.trim()||fallback(i)
  const slot=$('slots').children[i]
  const team=draft[i].team
  const suffix=team?', Team '+team:''
  slot.querySelector('span').textContent=name
  const badge=slot.querySelector('b')
  badge.textContent=team?'T'+team:String(i+1)
  badge.hidden=!team && count<=4
  badge.style.setProperty('--badge',team?teamColor(team):'#53699b')
  slot.setAttribute('aria-label','Customize '+name+', player '+(i+1)+suffix)
  slot.title='Customize '+name+suffix
}

function updateSlot(i) {
  const slot=$('slots').children[i]
  const look=draft[i].look
  pressed(slot,i===selected)
  slot.style.setProperty('--team',COLORS[look.uniform])
  portrait(slot.querySelector('canvas'),look,i)
  labelPlayer(i)
}

function updateLook() {
  const {look}=draft[selected]
  for(const b of picker.querySelectorAll('[data-key]')) {
    pressed(b,b.dataset.value===String(look[b.dataset.key]))
  }
  for(const b of $('hair').children) {
    portrait(b.firstChild,{...look,hair:b.dataset.value},selected)
  }
  for(const b of $('shoes').children) {
    const c=b.firstChild.getContext('2d')
    c.clearRect(0,0,184,110)
    drawSneaker(c,92,54,170,{...look,shoes:b.dataset.value})
  }
  updateSlot(selected)
  picker.style.setProperty('--team',COLORS[look.uniform])
  $('preview').setAttribute('aria-label',[
    fallback(selected),look.gender,SKINS[look.skin].name+' skin',
    HAIR_COLORS[look.hairColor].name+' '+look.hair,
    COLOR_NAMES[look.uniform]+' uniform',COLOR_NAMES[look.shoeColor]+' '+look.shoes+' shoes',
  ].join(', '))
  paintPreview(0)
}

function select(i) {
  selected=i
  if (teams) picker.querySelector('.kitOptions').scrollTop=0
  playerName.value=draft[i].name
  playerName.placeholder=fallback(i)
  playerName.setAttribute('aria-label',fallback(i)+' name')
  for(const slot of $('slots').children) pressed(slot,Number(slot.dataset.player)===i)
  refreshTeams()
  updateLook()
}

function refreshTeams() {
  $('teamRow').hidden=!teams
  const lineup=draft.slice(0,count)
  let missing
  for(const button of $('teamOptions').children) {
    const id=Number(button.dataset.team)
    button.hidden=id>teams
    if (button.hidden) continue
    const size=lineup.filter(p=>p.team===id).length
    const rosterSize=size+(size===1?' player':' players')
    button.setAttribute('aria-label','Team '+id+', '+rosterSize)
    button.title='Team '+id+' · '+rosterSize
    pressed(button,draft[selected].team===id)
    button.classList.toggle('underfilled',size<FINISHERS)
    if (size<FINISHERS && !missing) missing=id
  }
  $('startGame').disabled=!validTeams(lineup,teams)
  $('teamMessage').hidden=!teams
  $('teamMessage').classList.toggle('warning',!!missing)
  $('teamMessage').textContent=missing?'Team '+missing+' needs at least two players.':
    'Both colors and four threes each. Two teammates must finish.'
}

function setTeams(n) {
  if (n!==teams) {
    teams=n
    draft.forEach((p,i)=>{p.team=defaultTeam(i,teams)})
  }
  $('teamCount').value=String(teams)
  for(let i=0;i<count;i++) labelPlayer(i)
  refreshTeams()
}

function setCount(n) {
  count=n
  $('playerCount').value=String(count)
  const limit=teamLimit(n)
  for (const option of $('teamCount').options) {
    const nTeams=Number(option.value)
    option.disabled=nTeams>limit
    if (nTeams) option.textContent=option.value+(option.disabled?' · '+(nTeams*FINISHERS)+'+ players':'')
  }
  selected=Math.min(selected,count-1)
  setTeams(Math.min(teams,limit))
  $('slots').style.setProperty('--count',n<=5?n:Math.ceil(n/2))
  $('slots').classList.toggle('many',n>2)
  $('slots').classList.toggle('large',n>4)
  for(let i=0;i<MAX_PLAYERS;i++) {
    $('slots').children[i].hidden=i>=count
    if(i<count) updateSlot(i)
  }
  select(selected)
}

// Edits are isolated from the current game until Start. Temporarily reducing
// the player count never discards a customized slot in this draft.
export function openPicker(g,editingMatch,playerIndex=0,easy=false) {
  teams=g.teamCount
  draft=[]
  for(let i=0;i<MAX_PLAYERS;i++) {
    const p=g.players[i]
    const look=editingMatch && p ? {...p.look} : randomLook(draft.map(slot=>slot.look))
    draft.push({name:p?.name||fallback(i),look,team:p?.team ?? defaultTeam(i,teams)})
  }
  selected=playerIndex
  $('game').classList.add('picking')
  $('cancelSetup').hidden=!editingMatch
  $('easyMode').checked=easy
  $('startGame').textContent=editingMatch?'Start new game':'Start game'
  picker.hidden=false
  picker.querySelector('.kitOptions').scrollTop=0
  $('slots').scrollTop=0
  setCount(g.players.length)
  if (editingMatch) {
    const slot=$('slots').children[selected]
    slot.focus({preventScroll:true})
    slot.scrollIntoView?.({block:'nearest',inline:'nearest'})
  }
}

export function initPicker(start,cancel) {
  for(let n=MIN_PLAYERS;n<=MAX_PLAYERS;n++) $('playerCount').add(new Option(String(n),String(n)))
  $('playerCount').onchange=e=>setCount(Number(e.target.value))
  $('teamCount').add(new Option('Off','0'))
  for(let id=1;id<=MAX_TEAMS;id++) {
    $('teamCount').add(new Option(String(id),String(id)))
    const button=document.createElement('button')
    button.dataset.team=id
    button.style.setProperty('--badge',teamColor(id))
    button.textContent=id
    button.onclick=()=>{
      draft[selected].team=id
      labelPlayer(selected)
      refreshTeams()
    }
    $('teamOptions').append(button)
  }
  $('teamCount').onchange=e=>{
    setTeams(Number(e.target.value))
    picker.querySelector('.kitOptions').scrollTop=0
  }
  for(let i=0;i<MAX_PLAYERS;i++) {
    const slot=document.createElement('button')
    slot.dataset.player=i
    slot.innerHTML='<canvas width="150" height="124" aria-hidden="true"></canvas><span></span><b aria-hidden="true"></b>'
    slot.onclick=()=>select(i)
    $('slots').append(slot)
  }
  playerName.oninput=()=>{
    draft[selected].name=playerName.value
    labelPlayer(selected)
  }
  playerName.onfocus=()=>playerName.select()
  playerName.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing) {
      e.preventDefault()
      playerName.blur()
    }
  }
  for(const button of picker.querySelectorAll('[data-key="gender"]')) {
    button.onclick=()=>{
      draft[selected].look.gender=button.dataset.value
      updateLook()
    }
  }
  swatches('skin',SKINS)
  swatches('hairColor',HAIR_COLORS)
  const colors=COLORS.map((base,i)=>({base,name:COLOR_NAMES[i]}))
  swatches('uniform',colors)
  swatches('shoeColor',colors)
  for(const hair of HAIRSTYLES) {
    option('hair',hair,capitalize(hair)).innerHTML='<canvas width="160" height="132" aria-hidden="true"></canvas>'
  }
  SHOES.forEach((style,i)=>{
    option('shoes',style,shoeNames[i]).innerHTML=
      '<canvas width="184" height="110" aria-hidden="true"></canvas><span>'+shoeNames[i]+'</span>'
  })
  function closePicker() {
    picker.hidden=true
    $('game').classList.remove('picking')
  }
  $('startGame').onclick=()=>{
    const lineup=draft.slice(0,count).map(({name,look,team},i)=>({name:name.trim()||fallback(i),look,team}))
    closePicker()
    start(lineup,teams,$('easyMode').checked)
  }
  $('cancelSetup').onclick=()=>{
    if ($('cancelSetup').hidden) return
    closePicker()
    cancel()
  }
}
