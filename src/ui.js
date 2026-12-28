import { boardFor, FINISH, START, SHOTS, spotNames } from './board.js'
import { current, canShoot, canMoveInstead, remaining, unlocked, teamProgress, FINISHERS, movePicker, opponent, canUse, wildOptions, ticketOptions, shooter, shootingSpot, dieCount } from './game.js'
import { activePenalties, goals, powerNames, colorCount, needsShots, redCards } from './effects.js'
import { refreshHeat } from './heat-meter.js'
import { goldenCards, heatRewards, MAX_HEAT } from './rewards.js'
import { challengeView, orangeCards } from './orange.js'
import { COLORS, teamColor } from './looks.js'
import { portrait } from './portraits.js'
import { icon, dice } from './icons.js'
import { showPrivacy, clearPrivacy } from './privacy.js'
export const $ = id => document.getElementById(id)
const modal = $('dialog')
const body = $('dialogBody')
const close = modal.querySelector('.close')
const fillIcons = root => root.querySelectorAll('[data-icon]').forEach(el => el.innerHTML=icon(el.dataset.icon))
fillIcons(document)

const teamLabel=p=>p.team?'Team '+p.team+' · ':''
const winner=p=>(p.team?'Team '+p.team:p.name)+' wins!'
const goalStatus=p=>[
  p.pressure && 'Two in a row',p.glass && 'Bank a three',
  p.sprints&1 && 'Left sideline',p.sprints&2 && 'Right sideline',
].filter(Boolean).join(' · ')
const plural=(n,label)=>n+' '+label+(n===1?'':'s')
const bonus=n=>(n>0?'+':'')+plural(n,'move')
const shootingScore=p=>p.makes+'/'+goals(p).makes
const colorScore=(p,key)=>goals(p)[key]===2?colorCount(p,key)+'/2':p[key]?'✓':'–'
function summary(g,id) {
  const {members,ready,finished}=teamProgress(g,id)
  const count=finished>FINISHERS?finished:finished+'/'+FINISHERS
  return ready+'/'+members.length+' ready · '+count+' finished'
}
function scoreboard(g) {
  const count=g.players.length
  const p=current(g)
  $('game').classList.toggle('crowded',count>=4)
  $('game').classList.toggle('teams',!!g.teamCount)
  $('teamProgress').hidden=!g.teamCount
  if (g.teamCount) $('teamProgress').textContent='T'+p.team+' · '+summary(g,p.team)
  $('roster').replaceChildren(...g.players.map((p,i) => {
    const el=document.createElement('button')
    el.type='button'
    el.dataset.index=i
    const mine=i===g.active
    el.className='player'+(mine?' active':'')+(p.finished?' finished':'')
    el.style.setProperty('--team',p.team?teamColor(p.team):COLORS[p.look.uniform])
    const tally=p.finished?icon('flag')+'<small>Done</small>':icon('ball')+p.makes+'<small>/'+goals(p).makes+'</small>'
    el.innerHTML='<i class="jersey"><canvas width="100" height="86" aria-hidden="true"></canvas><b>'+
      (p.team?'T'+p.team:i+1)+'</b></i><span class="name"></span><span class="tally">'+tally+'</span>'
    portrait(el.querySelector('canvas'),p.look,i)
    el.querySelector('.name').textContent=p.name
    el.title='Open Player Select for '+p.name+' · '+teamLabel(p)+shootingScore(p)+' threes · Orange '+colorScore(p,'orange')+
      ' · Red '+colorScore(p,'red')+' · Heat '+p.heat+'/'+MAX_HEAT+(p.finished?' · Finished':'')
    el.setAttribute('aria-label',el.title)
    return el
  }))
  $('roster').children[g.active].scrollIntoView?.({block:'nearest',inline:'nearest'})
  $('setup').querySelector('span').textContent=count+' players'+
    (g.teamCount?' · '+g.teamCount+(g.teamCount===1?' team':' teams'):'')
  $('setup').setAttribute('aria-label','Open Player Select for 2 to 10 players')
  $('setup').title='Open Player Select'
  const finishMet=p.team && !p.finished && teamProgress(g).finished>=FINISHERS
  $('goals').querySelector('[data-goal="finish"] > span').textContent=finishMet?'Finish optional':'Reach the finish'
  const target=goals(p)
  const complete={orange:colorCount(p,'orange')>=target.orange,red:colorCount(p,'red')>=target.red,
    shots:p.makes>=target.makes,finish:p.finished}
  for (const [goal,done] of Object.entries(complete)) {
    const el=document.querySelector('[data-goal="'+goal+'"]')
    el.classList.toggle('done',done)
    const b=el.querySelector('b')
    const count=goal==='shots'?shootingScore(p):target[goal]===2?colorCount(p,goal)+'/2':''
    if (goal==='shots') el.querySelector(':scope > span').textContent='Make '+target.makes+' threes'
    b.classList.toggle('progress',!!count&&!done)
    b.innerHTML=done? icon('check') : count
    el.setAttribute('aria-label',el.querySelector(':scope > span').textContent+(done?', done':count?', '+count:', pending'))
  }
}
export function showDice(values, rolled=false) {
  const triple=values.length===3
  const counted=triple && rolled ? values.indexOf(Math.min(...values)) : -1
  $('dice').classList.toggle('triple',triple)
  $('dice').innerHTML=dice(values,counted)
  const result=counted<0?'':'. Only the lowest die counts, '+values[counted]+'.'
  $('dice').setAttribute('aria-label',rolled?'Dice showing '+values.join(', ')+result:
    triple?'Three six-sided dice':values.length===1?'One six-sided die':'Two six-sided dice')
}
export function soundButton(on) {
  $('sound').innerHTML=icon(on?'sound':'mute')
  $('sound').title=on?'Mute sound':'Enable sound'
  $('sound').setAttribute('aria-label',$('sound').title)
}
export function refresh(g,settings) {
  const p=current(g)
  const action=$('action')
  const shooting=g.phase==='shoot'
  $('game').dataset.theme=settings.theme
  $('game').classList.toggle('shooting',shooting)
  $('shooter').hidden=!shooting
  soundButton(settings.sound)
  $('view').setAttribute('aria-pressed',String(settings.overhead))
  $('view').title=settings.overhead?'Baseline view':'High view'
  scoreboard(g)
  const won=g.phase==='won'
  refreshHeat(p)
  $('heat').disabled=p.finished || won
  $('shotTools').hidden=!shooting || !!g.challenge
  $('moveInstead').hidden=!canMoveInstead(g)
  $('shotPowers').hidden=!canUse(g,'touch') && !canUse(g,'clean') && !canUse(g,'ticket')
  $('round').textContent=(won?'':teamLabel(p))+'Round '+g.round
  $('playerTurn').textContent=won?winner(p):p.name+'’s turn'
  const rolled=g.dice[0]>0
  showDice(rolled?g.dice:[5,3,4].slice(0,dieCount(p)),rolled)
  const count=Object.values(p.powers).reduce((n,k)=>n+k,0)
  const effectsCount=activePenalties(p).length
  const powers=$('powers')
  powers.querySelector('b').textContent=count
  powers.classList.toggle('usable',Object.keys(powerNames).some(id=>canUse(g,id)))
  powers.classList.toggle('affected',effectsCount>0)
  powers.setAttribute('aria-label',plural(count,'power-up')+' and '+effectsCount+' active penalties. Open details')
  powers.title='Power-ups and penalties · '+(goalStatus(p)||'View details')
  let hint=''
  const moving=g.phase==='move'
  const canStop=canShoot(g)
  const text=remaining(g)+(remaining(g)===1?' move':' moves')+' left'
  action.classList.toggle('steps',moving&&!canStop)
  action.disabled=moving&&!canStop
  if (moving) {
    action.textContent=canStop?'Shoot now':text
    hint=canStop?'Or keep moving · '+text: p.cell===FINISH ? 'Finish locked. Keep moving.' : 'Tap a highlighted space or swipe one step'
    const kind=g.golden.includes(p.cell)?'Golden Square':(g.spent.includes(p.cell)?'used ':'')+boardFor(g.players.length)[p.cell]
    $('access').textContent=p.name+', '+text+'. On '+kind+'.'
  } else if (g.phase==='end') {
    action.textContent='End turn'
    if (g.reason) hint=g.reason
    else if (canUse(g,'rebound') || (g.shots.length===2 && needsShots(p) && p.powers.mvp)) hint='Use a power-up for a third shot'
    else if (g.shots.length===2 && needsShots(p) && p.heat>=3) hint='Spend 3 Heat for a third shot'
    else if (p.finished) hint='You finished! Sit out the rest of the game.'
    else if (g.shots.length) hint=!needsShots(p)?'Shooting complete! Move next turn.':'Shoot here or move next turn.'
    else if (p.cell===FINISH) hint='Finish locked. Complete your goals first.'
    else hint='No card on this space'
    $('access').textContent=p.name+'. '+hint
  } else if (shooting) {
    const who=g.players[shooter(g)], blind=g.challenge?.shot?.blind
    $('shooterName').textContent=teamLabel(who)+who.name+' · '+(g.challenge?orangeCards[g.challenge.id-1].name:shootingScore(p)+' made')
    $('shooter').querySelector('.shotTitle h2').textContent=spotNames[shootingSpot(g)]
    $('attempts').textContent=(g.challenge?'Challenge shot':'Attempt '+(g.shots.length+1)+' of '+(g.rebound?3:2))+
      (blind?' · Guides off':settings.easy?' · Easy mode':'')+
      (!g.challenge && p.goldenTouch?' · Golden Touch ×2':'')+
      (!g.challenge && (p.pressure || p.glass)?' · '+[p.pressure && 'Two in a row',p.glass && 'Bank shot'].filter(Boolean).join(' + '):'')
    $('access').textContent=who.name+', '+spotNames[shootingSpot(g)]+', '+$('attempts').textContent+
      (canMoveInstead(g)?'. Shoot here or choose Move instead.':'')
    aimStatus(null,{easy:settings.easy && !blind,blind})
  } else {
    action.textContent=g.phase==='won'?'Results':g.phase==='card'?'Show card':'Roll dice'
    if (g.phase==='roll') {
      if (dieCount(p)!==2) action.textContent=dieCount(p)===1?'Roll 1 die':'Roll 3 dice'
      if (unlocked(p)) hint='Finish unlocked!'
      else if (p.team) hint=summary(g,p.team)
    }
    $('access').textContent=won?winner(p):teamLabel(p)+p.name+'’s turn. '+action.textContent
  }
  const effects=[]
  if (moving || g.phase==='roll') {
    const picker=movePicker(g)
    if (picker!==p) effects.push(picker.name+' picks moves · Turn '+(3-p.opponentTurns)+'/2')
    if (p.horizontal) effects.push('Left or right only · Round '+(3-p.horizontal)+'/2')
    else if (p.press) effects.push('Toward Start · '+plural(p.press,'turn'))
    if (!moving && p.foul) effects.push('Roll doubles · '+plural(p.foul,'attempt'))
    else if (!moving && p.turnover) effects.push('Turnover · '+opponent(g).name+' moves')
    else if (moving ? g.dice.length===3 : p.lowest) effects.push('Lowest die counts')
    if (g.loanFrom!=null) effects.push('Bonus move from '+g.players[g.loanFrom].name)
    if (p.loose) effects.push('Loose Ball · Random steps')
    if (moving?g.modifier:p.bonus) effects.push(bonus(moving?g.modifier:p.bonus))
    if (goalStatus(p)) effects.push(goalStatus(p))
  }
  if (effects.length) {
    if (canStop) effects.push(hint)
    hint=effects.join('\n')
    $('access').textContent+=(moving?' ':'. ')+effects.join('. ')
  }
  $('hint').textContent=hint
  $('hint').classList.toggle('penalized',!!effects.length)
  $('hint').classList.toggle('teamSummary',!effects.length && g.phase==='roll' && !!p.team && !unlocked(p))
}

