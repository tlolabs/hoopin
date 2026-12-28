// Original court, used for geometry and reading pre-scaling saves. Match
// colors come from boardFor(). Row zero is the far baseline.
const rows = [
  '...O.F.....',
  '.S...O..OS.',
  '.R.O...R.O.',
  '..S..R..S..',
  '.O..OS.O...',
  '.O.R....O..',
  'O.O.....R.O',
  '....R.O..O.',
  '.O...O.R...',
  '...O....O..',
  '..R...O.R.O',
  'O.O..R..O..',
  '....OA.....',
]
export const COLS = rows[0].length
export const ROWS = rows.length
export const BOARD = Object.freeze([...rows.join('')].map(c => ({
  '.': 'yellow', R: 'red', O: 'orange', S: 'shot', A: 'start', F: 'finish',
})[c]))

// Each row adds one player's spaces [red, orange, orange]. Use existing
// card positions across both halves so no saved Golden Square changes color.
const additions = [
  [126,116,45], [58,93,19], [29,136,83], [112,89,25], [74,107,68],
  [23,51,123], [95,129,86], [38,66,102], [118,48,16], [81,76,31],
]
const layouts = []
const floor = BOARD.map(kind=>kind==='red' || kind==='orange' ? 'yellow' : kind)
for (const [red,first,second] of additions) {
  floor[red]='red'
  floor[first]=floor[second]='orange'
  layouts.push(Object.freeze(floor.slice()))
}

export function boardFor(count) {
  if (!Number.isInteger(count) || count<2 || count>layouts.length) throw new RangeError('Choose 2 to 10 players')
  return layouts[count-1]
}

export const START = BOARD.indexOf('start')
export const FINISH = BOARD.indexOf('finish')
export const SHOT = 4 * COLS + 5
export const SHOTS = [COLS+1,3*COLS+2,SHOT,3*COLS+8,COLS+9]
export const spotNames = ['Left corner','Left wing','Top of the key','Right wing','Right corner','Free throw','Half court']
export const TARGET = 4
export const col = cell => cell % COLS
export const row = cell => Math.floor(cell / COLS)

export function neighbor(cell, dx, dz) {
  const x = col(cell) + dx
  const z = row(cell) + dz
  if (![dx,dz].every(Number.isInteger) || Math.max(Math.abs(dx), Math.abs(dz)) !== 1 ||
    x < 0 || z < 0 || x >= COLS || z >= ROWS) return null
  return z * COLS + x
}

export function neighbors(cell) {
  const result = []
  for (let z = -1; z <= 1; ++z) {
    for (let x = -1; x <= 1; ++x) {
      const n = neighbor(cell, x, z)
      if (n != null) result.push(n)
    }
  }
  return result
}
