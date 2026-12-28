import { boardFor, START, SHOTS, FINISH, neighbors, row } from './board.js'
import { defaultLook } from './looks.js'
import { redCards, applyRed, penaltyDefaults, needsShots, unlocked, creditColor, colorCount, goals, activePenalties, clearPenalty,
  recordShot, touchSideline, usePower, givePower } from './effects.js'
import { occupied, relocate, swap } from './occupancy.js'
import { startChallenge, challengeShot, orangeCards } from './orange.js'
import { goldenCards, heatRewards, MAX_HEAT, initialGolden } from './rewards.js'

export { unlocked } from './effects.js'
export { isMatch, migrate } from './saves.js'

export const SAVE_VERSION = 5
export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 10
export const MAX_TEAMS = 5
export const FINISHERS = 2
export const teamLimit = n => Math.min(Math.floor(n / FINISHERS), MAX_TEAMS)
const validCount = n => Number.isInteger(n) && n >= MIN_PLAYERS && n <= MAX_PLAYERS
export const defaultTeam = (i, n) => n ? 1 + i % n : 0
export function validTeams(players, count) {
  if (!Number.isInteger(count) || count < 0 || count > teamLimit(players.length)) return false
  const ids = players.map(p => p?.team ?? 0)
  if (!count) return ids.every(id => id === 0)
  const sizes = Array(count).fill(0)
  for(const id of ids) {
    if (!Number.isInteger(id) || id < 1 || id > count) return false
    sizes[id-1]++
  }
  return sizes.every(n => n >= FINISHERS)
}
export const current = game => game.players[game.active]
const pick = (list,random) => list[Math.floor(random()*list.length)]
const rollDice = (n,random) => Array.from({length:n}, () => 1 + Math.floor(random()*6))
export const dieCount = p => p.foul || p.turnover ? 2 : p.lowest ? 3 : p.sprained ? 1 : 2
const diceTotal=g=>g.dice.length===3 ? Math.min(...g.dice) : g.dice.reduce((a,b)=>a+b,0)
export const remaining=g=>Math.max(1,diceTotal(g)+g.modifier)-g.path.length+1

export function legalMoves(g) {
  if (g.phase !== 'move') return []
  const p = current(g)
  return neighbors(p.cell).filter(to => !occupied(g,to,p) &&
    (p.horizontal ? row(to)===row(p.cell) : !p.press || row(to)>row(p.cell)))
}

// Play passes around one device. The chooser directs the active piece only.
export function opponent(g) {
  const order = g.players.slice(g.active + 1).concat(g.players.slice(0, g.active))
  const rivals = g.teamCount > 1 ? order.filter(q => q.team !== current(g).team) : order
  return rivals.find(q => !q.finished) ?? rivals[0]
}

export function movePicker(g) {
  const p = current(g)
  return p.opponentTurns && (g.phase === 'roll' || g.phase === 'move') ? opponent(g) : p
}

// Team totals are derived from individual records so no teammate's
// contribution can be counted twice or credited to a different player.
export function teamProgress(g, team = current(g).team) {
  const members = g.players.filter(p => p.team === team)
  const ready = members.filter(unlocked).length
  const finished = members.filter(p => p.finished).length
  const won = team > 0 && ready === members.length && finished >= FINISHERS
  return {members, ready, finished, won}
}

export function canFinish(g) {
  return !current(g).finished && unlocked(current(g))
}

export function newGame(count = 2, teamCount = 0, lineup, random=Math.random) {
  if (!validCount(count)) throw new RangeError('Choose 2 to 10 players')
  const players = Array.from({length:count}, (_, i) => ({
    name:lineup?.[i]?.name ?? 'Player ' + (i + 1),
    look:{...(lineup?.[i]?.look ?? defaultLook(i))},
    team:lineup?.[i]?.team ?? defaultTeam(i,teamCount),
    cell:START, makes:0, orange:false, red:false, finished:false, ...penaltyDefaults(),
  }))
  if (!validTeams(players,teamCount)) throw new RangeError('Each team needs at least two players')
  const game={
    version:SAVE_VERSION, players, teamCount, spent:[], goldenCard:null,
    active:0, round:1, phase:'roll', dice:[0,0], path:[], shots:[], penalty:null,
    modifier:0, challenge:null, followUps:[], passTo:null, resumeAfter:null, loanFrom:null,
    aged:false, reason:'', rerolled:false, changed:false, rebound:false, doubles:false,
  }
  game.golden=initialGolden(game,random)
  return game
}

