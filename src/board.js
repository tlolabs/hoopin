// Row zero is the far baseline. The sideline lanes keep the arc playable
// even when every shooting station is occupied.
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
  '..R...O...O',
  'O.O..R..O..',
  '....OA.....',
]
export const COLS = rows[0].length
export const ROWS = rows.length
export const BOARD = [...rows.join('')].map(c => ({
  '.': 'yellow', R: 'red', O: 'orange', S: 'shot', A: 'start', F: 'finish',
})[c])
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
