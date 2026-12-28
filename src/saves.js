import { BOARD, boardFor, COLS, SHOTS, FINISH, neighbors, row } from './board.js'
import { onCourt, separateLegacy } from './occupancy.js'
import { redCards, validEffects, penaltyDefaults, unlocked, needsShots } from './effects.js'
import { startChallenge, orangeCards, validChallenge } from './orange.js'
import { goldenCards, GOLDEN_COUNT, MAX_HEAT, initialGolden } from './rewards.js'
import { SAVE_VERSION, newGame, validTeams, remaining, current, teamProgress, legalMoves } from './game.js'

const cell=c=>Number.isInteger(c) && !!BOARD[c]
const validPath=path=>Array.isArray(path) && path.every((n,i)=>cell(n) && (!i || neighbors(path[i-1]).includes(n)))
const red=id=>redCards.some(card=>card.id===id)
const legacyBoard=[
  '..O.F....','R...O..O.','..O...R..','.O..R...O','...OS.O..','O.R....O.',
  '.O.....R.','...R.O..O','O...O.R..','..O....O.','.R...O...','.O..R..O.','...OA....',
].join('')

// Old secret prompts logged a numeric Ready before each choice. Keep only
// committed picks. A later pick proves the previous round was already left.
function migratePicks(g) {
  const c=g.challenge
  if(!c || c.done || c.privacyVersion || ![13,21,24,37].includes(c.id) || !Array.isArray(c.answers)) return g
  const start=c.id===13?0:1
  if(c.answers.length<=start) return g
  const answers=c.answers.slice(0,start)
  for(let i=start;i<c.answers.length;i+=2) {
    if(c.answers[i]!==0) return null
    if(i+1===c.answers.length) break
    if(i>start && (c.id===21 || c.id===37) && (i-start)%4===0) answers.push('reveal','continue')
    answers.push(c.answers[i+1])
  }
  return {...g,challenge:{...c,answers,privacyVersion:1,played:answers.length>0}}
}

export function migrate(old,random=Math.random) {
  if (old?.version===SAVE_VERSION) return migratePicks(old)
  if (!Array.isArray(old?.players) || old.players.length<2 || old.players.length>10) return old
  if (old.version===3 || old.version===4) {
    const previous=migratePicks(old)
    if (!previous) return null
    const g=old.version===3 ? scaleCourt(previous) : {...previous,version:SAVE_VERSION}
    if (!isMatch(g)) return null
    // Older games appended a replacement after each draw. Count the cards
    // we can still identify, including active Touch and a pending On Fire.
    // Used powers and earlier instant draws left no separate history.
    let claimed=Number(g.goldenCard==='fire')
    for (const p of g.players) {
      if (p.goldenTouch) claimed++
      for (const card of goldenCards) if (!card.instant) claimed+=p.powers[card.id]
    }
    g.golden=g.golden.slice(0,Math.max(0,GOLDEN_COUNT-claimed))
    return g
  }
  if (old.version!=null && old.version!==2) return old
  const previous=old.version===2 ? migratePicks(old) : widen(old,random)
  if (!previous) return null
  const g={...previous,spent:[],goldenCard:null}
  g.players=previous.players.map(p=>({...p,heat:0,goldenTouch:false,powers:{...penaltyDefaults().powers,...p.powers}}))
  // Old games don't record past landings. Only the draw still on screen
  // is known. Its recipient may already have been moved by a card.
  if (g.phase==='card' || (g.phase==='shoot' && g.challenge)) {
    const landing=g.path.at(-1) ?? current(g).cell
    if (['red','orange','yellow'].includes(BOARD[landing])) g.spent.push(landing)
    // The tenth red replaced a yellow square in the eleven-column game.
    const oldColor=g.legacyCard ?? (landing===10*COLS+8?'yellow':BOARD[landing])
    if (!g.penalty && !g.challenge && oldColor==='yellow') {
      current(g).heat=1
      // The old yellow prompt could be the last required sideline stop.
      g.phase=g.teamCount && teamProgress(g).won ? 'won' : 'end'
      g.reason='+1 Heat · 1/5'
      delete g.legacyCard
    }
  }
  g.golden=initialGolden(g,random)
  return scaleCourt(g)
}

// Scaling only turns excess card spaces yellow, so existing golden and
// spent positions are still valid. Keep a pending draw on its old color.
function scaleCourt(old) {
  const g={...old,version:SAVE_VERSION}
  if (!g.legacyCard && (g.penalty || g.challenge)) {
    const landing=g.path.at(-1) ?? current(g).cell
    if (BOARD[landing]!==boardFor(g.players.length)[landing]) g.legacyCard=BOARD[landing]
  }
  return g
}