// Turnover loans the movement, never the player's ordinary seat in the round.
export function roll(g, random = Math.random) {
  if (g.phase!=='roll') return false
  const p=current(g)
  g.dice=rollDice(dieCount(p),random)
  if (p.foul) {
    p.foul--
    if (g.dice[0]!==g.dice[1]) {
      g.reason=p.foul ? 'No doubles. Foul Trouble · '+p.foul+' attempts left.' : 'Third miss. The bench penalty is over.'
      g.phase='end'
      return true
    }
    g.doubles=true
    p.foul=0
  } else if (p.turnover) {
    p.turnover=false
    const other=opponent(g)
    if (other.finished) {
      g.phase='end'
      g.reason='Turnover · No other active player.'
      return true
    }
    g.loanFrom=g.active
    g.active=g.players.indexOf(other)
  } else p.lowest=false
  g.modifier=p.bonus
  p.bonus=0
  beginMove(g)
  return true
}

function beginMove(g) {
  g.phase='move'
  g.path=[current(g).cell]
  if (!legalMoves(g).length) {
    g.phase='end'
    g.reason=current(g).press ? 'Full-Court Press · No backward step available.' : 'No open step available.'
  }
}

export function step(g,to,random=Math.random) {
  const p=current(g), options=legalMoves(g)
  if (!options.includes(to)) return false
  if (p.loose) to=pick(options,random)
  p.trail.push(p.cell)
  g.path.push(to)
  p.cell=to
  if (!remaining(g) || (to===FINISH && canFinish(g)) || !legalMoves(g).length) land(g,random)
  return true
}

export function canShoot(g) {
  const p=current(g)
  return SHOTS.includes(p.cell) && needsShots(p) && g.phase==='move' && g.path.length>1
}
export function stopToShoot(g) {
  if (!canShoot(g)) return false
  g.phase='shoot'
  return true
}
// Only a fresh turn on a 3PT tile offers a new roll. After a walk, a
// challenge, or any attempt, switching views must never grant another roll.
export function canMoveInstead(g) {
  return g.phase==='shoot' && !g.challenge && !g.shots.length && !g.path.length &&
    SHOTS.includes(current(g).cell) && !g.dice.some(Boolean)
}
export function moveInstead(g) {
  if (!canMoveInstead(g)) return false
  g.phase='roll'
  return true
}
export const shootingSpot = g => g.challenge?.shot?.spot ?? SHOTS.indexOf(current(g).cell)
export const shooter = g => g.challenge?.shot?.player ?? g.active
export function beginChallengeShot(g) {
  if (g.phase!=='card' || !g.challenge?.shot || g.challenge.done) return false
  g.phase='shoot'
  return true
}

function collectYellow(g,p,random) {
  if (g.golden.includes(p.cell)) {
    const card=pick(goldenCards,random)
    g.goldenCard=card.id
    if (card.instant) p.heat=MAX_HEAT
    else givePower(p,card.id)
    g.golden=g.golden.filter(n=>n!==p.cell)
    g.phase='card'
    return
  }
  if (p.heat<MAX_HEAT) {
    p.heat++
    g.reason='+1 Heat · '+p.heat+'/'+MAX_HEAT
  } else g.reason='Heat Meter full · Spend your flames'
  g.phase='end'
}