export function aimStatus(aim,{easy=false,blind=false,ready=false,keyboard=false,kind=''}={}) {
  const tip=$('shotTip')
  const good=easy && ready
  $('aimLabel').parentElement.classList.toggle('ready',good)
  if (!aim?.power) {
    $('aimLabel').textContent='Pull back & release'
    tip.textContent=blind?'Guides off. Pull down for power and sideways to steer.':
      easy?'Pull down. Release when the guide turns green.':'Pull down for power. Pull sideways to aim the other way.'
    return
  }
  if (blind) {
    $('aimLabel').textContent='Guides off'
    tip.textContent=keyboard?'Arrows adjust · A/D steer · Space shoots':'Release to shoot. Drag back to cancel.'
    return
  }
  $('aimLabel').textContent=Math.round(aim.angle)+'° · '+Math.round(aim.power*100)+'% · '+(Math.abs(aim.dir)<.25?'Center':Math.abs(aim.dir).toFixed(1)+'° '+(aim.dir>0?'right':'left'))
  tip.textContent=good?'On target · '+kind+(keyboard?' · Space shoots':' · Release to shoot'):
    keyboard?'Arrows adjust · A/D steer · Space shoots · Esc cancels':'Adjust your pull or drag back to the ball to cancel.'
}

function show(html, locked=false) {
  clearPrivacy()
  close.hidden=locked
  body.innerHTML=html
  if (!modal.open) modal.showModal()
  modal.scrollTop=0
  if (locked) body.querySelector('button')?.focus()
}
export function dismiss() {
  modal.close()
  clearPrivacy()
}
close.onclick=()=>{ if(!close.hidden) dismiss() }
modal.addEventListener('cancel',e=>{ if(close.hidden) e.preventDefault() })
modal.addEventListener('click',e=>{
  if (e.target!==modal || close.hidden) return
  const r=modal.getBoundingClientRect()
  if (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dismiss()
})

function addText(parent,tag,text,style) {
  const node=document.createElement(tag)
  node.textContent=text
  if (style) node.className=style
  parent.append(node)
  return node
}
function addButton(parent,label,action,style='choice') {
  const b=addText(parent,'button',label,style)
  b.type='button'
  b.onclick=()=>{ if(modal.open && body.contains(b)) action() }
  return b
}
function focusFirst() {
  body.querySelector('button:enabled')?.focus({preventScroll:true})
  modal.scrollTop=0
}
export function showSaveConflict() {
  show('<h2 id="dialogTitle">Game updated in another tab</h2>'+
    '<p>This tab is paused to protect your progress. Reload to open the latest saved game here.</p>'+
    '<button class="primary" id="reloadMatch">Reload game</button>',true)
  $('reloadMatch').onclick=()=>location.reload()
}
export function handoff(g,done) {
  const p=current(g)
  const loan=g.loanFrom!=null
  show('<div class="eyebrow"></div><h2 id="dialogTitle"></h2><p></p>',true)
  body.querySelector('.eyebrow').textContent=loan?'Turnover · Bonus move':'Ankle Breaker · Turn '+(3-p.opponentTurns)+'/2'
  $('dialogTitle').textContent='Pass to '+movePicker(g).name
  body.querySelector('p').textContent=loan?g.players[g.loanFrom].name+' gave up this roll. Move '+p.name+'’s piece. Regular turns still follow.':
    'Choose each step for '+p.name+'. Hand back the device for shots.'
  addButton(body,'Choose moves',done,'primary').id='takeControl'
  focusFirst()
}

export function showCard(g,actions) {
  const p=current(g), c=g.challenge
  const view=c && challengeView(g)
  if (view?.privacy) return showPrivacy(g,view,actions)
  const red=redCards.find(card=>card.id===g.penalty)
  const gold=goldenCards.find(card=>card.id===g.goldenCard)
  const color=c?'orange':red?'red':'golden yellow'
  const mark=c?'bolt':red?'alert':'star'
  const number=c?c.id:red?redCards.indexOf(red)+1:goldenCards.indexOf(gold)+1
  const title=c?orangeCards[c.id-1].name:red?red.name:gold.name
  const label=c?'Orange challenge':red?'Red penalty':'Golden Square'
  const final=p.team && teamProgress(g).won
  show('<div class="deal '+color+'"><div class="stripe"><i>'+icon(mark)+'</i>'+
    '<b>'+label+'</b><span>'+(number?'#'+String(number).padStart(2,'0'):'')+'</span></div>'+
    '<div class="eyebrow"></div><h2 id="dialogTitle"></h2></div>',true)
  const panel=body.querySelector('.deal')
  panel.querySelector('.eyebrow').textContent=teamLabel(p)+p.name
  $('dialogTitle').textContent=title
  if (c) {
    if (!c.done) addText(panel,'p',orangeCards[c.id-1].description,'instructions')
    if (view.dice?.length) {
      const roll=addText(panel,'div','','challengeDice')
      roll.innerHTML=dice(view.dice)
      roll.setAttribute('role','img')
      roll.setAttribute('aria-label','Dice showing '+view.dice.join(', '))
    }
    addText(panel,'p',view.text,c.done?'outcome':'prompt').setAttribute('role','status')
    if (c.done) addButton(panel,final?'See results':'End turn',actions.done,'primary').id='resolve'
    else if (c.shot) addButton(panel,'Take shot',actions.shoot,'primary').id='takeShot'
    else {
      const options=addText(panel,'div','','options')
      for (const {label,value} of view.choices) {
        addButton(options,label,()=>actions.choose(value),view.choices.length===1?'primary':'choice').dataset.value=value
      }
    }
  } else if (red) {
    if (g.aged) addText(panel,'p',g.reason+' · Flagrant Foul '+(2-g.followUps.length)+'/2','prompt')
    addText(panel,'p',red.id==='opponent' ? opponent(g).name+' picks your moves for the next two turns. You take your own shots.' : red.description)
    if (canUse(g,'shield')) addButton(panel,'Block with shield',actions.shield,'choice shield').id='shield'
    else if (canUse(g,'mvp')) addButton(panel,'Trade MVP for a shield',actions.wild,'choice shield').id='wildShield'
    if (p.heat>=4) addButton(panel,'Spend 4 Heat to block',actions.heatShield,'choice shield').id='heatShield'
    addButton(panel,red.id==='flagrant'?'Draw two penalties':'Apply penalty',actions.done,'primary').id='resolve'
  } else {
    addText(panel,'p',gold.description)
    addText(panel,'p',gold.instant?'Heat Meter full · 5/5':'Saved in Power-ups','outcome')
    addButton(panel,final?'See results':'End turn',actions.done,'primary').id='resolve'
  }
  focusFirst()
}

const powerHelp={
  shield:'Block a red card after seeing it. Keep the landing credit.',
  reroll:'Roll again before moving. The second result stands.',
  stop:'After one step, stop now and play the space.',
  change:'Before moving, set one die to any face.',
  rebound:'Take one more attempt after your two regular shots.',
  bank:'Stop after at least one step. Add unused moves to your next roll.',
  mvp:'Choose one saved power to receive.',
  ...Object.fromEntries(goldenCards.map(card=>[card.id,card.description])),
}

export function heatShop(g,redeem) {
  const p=current(g)
  show('<div class="eyebrow"></div><h2 id="dialogTitle">Heat Meter</h2>'+
    '<p>Land on a fresh yellow square to earn a flame. Tap a reward to spend your Heat.</p><div class="heatShop"></div>')
  body.querySelector('.eyebrow').textContent=p.name+' · '+p.heat+'/'+MAX_HEAT+' flames'
  const list=body.querySelector('.heatShop')
  for (const {id,cost,name} of heatRewards) {
    const button=addButton(list,'',()=>redeem(id))
    button.dataset.reward=id
    button.disabled=p.heat<cost
    const price=addText(button,'b',String(cost))
    price.insertAdjacentHTML('beforeend',icon('flame'))
    price.setAttribute('aria-label',plural(cost,'flame'))
    const copy=addText(button,'div',name)
    addText(copy,'small',id==='moves' ? (g.phase==='move'?'Add to this move.':'Add to your next roll.') : powerHelp[id])
  }
  addButton(body,'Back to game',dismiss,'primary')
}

function powerChoices(title,items,callback) {
  show('<h2 id="dialogTitle"></h2><div class="options"></div>')
  $('dialogTitle').textContent=title
  items.forEach(({value,label})=>addButton(body.querySelector('.options'),label,()=>callback(value)))
  focusFirst()
}

export function inventory(g,use) {
  const p=current(g)
  show('<div class="eyebrow"></div><h2 id="dialogTitle">Power-ups</h2><div class="inventory"></div>')
  body.querySelector('.eyebrow').textContent=p.name
  const list=body.querySelector('.inventory')
  if (p.goldenTouch) addText(list,'b','Golden Touch active · Next regular make counts twice')
  for (const [id,name] of Object.entries(powerNames)) {
    if (!p.powers[id]) continue
    const button=addButton(list,name+' ×'+p.powers[id],()=>{
      if (id==='mvp') powerChoices('Redeem MVP',wildOptions.map(value=>({value,label:powerNames[value]})),value=>use(id,value))
      else if (id==='ticket') {
        powerChoices('Choose a credit',ticketOptions(p).map(value=>({value,label:value==='red'?'Red':'Orange'})),value=>use(id,value))
      } else if (id==='perfect') {
        powerChoices('Choose your moves',Array.from({length:12},(_,i)=>({value:i+1,label:String(i+1)})),value=>use(id,value))
      } else if (id==='pass') {
        const spots=SHOTS.map((value,i)=>{
          const other=g.players.find(q=>q.cell===value)
          return {value,label:spotNames[i]+(other?' · Swap with '+other.name:'')}
        }).filter(spot=>spot.value!==p.cell)
        powerChoices('Choose a 3PT spot',spots,value=>use(id,value))
      } else if (id==='change') {
        const change=index=>powerChoices('Choose a face',[1,2,3,4,5,6].map(value=>({value,label:String(value)})),face=>use(id,{index,face}))
        if (g.dice.length===1) change(0)
        else powerChoices('Change which die?',g.dice.map((n,value)=>({value,label:'Die '+(value+1)+' · '+n})),change)
      } else use(id)
    })
    button.dataset.power=id
    button.disabled=!canUse(g,id)
    addText(button,'small',powerHelp[id])
  }
  if (!list.children.length) addText(list,'p','Earn powers from Golden Squares and orange challenges, or spend Heat.')
  if (p.bonus) addText(list,'p',bonus(p.bonus)+' on your next roll.','prompt')
  const penalties=activePenalties(p)
  if (penalties.length) {
    addText(list,'h3','Active penalties')
    for (const {id,name} of penalties) {
      const card=redCards.find(r=>r.id===id)
      addText(list,'b',name)
      const detail=id==='sprints'?goalStatus(p):card?.description
      if (detail) addText(list,'small',detail)
    }
  }
  addButton(body,'Back to game',dismiss,'primary')
}

export function victory(g,setup) {
  const p=current(g)
  show('<div class="winner">'+icon('trophy')+'</div><div class="eyebrow">Round '+g.round+
    '</div><h2 id="dialogTitle"></h2><p>All goals complete and across the finish line!</p>'+
    '<button class="primary" id="again">Play again</button>')
  $('dialogTitle').textContent=winner(p)
  if(p.team) {
    const {members,finished}=teamProgress(g)
    const names=document.createElement('p')
    names.className='winners'
    names.textContent=members.map(m=>m.name).join(' · ')
    body.querySelector('p').textContent='Everyone completed their personal goals. '+finished+' teammates reached Finish!'
    body.querySelector('p').before(names)
  }
  $('again').onclick=setup
}
export function standings(g) {
  show('<h2 id="dialogTitle">Standings</h2><div id="results"></div>'+
    (g.teamCount?'<p>Everyone needs all their goals to be ready. Two teammates must cross Finish.</p>':'')+
    '<button class="primary" id="back">Back to game</button>')
  const ids=g.teamCount?Array.from({length:g.teamCount},(_,i)=>i+1):[0]
  for(const id of ids) {
    const table=document.createElement('table')
    const caption=id?'<caption><b>Team '+id+'</b>'+summary(g,id)+'</caption>':''
    table.style.setProperty('--team',teamColor(id)||'#75d9ff')
    table.innerHTML=caption+'<thead><tr><th>Player</th><th>Orange</th><th>Red</th><th>3PT</th><th>Finish</th></tr></thead><tbody></tbody>'
    for(const p of teamProgress(g,id).members) {
      const row=table.tBodies[0].insertRow()
      if(p===current(g)) row.className='active'
      const name=row.insertCell()
      name.textContent=p.name
      const extra=[goalStatus(p),p.heat && p.heat+'/'+MAX_HEAT+' Heat',p.bonus && bonus(p.bonus),p.skip && 'Benched',p.cell===START && 'At Start'].filter(Boolean)
      if (extra.length) {
        const detail=document.createElement('small')
        detail.textContent=extra.join(' · ')
        name.append(detail)
      }
      for(const value of [colorScore(p,'orange'),colorScore(p,'red'),shootingScore(p),p.finished]) {
        const cell=row.insertCell()
        cell.textContent=typeof value==='string'?value:value?'✓':'–'
        cell.classList.toggle('done',value===true || value==='✓' || value==='2/2')
      }
    }
    $('results').append(table)
  }
  $('back').onclick=dismiss
}
export function styles(theme,change) {
  const choices=[
    ['classic','Courtside','#2165e8','#ffda45','#ff6924'],
    ['neon','Neon nights','#532d9c','#2bf8fd','#ef5eff'],
    ['sunset','Sunset','#692059','#ff6262','#ffb94e'],
  ]
  show('<h2 id="dialogTitle">Arena style</h2>'+choices.map(([id,title,a,b,c])=>
    '<button class="choice" data-choice="'+id+'" aria-pressed="'+(id===theme)+'"><span style="--a:'+a+';--b:'+b+';--c:'+c+'"></span>'+title+(id===theme?icon('check'):'')+'</button>').join(''))
  body.querySelectorAll('[data-choice]').forEach(el=>el.onclick=()=>{dismiss();change(el.dataset.choice)})
}
export function rules(easy,changeEasy) {
  show('<h2 id="dialogTitle">How to play</h2>'+
    '<label class="easyToggle"><span>Easy mode</span><input id="helpEasy" type="checkbox" role="switch" aria-describedby="easyHelp"></label>'+
    '<p id="easyHelp">Show the full shot path for all players. It turns green when a shot will go in.</p>'+
    '<div class="rules">'+
    '<p><strong>Win the race.</strong> Land on orange and red, make four threes and reach Finish. Red cards can add goals. Open the lightning button for your powers and penalties.</p>'+
    '<p><strong>Team play.</strong> Everyone needs their own goals and two teammates must finish. Qualified players can cross early and sit out. If two teams qualify on the same card, the team taking the turn wins. Tap the trophy to see standings.</p>'+
    '<p><strong>Move.</strong> Tap a highlighted space or swipe anywhere on the court to move one step, including diagonally. Other pieces block your path. Players wait off court at Start. A penalty retraces your actual path until another player blocks it.</p>'+
    '<p><strong>Landings.</strong> The court has one red and two orange spaces per player, including in team games. Only your final space counts. Follow the orange challenge or red penalty on screen. Challenge shots leave pieces in place and only award baskets when the card says so.</p>'+
    '<p><strong>Heat Meter.</strong> Each fresh yellow gives one flame, up to five. Tap the flames to spend Heat. Buy two extra moves for 1, a reroll for 2, a third shot for 3, a red shield for 4 or an MVP Wild Card for 5. Find saved rewards in Power-ups.</p>'+
    '<p><strong>Golden Squares.</strong> Everyone shares three twinkling yellow spaces per match. They stay in place across rounds. Land on one to draw a random golden card instead of earning Heat. That space stays gray until the next game. On Fire fills the meter immediately. All other golden cards are saved.</p>'+
    '<p><strong>Used spaces.</strong> Spaces turn gray when someone collects a card or Heat. Everyone can walk there, but nobody draws or earns Heat again. Once all reds or all oranges are used, that color still counts for missing goals. Blue shooting spots stay active.</p>'+
    '<p><strong>Privacy Mode.</strong> On Silence the Crowd, Lockdown Defense, Hero Ball and No-Look Pass, hand the device to the named player. Look away while they tap <b>I’m Ready</b>, choose and tap <b>Lock In</b>. You can change your pick until you lock it. Leaving the game hides your screen and clears an unlocked pick.</p>'+
    '<p><strong>Reveal together.</strong> On Silence the Crowd, watch the shot before revealing predictions. Gather around for <b>Reveal Results</b>, then tap <b>Continue</b>. Each new round or second attempt starts with fresh handoffs.</p>'+
    '<p><strong>Shoot.</strong> Stop on any blue 3PT space. Adjust the arc, then pull the ball down for power and to the opposite side to steer. Release to shoot. Drag back to cancel. Take up to two shots per turn. When you start a turn on a 3PT space, shoot there or tap <b>Move instead</b> before your first attempt to roll and find a new spot.</p>'+
    '<p><strong>Pass the device.</strong> During Ankle Breaker, the next opponent chooses your steps. On a single team, a teammate chooses. You take your own shots.</p>'+
    '<p class="keys">Space rolls or shoots. Arrows move, with Q, E, Z and C for diagonals. When shooting, left and right change power, up and down adjust arc, and A and D steer. Esc cancels.</p></div>'+
    '<button class="primary" id="back">Got it</button>')
  const guide=body.querySelector('.rules')
  for (const [title,color,cards] of [['Golden Squares','yellow',goldenCards],['Red penalties','red',redCards],['Orange challenges','orange',orangeCards]]) {
    const deck=addText(guide,'details','','deck '+color)
    addText(deck,'summary',title+' · '+cards.length)
    for (const [index,card] of cards.entries()) {
      addText(deck,'h3',(index+1)+'. '+card.name)
      addText(deck,'p',card.description)
    }
  }
  $('helpEasy').checked=easy
  $('helpEasy').onchange=()=>changeEasy($('helpEasy').checked)
  $('back').onclick=dismiss
}
