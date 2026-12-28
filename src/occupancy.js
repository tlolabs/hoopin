import { BOARD, START, SHOTS, FINISH, col, row } from './board.js'

// A stopped piece at Start is in the off-court queue. Only the active
// entrant is shown at the gate. Finishers free the finish line immediately.
export const onCourt = p => !p.finished && p.cell !== START
export const occupied = (g,cell,except) =>
  g.players.some(q => q!==except && onCourt(q) && q.cell===cell)

export function relocate(g,p,cell) {
  if (!BOARD[cell] || occupied(g,cell,p)) return false
  p.cell=cell
  p.trail=[]
  return true
}
export function sendToStart(g,p) {
  relocate(g,p,START)
}

export function swap(g,p,q) {
  if (p===q || p.finished || q.finished) return false
  const from=p.cell
  p.cell=q.cell
  q.cell=from
  p.trail=[]
  q.trail=[]
  return true
}

// Retracing never jumps over another piece, turns a corner off the
// recorded path, or triggers a second landing.
function available(g,p,n) {
  let count=0
  while (count<n && count<p.trail.length && !occupied(g,p.trail.at(-1-count),p)) count++
  return count
}
export const canRewind = (g,p,n) => available(g,p,n)===n
export function rewind(g,p,n) {
  const count=available(g,p,n)
  if (count) {
    p.cell=p.trail.at(-count)
    p.trail.length-=count
  }
  return count
}

// Legacy games allowed stacking. Keep the acting player's position,
// then use the closest open shooting station or neighboring court tile.
export function separateLegacy(g) {
  const used=new Set(), extras=[]
  for (const p of [g.players[g.active], ...g.players.filter((_,i)=>i!==g.active)]) {
    if (!onCourt(p)) continue
    if (used.has(p.cell)) extras.push(p)
    else used.add(p.cell)
  }
  const floor=BOARD.map((_,i)=>i).filter(n=>n!==START && n!==FINISH && !SHOTS.includes(n))
  for (const p of extras) {
    const distance=n=>Math.abs(row(n)-row(p.cell))+Math.abs(col(n)-col(p.cell))
    const open=xs=>xs.filter(n=>!used.has(n)).sort((a,b)=>distance(a)-distance(b))[0]
    p.cell=(SHOTS.includes(p.cell)?open(SHOTS):null) ?? open(floor)
    p.trail=[]
    used.add(p.cell)
  }
}