// Translate old 9-column coordinates before restoring the match. Keep the
// original red draw, roster and goals. Older oranges had no digital draw.
function widen(old,random) {
  const map=c=>Number.isInteger(c) && c>=0 && c<117 ? Math.floor(c/9)*COLS+c%9+1 : -1
  const g={...newGame(old.players.length,0,undefined,()=>0),...old}
  g.path=old.path.map(map)
  g.players=old.players.map((p,i)=>({
    ...penaltyDefaults(), team:0, finished:old.phase==='won' && old.active===i,
    redCount:Number(p.red), orangeCount:Number(p.orange), ...p, cell:map(p.cell),
    trail:p.trail?.map(map) ?? (i===old.active ? g.path.slice(0,-1) : []),
  }))
  const p=current(g)
  if (g.phase==='card') {
    // The card belongs to the old landing even if this tile now has
    // a new color. Preserve the position and the real trail for Traveling.
    const kind={R:'red',O:'orange','.':'yellow'}[legacyBoard[old.players[g.active].cell]]
    if (kind!==BOARD[p.cell]) g.legacyCard=kind
    if (kind==='red') g.penalty??=redCards[Math.floor(random()*redCards.length)].id
    if (kind==='orange') startChallenge(g,1+Math.floor(random()*orangeCards.length),random)
  }
  separateLegacy(g)
  if (g.phase==='move' && !legalMoves(g).length) {
    g.phase='end'
    g.reason='All neighboring spaces are occupied.'
  }
  return g
}

export function isMatch(g) {
  if (!g || g.version!==SAVE_VERSION || !Array.isArray(g.players) || g.players.length<2 || g.players.length>10 ||
      !validTeams(g.players,g.teamCount??0) || !Number.isInteger(g.active) || !current(g) ||
      !Number.isSafeInteger(g.round) || g.round<1 || !['roll','move','shoot','card','end','won'].includes(g.phase)) return false
  const p=current(g)
  const board=boardFor(g.players.length)
  if (!Array.isArray(g.spent) || g.spent.some(n=>!cell(n) || !['yellow','red','orange'].includes(board[n])) ||
      !Array.isArray(g.golden) || g.golden.length>GOLDEN_COUNT || g.golden.some(n=>!cell(n) || board[n]!=='yellow') ||
      new Set([...g.spent,...g.golden]).size!==g.spent.length+g.golden.length) return false
  const used=new Set()
  for (const q of g.players) {
    if (!q || !cell(q.cell) || !validEffects(q) || typeof q.orange!=='boolean' || typeof q.red!=='boolean' ||
        typeof q.name!=='string' || q.name.length>14 || !Array.isArray(q.trail) ||
        !validPath([...q.trail,q.cell]) || (q.finished!==undefined && typeof q.finished!=='boolean') ||
        (q.finished && (!unlocked(q) || q.cell!==FINISH || (!g.teamCount && g.phase!=='won')))) return false
    if (onCourt(q)) {
      if (used.has(q.cell)) return false
      used.add(q.cell)
    }
  }
  if (p.finished && !['end','won'].includes(g.phase)) return false
  if (![g.passTo,g.resumeAfter,g.loanFrom].every(i=>i===null || (Number.isInteger(i) && !!g.players[i]))) return false
  if (!Number.isSafeInteger(g.modifier) || !validPath(g.path) ||
      !Array.isArray(g.dice) || ![1,2,3].includes(g.dice.length) ||
      !g.dice.every(n=>Number.isInteger(n) && n>=0 && n<=6) ||
      !Array.isArray(g.shots) || g.shots.length>(g.rebound?3:2) ||
      !g.shots.every(m=>typeof m==='boolean')) return false
  if (g.dice.length===3 && (!g.dice.every(Boolean) || !g.path.length || remaining(g)<0)) return false
  if (!Array.isArray(g.followUps) || g.followUps.length>1 || !g.followUps.every(red) ||
      (g.followUps.length && (!g.penalty || g.followUps.includes(g.penalty)))) return false
  if (g.legacyCard && (!['yellow','orange','red'].includes(g.legacyCard) || !['card','shoot'].includes(g.phase))) return false
  if (g.penalty && (!red(g.penalty) || g.phase!=='card' || g.challenge)) return false
  if (g.goldenCard!==null) {
    const card=goldenCards.find(item=>item.id===g.goldenCard)
    if (!card || g.phase!=='card' || g.penalty || g.challenge || g.legacyCard || !g.spent.includes(p.cell) ||
        board[p.cell]!=='yellow' || (card.instant ? p.heat!==MAX_HEAT : !p.powers[card.id])) return false
  }
  if (g.challenge && (!['card','shoot'].includes(g.phase) || !validChallenge(g))) return false
  // A final card can qualify two teams. The won phase below checks the
  // team selected by the turn engine, even when another team qualifies.
  if (g.teamCount && g.phase!=='won' && g.phase!=='card' && !g.challenge) {
    for (let i=1;i<=g.teamCount;i++) {
      if (teamProgress(g,i).won) return false
    }
  }
  switch (g.phase) {
    case 'roll': return !g.path.length && g.dice.length===2 && !g.dice.some(Boolean)
    case 'move': return g.path.at(-1)===p.cell && remaining(g)>0 && g.dice.every(Boolean) &&
      !g.shots.length && !!legalMoves(g).length && (!p.horizontal || g.path.every(c=>row(c)===row(p.cell)))
    case 'shoot': return g.challenge ? !!g.challenge.shot && !g.challenge.done :
      SHOTS.includes(p.cell) && g.shots.length<(g.rebound?3:2) && needsShots(p)
    case 'card': {
      const kind=g.legacyCard??board[p.cell]
      return !!g.challenge || (g.penalty ? g.aged || kind==='red' : !!g.goldenCard)
    }
    case 'won': return g.teamCount ? teamProgress(g).won : p.cell===FINISH && unlocked(p)
    default: return true
  }
}