function land(g,random) {
  const p=current(g)
  const board=boardFor(g.players.length)
  const color=board[p.cell]
  touchSideline(p,p.cell)
  if (p.cell===FINISH && canFinish(g)) {
    p.finished=true
    g.phase=!g.teamCount || teamProgress(g).won ? 'won' : 'end'
  } else if (stopToShoot(g)) return
  else if (g.spent.includes(p.cell)) {
    // A penalty can require additional landings. Once the last
    // tile of a required color is gone, allow goal credit only, no redraw.
    const exhausted=color!=='yellow' && board.every((type,i)=>type!==color || g.spent.includes(i))
    const credited=exhausted && creditColor(p,color)
    g.reason=credited?'All '+color+' spaces used · Goal credit only':'Space already used'
    g.phase='end'
  } else if (['orange','yellow','red'].includes(color)) {
    g.spent.push(p.cell)
    if (color==='yellow') collectYellow(g,p,random)
    else {
      creditColor(p,color)
      g.phase='card'
      if (color==='red') g.penalty=pick(redCards,random).id
      else startChallenge(g,1+Math.floor(random()*orangeCards.length),random)
    }
  } else g.phase='end'
  if (g.phase==='end') checkTeamVictory(g)
}

export function shoot(g,result,random=Math.random) {
  if (typeof result==='boolean') result={made:result,banked:false,swish:result}
  if (g.phase!=='shoot' || typeof result?.made!=='boolean') return false
  if (g.challenge) {
    g.phase='card'
    challengeShot(g,{made:result.made,banked:!!result.banked,swish:!!result.swish},random)
    return true
  }
  const p=current(g)
  g.shots.push(result.made)
  recordShot(p,result,g.shots)
  if (g.teamCount && teamProgress(g).won) g.phase='won'
  else if (g.shots.length >= (g.rebound ? 3 : 2) || !needsShots(p)) g.phase='end'
  return true
}

export const wildOptions=['shield','reroll','stop','rebound','bank']
export function spendHeat(g,id) {
  const p=current(g)
  const reward=heatRewards.find(item=>item.id===id)
  if (!reward || p.heat<reward.cost || g.challenge || g.phase==='won' || p.finished ||
      (g.phase==='card' && !(g.penalty && id==='shield'))) return false
  if (id==='moves') {
    // Add to the actual movement budget, even if a large penalty
    // already brought this roll down to the one-step minimum.
    if (g.phase==='move') g.modifier=Math.max(g.modifier,1-diceTotal(g))+2
    else p.bonus+=2
  } else givePower(p,id)
  p.heat-=reward.cost
  if (g.phase==='end' && boardFor(g.players.length)[p.cell]==='yellow' && g.spent.includes(p.cell)) {
    g.reason=(id==='moves'?'+2 moves next roll':reward.name+' saved')+' · '+p.heat+'/'+MAX_HEAT+' Heat'
  }
  return true
}

export const ticketOptions=p=>['red','orange'].filter(color=>colorCount(p,color)<goals(p)[color])
export function canUse(g,id) {
  const p=current(g)
  if (!p.powers[id] || p.finished) return false
  switch (id) {
    case 'touch': return g.phase==='shoot' && !g.challenge && !p.goldenTouch && p.makes<goals(p).makes
    case 'perfect': case 'pass':
      return g.phase==='roll' && !p.foul && !p.turnover && (id==='perfect' || needsShots(p))
    case 'ticket': case 'clean':
      return ['roll','move','shoot','end'].includes(g.phase) && !g.challenge &&
        (id==='ticket' ? ticketOptions(p) : activePenalties(p)).length>0
    case 'shield': return g.phase==='card' && !!g.penalty
    case 'mvp': return g.phase!=='won'
    case 'rebound': return g.phase==='end' && g.shots.length===2 && needsShots(p)
    case 'stop': case 'bank': return g.phase==='move' && g.path.length>1
    case 'reroll': case 'change':
      return g.phase==='move' && g.path.length===1 && !g.rerolled && !g.changed && !g.doubles
    default: return false
  }
}

