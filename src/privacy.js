import { orangeCards } from './orange.js'
import { COLORS, teamColor } from './looks.js'
import { drawLineupPlayer } from './picker.js'
import { portrait } from './portraits.js'
import { drawBall } from './player.js'
import { icon } from './icons.js'
import { hit, cheer, unlockSound } from './sound.js'

const dialog=document.getElementById('dialog')
const body=document.getElementById('dialogBody')
const arena=document.getElementById('privacyArena')
const color=p=>teamColor(p.team) ?? COLORS[p.look.uniform]
const jersey=(p,i)=>'#'+(i+1)+(p.team?' · Team '+p.team:'')
let conceal, unfocused=false

// Replace the private DOM synchronously, even when the browser is about to
// freeze the page. Returning to it always requires another deliberate Ready.
function cover() { conceal?.() }
window.addEventListener('blur',()=>{ unfocused=true; cover() })
window.addEventListener('focus',()=>{ unfocused=false })
window.addEventListener('pagehide',cover)
window.addEventListener('pageshow',e=>{ if(e.persisted) cover() })
document.addEventListener('visibilitychange',cover)
document.addEventListener('freeze',cover)

// showModal makes the rest of the page inert. Also intercept game shortcuts,
// held activation keys and clicks already queued for controls behind it.
window.addEventListener('keydown',e=>{
  if(!dialog.dataset.privacy) return
  e.stopImmediatePropagation()
  if(e.key==='Escape' || ((e.code==='Space' || e.key===' ' || e.key==='Enter') &&
    (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.target.tagName!=='BUTTON' || !body.contains(e.target)))) e.preventDefault()
},true)
window.addEventListener('click',e=>{
  if(dialog.dataset.privacy && !e.composedPath().includes(body)) {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
},true)

export function clearPrivacy() {
  if(!dialog.dataset.privacy) return
  conceal=null
  body.replaceChildren()
  arena.hidden=true
  delete dialog.dataset.privacy
}

function add(parent,tag,style,text='') {
  const el=document.createElement(tag)
  el.className=style
  el.textContent=text
  parent.append(el)
  return el
}

function canvas(parent,style,width,height=width) {
  const el=add(parent,'canvas',style)
  el.width=width
  el.height=height
  el.setAttribute('aria-hidden','true')
  return el
}

function results(parent,players,rows) {
  const list=add(parent,'ul','revealList')
  for(const row of rows) {
    const {player,choice,outcome,win,reward}=row
    const p=players[player]
    const item=add(list,'li','revealRow '+(win?'won':'lost'))
    item.style.setProperty('--team',color(p))
    portrait(canvas(item,'resultAvatar',160,138),p.look,player)
    const who=add(item,'div','resultPlayer')
    add(who,'b','',p.name)
    add(who,'small','',jersey(p,player))
    const play=add(item,'div','resultPlay')
    add(play,'b','',choice)
    add(play,'small','',outcome)
    if(reward) add(item,'strong','resultReward',reward)
  }
}

export function showPrivacy(g,view,actions) {
  const c=g.challenge, card=orangeCards[c.id-1]
  const {stage,round,player,rows}=view.privacy
  const p=g.players[player]
  dialog.querySelector('.close').hidden=true
  arena.hidden=false

  function render(screen) {
    conceal=null
    body.replaceChildren()
    dialog.dataset.privacy=screen
    const panel=add(body,'section','privacyPanel')
    const stripe=add(panel,'div','privacyStripe')
    add(stripe,'i','').innerHTML=icon('bolt')
    add(stripe,'span','',card.name)
    add(stripe,'b','',c.id===21?'Round '+round:c.id===37?'Try '+round+' of 2':'#'+c.id)
    const layout=add(panel,'div','privacyLayout')
    if(p) {
      layout.style.setProperty('--team',color(p))
      const art=add(layout,'div','privacyPlayer')
      const figure=canvas(art,'',960)
      drawLineupPlayer(figure.getContext('2d'),p.look,player+1,color(p),.75)
      add(art,'b','',jersey(p,player))
    }
    const play=add(layout,'div','privacyPlay')
    if(!p) {
      const ball=canvas(play,'revealBall',240)
      drawBall(ball.getContext('2d'),120,120,113)
    }
    const label=add(play,'div','privacyLabel')
    const title=add(play,'h2','')
    title.id='dialogTitle'
    title.tabIndex=-1
    title.autofocus=true
    // Fresh buttons cannot consume the second tap of the last action,
    // even on touchscreens that report both taps with click.detail === 1.
    const acceptAfter=performance.now()+400
    function primary(id,text,action) {
      const button=add(play,'button','primary',text)
      button.type='button'
      button.id=id
      button.onclick=()=>{
        if(!dialog.open || !panel.isConnected || g.challenge!==c || document.hidden || unfocused ||
          button.disabled || (screen!=='pick' && performance.now()<acceptAfter)) return
        unlockSound()
        action()
      }
      return button
    }
    if(screen==='handoff' || screen==='shot') {
      const shooting=screen==='shot'
      label.textContent=shooting?'Predictions locked':'Privacy Mode'
      title.textContent='Pass the device to '
      add(title,'span','',p.name)
      if(shooting) {
        add(play,'p','','Everyone can watch this three. Make it for 4 extra moves or lose 2 on a miss. Predictions stay hidden until the reveal.')
        primary('takeShot','Take shot',actions.shoot)
      } else {
        add(play,'p','','Keep your choice private. Make sure only you can see the screen.')
        primary('privacyReady','I’m Ready',()=>{
          hit(275,.075)
          render('pick')
        })
      }
    } else if(screen==='pick') {
      conceal=()=>render('handoff')
      label.textContent='Private pick · '+p.name
      title.textContent=view.text
      add(play,'p','',card.description)
      const choices=add(play,'div','privateChoices')
      choices.setAttribute('role','group')
      choices.setAttribute('aria-labelledby','dialogTitle')
      let draft
      for(const {value,label} of view.choices) {
        const option=add(choices,'button','',label)
        option.type='button'
        option.setAttribute('aria-pressed','false')
        add(option,'i','').innerHTML=icon('check')
        option.onclick=()=>{
          if(!panel.isConnected || !dialog.open || document.hidden) return
          draft=value
          for(const b of choices.children) b.setAttribute('aria-pressed',String(b===option))
          lock.disabled=false
        }
      }
      const lock=primary('lockIn','Lock In',()=>{
        // Remove all feedback before saving or refreshing any public UI.
        conceal=null
        body.replaceChildren()
        actions.choose(draft)
        hit(310,.07)
        hit(180,.09,.075)
      })
      lock.disabled=true
    } else if(screen==='ready') {
      label.textContent='All picks locked'
      title.textContent=view.text
      add(play,'p','','Gather around the screen to see how everyone played.')
      primary('revealResults','Reveal Results',()=>{
        actions.choose('reveal')
        hit(225,.14)
        hit(210,.1,.25)
        if(body.querySelector('.revealRow.won')) cheer(.42)
      })
    } else {
      label.textContent=c.done?'Final results':'Round results'
      title.textContent=view.text
      results(play,g.players,rows)
      primary('privacyContinue','Continue',c.done?actions.done:()=>actions.choose('continue'))
    }
    if(!dialog.open) dialog.showModal()
    title.focus({preventScroll:true})
    dialog.scrollTop=0
  }
  render(stage==='pick'?'handoff':stage)
}
