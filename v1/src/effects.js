import {BOARD, COLS, ROWS, START, TARGET, col, row} from './board.js'
import {occupied, relocate, rewind, sendToStart} from './occupancy.js'
import {goldenCards, MAX_HEAT} from './rewards.js'

export const redCards = [
  ['back', 'Traveling', 'Retrace your last three steps, even across turns. You won’t draw another card.'],
  ['start', 'Out of Bounds', 'Return to Start. Keep your colors and made shots.'],
  ['skip', 'Benched!', 'Sit out your next turn.'],
  ['horizontal', 'Defensive Slides', 'Move only left or right for the next two rounds.'],
  ['opponent', 'Ankle Breaker', 'An opponent chooses your moves for two turns. You still take your own shots.'],
  ['lowest', 'Three-Second Violation', 'Roll three dice next time. Move only the number on the lowest die.'],
  ['teleport', 'Backcourt Violation', 'Teleport to a random open space in the three rows nearest Start. Already there? Go straight to Start.'],
  ['waved', 'Basket Waved Off', 'Lose one made three. If you have none, your next made three won’t count.'],
  ['turnover', 'Turnover', 'An opponent gets your next roll as a bonus move. They still get their regular turn.'],
  ['foul', 'Foul Trouble', 'Roll doubles to get back in and move the full total. After three misses, play resumes on your next turn.'],
  ['press', 'Full-Court Press', 'For two turns, each step must move one row toward Start. Your turn stops at the baseline.'],
  ['technical', 'Technical Foul', 'Lose your completed orange goal. If unfinished, your next orange landing won’t count. You still play the challenge.'],
  ['flagrant', 'Flagrant Foul', 'Draw two different red penalties. Serve conflicting penalties one after the other.'],
  ['overturned', 'Overturned Call', 'Your red goal resets, including this landing. Land on red again to earn it back.'],
  ['pressure', 'Pressure Cooker', 'To win, sink two consecutive threes in one regular shooting turn, even if you already met your shooting goal.'],
  ['loose', 'Loose Ball!', 'On your next movement turn, each step you choose sends you in a random legal direction.'],
  ['glass', 'Off the Glass!', 'Make a three off the backboard on a regular shooting turn to qualify. It counts toward your shooting goal.'],
  ['sprints', 'Sideline Sprints', 'End a turn on each sideline, in either order. Crossing a sideline doesn’t count. Play each card as usual.'],
  ['ankle', 'Sprained Ankle', 'Use one die for all remaining normal rolls. Special dice penalties still apply.'],
  ['ejected', 'Ejected!', 'Return to Start and lose all made threes and color credits. You’re back in on your next turn.'],
  ['overtime', 'Double Overtime', 'Double a random goal. Keep your progress. Each color and your shooting target can double only once.'],
].map(([id, name, description]) => ({id, name, description}))

export const powerNames = {
  shield:'Red Penalty Shield', reroll:'Saved Reroll', stop:'Early Stop',
  change:'Change a Die', rebound:'Offensive Rebound', bank:'Move Bank', mvp:'MVP Wild Card',
  ...Object.fromEntries(goldenCards.filter(card=>!card.instant).map(card=>[card.id,card.name])),
}

export function givePower(p, id) {
  if (!Object.hasOwn(powerNames, id)) return false
  p.powers[id]++
  return true
}

export function usePower(p, id) {
  if (!Object.hasOwn(powerNames, id) || !p.powers[id]) return false
  p.powers[id]--
  return true
}

export function penaltyDefaults() {
  return {
    trail:[], redCount:0, orangeCount:0, doubled:[],
    skip:false, horizontal:0, opponentTurns:0, lowest:false,
    waved:false, turnover:false, foul:0, press:0, technical:false,
    pressure:false, loose:false, glass:false, sprints:0, sprained:false,
    bonus:0, heat:0, goldenTouch:false, powers:Object.fromEntries(Object.keys(powerNames).map(id => [id,0])),
  }
}