export function activate(g,id,value,random=Math.random) {
  if (!canUse(g,id)) return false
  const p=current(g)
  if (id==='touch') {
    p.goldenTouch=true
  } else if (id==='perfect') {
    if (!Number.isInteger(value) || value<1 || value>12) return false
    // Display the chosen distance with the existing dice. No second change
    // or reroll, and bonuses pending on a future roll remain untouched.
    g.dice=value<=6 ? [value] : [6,value-6]
    g.changed=true
    beginMove(g)
  } else if (id==='ticket') {
    if (!creditColor(p,value,false)) return false
    checkTeamVictory(g)
  } else if (id==='pass') {
    if (!SHOTS.includes(value) || p.cell===value) return false
    const other=g.players.find(q=>q.cell===value)
    if (!(other ? swap(g,p,other) : relocate(g,p,value))) return false
    g.path=[value]
    g.phase='shoot'
  } else if (id==='clean') {
    for (const penalty of activePenalties(p)) clearPenalty(p,penalty.id)
    if (g.phase==='shoot' && !needsShots(p)) g.phase='end'
    checkTeamVictory(g)
  } else if (id==='mvp') {
    if (!wildOptions.includes(value)) return false
    givePower(p,value)
  } else if (id==='change') {
    const {index,face}=value??{}
    if (!Number.isInteger(index) || !g.dice[index] || !Number.isInteger(face) || face<1 || face>6) return false
    g.dice[index]=face
    g.changed=true
  } else if (id==='reroll') {
    g.dice=rollDice(g.dice.length,random)
    g.rerolled=true
  } else if (id==='stop' || id==='bank') {
    if (id==='bank') p.bonus+=remaining(g)
    land(g,random)
  } else if (id==='rebound') {
    g.rebound=true
    g.phase='shoot'
  } else if (id==='shield') return nextTurn(g,[],true,random)
  usePower(p,id)
  return true
}

// Age existing effects before applying any newly drawn card. A player
// can earn two restrictions at once, so horizontal and press run in sequence.
function age(g) {
  if (g.aged) return
  g.aged=true
  const p=current(g)
  if (g.loanFrom!=null) return
  if (p.horizontal) p.horizontal--
  else if (p.press && g.path.length) p.press--
  if (p.opponentTurns) p.opponentTurns--
  if (g.path.length) p.loose=false
}

function resolveRed(g,block,random) {
  const id=g.penalty
  if (block) {
    usePower(current(g),'shield')
    g.reason='Penalty blocked. Red credit kept.'
  } else if (id==='flagrant') {
    const options=redCards.filter(card=>card.id!==id)
    const first=pick(options,random)
    const second=pick(options.filter(card=>card!==first),random)
    g.followUps=[first.id,second.id]
    g.reason='Two separate penalties'
  } else g.reason=applyRed(g,id,random)
  g.lastRed=g.reason
  g.penalty=g.followUps.shift()??null
}

function checkTeamVictory(g) {
  if (!g.teamCount) return false
  // A challenge can complete another team's last goal.
  for (const p of [current(g),...g.players]) {
    if (teamProgress(g,p.team).won) {
      g.active=g.players.indexOf(p)
      g.phase='won'
      return true
    }
  }
  return false
}

function advance(g,skipped) {
  const cursor=g.resumeAfter??g.loanFrom??g.active
  const early=g.passTo
  g.passTo=g.resumeAfter=g.loanFrom=null
  if (early!=null && !g.players[early].finished && !g.players[early].playedEarly && !g.players[early].skip) {
    g.resumeAfter=cursor
    g.active=early
    current(g).playedEarly=true
    return
  }
  g.active=cursor
  for (;;) {
    g.active=(g.active+1)%g.players.length
    if (g.active===0) g.round++
    const p=current(g)
    if (p.finished) continue
    if (p.playedEarly) {
      delete p.playedEarly
      continue
    }
    if (!p.skip) return
    p.skip=false
    if (p.horizontal) p.horizontal--
    skipped.push(p.name)
  }
}

// A card must be settled before changing seats, even on a potential team win.
export function nextTurn(g,skipped=[],block=false,random=Math.random) {
  if (!['card','end'].includes(g.phase) || (g.challenge && !g.challenge.done)) return false
  if (block && !canUse(g,'shield')) return false
  age(g)
  if (g.penalty) {
    resolveRed(g,block,random)
    if (g.penalty) return true
  }
  g.challenge=null
  g.goldenCard=null
  delete g.legacyCard
  if (checkTeamVictory(g)) return true
  advance(g,skipped)
  const p=current(g)
  g.phase=SHOTS.includes(p.cell) && needsShots(p) ? 'shoot' : 'roll'
  Object.assign(g,{path:[],dice:[0,0],shots:[],modifier:0,aged:false,reason:'',
    changed:false,rerolled:false,doubles:false,rebound:false})
  return true
}