const goalNames = {orange:'Orange', red:'Red', makes:'Three-pointers'}
export function goals(p) {
  const doubled = p.doubled ?? []
  return {
    orange:doubled.includes('orange') ? 2 : 1,
    red:doubled.includes('red') ? 2 : 1,
    makes:doubled.includes('makes') ? 2 * TARGET : TARGET,
  }
}

// Older matches tracked a single landing as a boolean.
export const colorCount = (p,color) => Math.max(p[color+'Count'] ?? 0, p[color] ? 1 : 0)
export const needsShots = p => p.makes < goals(p).makes || !!(p.pressure || p.glass)
export function unlocked(p) {
  const target = goals(p)
  return !p.sprints && !needsShots(p) &&
    colorCount(p,'red') >= target.red && colorCount(p,'orange') >= target.orange
}

function setColor(p, color, count) {
  p[color+'Count'] = count
  p[color] = count > 0
}

export function creditColor(p, color, landing=true) {
  if (color !== 'orange' && color !== 'red') return false
  if (landing && color === 'orange' && p.technical) {
    p.technical = false
    return false
  }
  const count = colorCount(p,color)
  if (count >= goals(p)[color]) return false
  setColor(p, color, count + 1)
  return true
}

export function creditBasket(p) {
  if (p.waved) {
    p.waved = false
    return false
  }
  if (p.makes >= goals(p).makes) return false
  p.makes++
  return true
}

// Only regular three-point attempts can complete the two shot-specific tasks.
// The last two attempts can include an Offensive Rebound.
export function recordShot(p, result, shots) {
  if (!result.made) return false
  const waved = p.waved
  creditBasket(p)
  if (waved) {
    shots[shots.length-1] = false
    return false
  }
  if (p.goldenTouch) {
    creditBasket(p)
    p.goldenTouch=false
  }
  if (result.banked) p.glass = false
  if (shots.at(-2)) p.pressure = false
  return true
}

// Bits 1 and 2 denote the sidelines still owed. Called only on a normal stop.
export function touchSideline(p, cell) {
  if (!p.sprints) return
  if (col(cell) === 0) p.sprints &= ~1
  if (col(cell) === COLS-1) p.sprints &= ~2
}

// A Coach’s Challenge can cancel only a pending effect. Lost credits and
// completed moves are final. Each doubled target is a separate penalty.
const pending = {
  skip:'skip', horizontal:'horizontal', opponent:'opponentTurns', lowest:'lowest',
  waved:'waved', turnover:'turnover', foul:'foul', press:'press', technical:'technical',
  pressure:'pressure', loose:'loose', glass:'glass', sprints:'sprints', ankle:'sprained',
}
export function activePenalties(p) {
  const list = redCards.filter(({id}) => pending[id] && p[pending[id]]).map(({id,name}) => ({id,name}))
  for (const key of p.doubled) {
    list.push({id:'overtime:'+key, name:'Double Overtime · '+goalNames[key]})
  }
  return list
}

export function clearPenalty(p, id) {
  if (Object.hasOwn(pending,id)) {
    const field = pending[id]
    if (!p[field]) return false
    p[field] = typeof p[field] === 'boolean' ? false : 0
    return true
  }
  const key = p.doubled.find(key => id === 'overtime:'+key)
  if (!key) return false
  p.doubled.splice(p.doubled.indexOf(key),1)
  if (key === 'makes') p.makes = Math.min(p.makes, TARGET)
  else setColor(p, key, Math.min(colorCount(p,key),1))
  return true
}

const pick = (options, random) => options[Math.floor(random() * options.length)]
function teleport(g, p, random) {
  if (row(p.cell) < ROWS-3) {
    const options = []
    for (let c = (ROWS-3)*COLS; c < BOARD.length; c++) {
      if (c !== START && !occupied(g,c,p)) options.push(c)
    }
    if (options.length && relocate(g,p,pick(options,random))) return 'Teleported to the backcourt.'
  }
  sendToStart(g,p)
  return 'Returned to Start.'
}

export function applyRed(g, id, random = Math.random) {
  const p = g.players[g.active]
  switch (id) {
    case 'back': {
      const n = rewind(g,p,3)
      return n ? 'Retraced '+n+(n===1?' step.':' steps.') : 'No steps available to retrace.'
    }
    case 'start':
      sendToStart(g,p)
      return 'Returned to Start with all goals intact.'
    case 'skip':
      p.skip = true
      return 'You’ll miss your next turn.'
    case 'horizontal':
      p.horizontal = 2
      return 'Left or right only for two rounds.'
    case 'opponent':
      p.opponentTurns = 2
      return 'Another player picks your moves for two turns.'
    case 'lowest':
      p.lowest = true
      return 'Only the lowest of three dice counts next roll.'
    case 'teleport':
      return teleport(g,p,random)
    case 'waved':
      if (p.makes) {
        p.makes--
        return 'One three-pointer removed.'
      }
      p.waved = true
      return 'Your next made three won’t count.'
    case 'turnover':
      p.turnover = true
      return 'Another player gets your next roll.'
    case 'foul':
      p.foul = 3
      return 'Roll doubles to get off the bench.'
    case 'press':
      p.press = 2
      return 'Move toward Start for two turns.'
    case 'technical':
      if (colorCount(p,'orange') >= goals(p).orange) {
        setColor(p, 'orange', 0)
        return 'Your orange goal has been reset.'
      }
      p.technical = true
      return 'Your next orange landing won’t count toward your goal.'
    case 'flagrant':
      // The turn engine presents each of the two cards separately.
      return 'Two more red penalties coming up.'
    case 'overturned':
      setColor(p, 'red', 0)
      return 'Your red goal has been reset.'
    case 'pressure':
      p.pressure = true
      return 'Make two threes in a row in one turn to qualify.'
    case 'loose':
      p.loose = true
      return 'Your steps will be random next turn.'
    case 'glass':
      p.glass = true
      return 'Make a bank shot to qualify.'
    case 'sprints':
      p.sprints = 3
      return 'Stop on both sidelines to qualify.'
    case 'ankle':
      p.sprained = true
      return 'One die for each normal roll.'
    case 'ejected':
      sendToStart(g,p)
      setColor(p,'red',0)
      setColor(p,'orange',0)
      p.makes = 0
      return 'Back at Start with no colors or baskets.'
    case 'overtime': {
      const options = Object.keys(goalNames).filter(key => !p.doubled.includes(key))
      if (!options.length) return 'All three goals are already doubled.'
      const key = pick(options,random)
      p.doubled.push(key)
      return goalNames[key]+' doubled. Your new target is '+goals(p)[key]+'.'
    }
    default:
      throw new RangeError('Unknown red penalty')
  }
}

export function validEffects(p) {
  const count = (n,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max
  if (!Array.isArray(p.doubled) || p.doubled.length > 3 || new Set(p.doubled).size !== p.doubled.length ||
      p.doubled.some(key => typeof key !== 'string' || !Object.hasOwn(goalNames,key))) return false
  const target = goals(p)
  return count(p.redCount,target.red) && count(p.orangeCount,target.orange) &&
    count(p.makes,target.makes) && count(p.foul,3) && count(p.sprints,3) &&
    count(p.press,2) && count(p.opponentTurns,2) && count(p.horizontal,2) &&
    [p.skip,p.lowest,p.waved,p.turnover,p.technical,p.pressure,p.loose,p.glass,p.sprained].every(v => typeof v === 'boolean') &&
    count(p.heat,MAX_HEAT) && typeof p.goldenTouch==='boolean' &&
    Number.isSafeInteger(p.bonus) && !!p.powers && Object.keys(p.powers).length === Object.keys(powerNames).length &&
    Object.keys(powerNames).every(key => count(p.powers[key]))
}
