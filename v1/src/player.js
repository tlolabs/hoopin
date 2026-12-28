import { SKINS, HAIR_COLORS, COLORS, defaultLook } from './looks.js'

const INK = '#100f25'

function paint(ctx, fill, width = 0, stroke = INK) {
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (width) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke()
  }
}

function oval(ctx, x, y, rx, ry, fill, width, stroke) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  paint(ctx, fill, width, stroke)
}

// Each segment after the first point is a line, quadratic or cubic Bézier.
function path(ctx, points, fill, width, stroke) {
  ctx.beginPath()
  ctx.moveTo(...points[0])
  for (let i = 1; i < points.length; i++) {
    const p = points[i]
    if (p.length === 2) ctx.lineTo(...p)
    else if (p.length === 4) ctx.quadraticCurveTo(...p)
    else ctx.bezierCurveTo(...p)
  }
  if (fill) ctx.closePath()
  paint(ctx, fill, width, stroke)
}

function lit(ctx, x, y, radius, ...colors) {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius)
  colors.forEach((c, i) => grad.addColorStop(i / (colors.length - 1), c))
  return grad
}

export function drawBall(ctx, x, y, radius, angle = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(radius / 15, radius / 15)
  ctx.lineJoin = ctx.lineCap = 'round'
  oval(ctx, 0, 0, 14, 14, lit(ctx, -5, -7, 23, '#ffd16d', '#ff9327', '#ff5b12', '#9b2616'))
  ctx.save()
  ctx.clip()
  ctx.rotate(angle - 0.37)
  const seam = points => path(ctx, points, null, 1.55, '#39172a')
  seam([[-15, 1], [-8, -3, 7, -3, 15, 1]])
  seam([[0, -15], [-5, -9, -5, 9, 0, 15]])
  seam([[9, -12], [0, -7, 0, 7, 9, 12]])
  seam([[-11, -10], [-6, -6, -6, 6, -11, 10]])
  ctx.restore()
  path(ctx, [[-10, -7], [-8, -11, -4, -11.5]], null, 1.5, '#fff2b8')
  oval(ctx, 0, 0, 14, 14, null, 2)
  ctx.restore()
}

// The gallery and the player wear exactly the same shoes. Art is authored in a
// 100 × 60 box with its toe to the right and the tread against the bottom.
function sneaker(ctx, x, y, width, style, color) {
  ctx.save()
  ctx.translate(x - width / 2, y - width * 0.3)
  ctx.scale(width / 100, width / 100)
  ctx.lineJoin = ctx.lineCap = 'round'
  const leather = lit(ctx, 31, 17, 57, '#ffffff', color, color, '#141a41')
  const white = lit(ctx, 61, 11, 49, '#fff', '#f3faff', '#acb8d8')
  const line = (points, size, shade) => path(ctx, points, null, size, shade)
  const panel = (points, fill) => path(ctx, points, fill, 4.4)
  let laceX = 50
  let laceY = 20
  if (style === 'high') {
    panel([[6, 46], [5, 8], [8, 1, 16, 4], [31, 10, 42, 4], [49, 4, 50, 12],
      [58, 28, 80, 30], [93, 30, 96, 43], [81, 52], [13, 52]], leather)
    path(ctx, [[10, 23], [38, 22], [52, 42], [10, 44]], white)
    line([[9, 14], [21, 18, 45, 13]], 10, INK)
    line([[9, 14], [21, 18, 42, 13]], 5, '#fff')
    oval(ctx, 24, 33, 8, 8, color, 2)
    path(ctx, [[19, 32], [28, 28], [25, 37]], '#fff')
    laceX = 46
  } else if (style === 'speed') {
    panel([[6, 43], [4, 18], [22, 34, 39, 25], [47, 18, 51, 20],
      [76, 34, 89, 33], [96, 35, 96, 42], [75, 51], [12, 52]], leather)
    path(ctx, [[7, 28], [38, 38, 76, 34], [60, 42], [28, 41], [8, 36]], '#fff')
    line([[12, 43], [53, 47, 84, 38]], 4, INK)
    laceX = 49
    laceY = 26
  } else if (style === 'retro') {
    panel([[5, 45], [5, 24], [7, 9, 19, 14], [28, 21, 41, 13], [47, 8, 54, 15],
      [59, 27, 79, 28], [95, 26, 96, 44], [75, 53], [9, 50]], '#fff4db')
    path(ctx, [[7, 42], [7, 23], [16, 15, 24, 28], [27, 44]], leather)
    for (const i of [0, 12]) line([[33 + i, 43], [44 + i, 22]], 7, color)
    path(ctx, [[56, 44], [66, 30, 81, 30], [94, 31, 94, 43]], color)
    laceX = 52
    laceY = 18
  } else {
    panel([[6, 46], [5, 20], [7, 10, 19, 15], [36, 24, 46, 13], [53, 11, 58, 22],
      [70, 29, 83, 29], [94, 31, 96, 44], [80, 52], [11, 50]], leather)
    path(ctx, [[7, 24], [16, 24, 20, 34], [25, 45], [7, 44]], white)
    path(ctx, [[61, 44], [70, 29, 83, 31], [92, 32, 94, 43]], white)
    path(ctx, [[23, 38], [35, 25], [36, 32], [54, 29], [30, 43], [32, 37]], '#fff')
  }
  for (let i = 0; i < 3; i++) {
    const lx = laceX + i * 6
    const ly = laceY + i * 3
    line([[lx, ly + 5], [lx + 4, ly - 1]], 4.8, '#15204899')
    line([[lx, ly + 4], [lx + 4, ly - 2]], 3, '#fff')
  }
  panel([[5, 43], [37, 46, 77, 46, 95, 39], [97, 48, 90, 52],
    [76, 59, 14, 57], [3, 57, 5, 43]], style === 'retro' ? '#ffc37b' : white)
  line([[10, 50], [32, 52]], 3.5, color)
  line([[71, 50], [87, 47]], 2.6, INK)
  ctx.restore()
}

export function drawSneaker(ctx, x, y, width, look = defaultLook()) {
  sneaker(ctx, x, y, width, look.shoes, COLORS[look.shoeColor])
}

function uniform(ctx, color, number, skin, style, shoeColor) {
  // Center each collar under the ankle. Speed's opening is closer to the heel.
  const shoeX = style === 'speed' ? 17.5 : 16.5
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side, 1)
    path(ctx, [[5, 78], [16, 77], [14.5, 89], [8, 89]], skin.shadow, 2)
    if (style !== 'high') {
      path(ctx, [[7, 86.5], [11, 87.5, 15.5, 86], [14.5, 93], [8, 93]], '#f4fdff', 1.5)
    }
    sneaker(ctx, shoeX, 92.8, 24, style, shoeColor)
    ctx.restore()
  }
  const fabric = lit(ctx, -4, 67, 24, '#eefaff', color, color, '#172453')
  path(ctx, [[-14, 69], [14, 69], [19, 81], [14, 84, 4, 84],
    [0, 79], [-3, 84], [-13, 84, -19, 81]], fabric, 2.4)
  path(ctx, [[-16, 79], [-12, 81, -6, 81]], null, 1.6, '#fff')
  path(ctx, [[6, 81], [12, 81, 16, 79]], null, 1.6, '#fff')
  path(ctx, [[-15, 55], [-9, 51, 11, 51, 15, 55], [12, 65, 15, 72],
    [2, 76, -15, 72], [-12, 65, -15, 55]], lit(ctx, -3, 65, 20, color, color, '#1a2255'), 2.3)
  path(ctx, [[-8, 55], [2, 63, 10, 55]], null, 2.2, '#fff')
  path(ctx, [[-11, 57], [-8, 63, -11, 70]], null, 2.4, '#c1e5ff')
  path(ctx, [[12, 56], [10, 64, 12, 70]], null, 1.6, '#fff')
  ctx.font = '900 14px "Arial Black", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.strokeStyle = '#112453'
  ctx.lineWidth = 2.4
  ctx.strokeText(String(number), 1, 71, 16)
  ctx.fillStyle = '#fff'
  ctx.fillText(String(number), 1, 71, 16)
}

const curls = [
  [-22, 25, 7], [-24, 18, 7], [-19, 12, 8], [-11, 9, 7],
  [-3, 10, 9], [5, 8, 6], [11, 11, 8], [18, 13, 7], [22, 17, 6],
  [20, 21, 7], [-13, 18, 8], [-4, 19, 8], [6, 18, 9], [13, 20, 6],
]

function backHair(ctx, style, hair, color) {
  if (style === 'ponytail') {
    path(ctx, [[-16, 15], [-26, -2, -42, 2, -43, 25], [-44, 33, -48, 35],
      [-41, 38, -36, 32], [-36, 36, -39, 39], [-18, 35, -29, 19, -16, 15]],
    lit(ctx, -34, 12, 22, hair.shine, hair.base, hair.shadow, hair.deep), 2.3)
    path(ctx, [[-39, 24], [-36, 8, -26, 14]], null, 1.8, hair.shine)
    oval(ctx, -23, 14, 4, 7, color, 1.7)
  } else if (style === 'braids') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const x = side * (25 + Math.sin(i * 0.45) * 6 + (i % 2))
        const y = 23 + 4.5 * i
        oval(ctx, x, y, 5, 4.7, lit(ctx, x - 1, y - 2, 6, hair.shine, hair.base, hair.deep), 1.4)
      }
      oval(ctx, side * 26, 55, 3, 4, hair.base, 1.5)
      oval(ctx, side * 27, 52, 4, 2.5, color, 1.1)
    }
  }
}

function frontHair(ctx, style, hair, color) {
  const cap = lit(ctx, -9, 7, 34, hair.shine, hair.base, hair.shadow, hair.deep)
  const streak = points => path(ctx, points, null, 1.6, hair.shine)
  if (style === 'fade') {
    path(ctx, [[-27, 29], [-27, 9, -21, 5, -3, 5], [20, 3, 25, 8, 26, 24]], cap, 2.5)
    path(ctx, [[-27, 29], [-25, 13, -17, 12], [-5, 11, 20, 9, 24, 15],
      [26, 25]], lit(ctx, -21, 24, 22, hair.shine, hair.shadow, hair.deep))
    streak([[-24, 21], [-18, 15, -11, 16]])
    streak([[-16, 9], [-10, 7, -2, 8]])
  } else if (style === 'curls') {
    oval(ctx, -1, 21, 28, 15, hair.deep)
    for (const [x, y, r] of curls) oval(ctx, x, y, r + 1, r + 1, INK)
    for (const [x, y, r] of curls) {
      oval(ctx, x, y, r - 0.6, r - 0.6, lit(ctx, x - 2, y - 3, r, hair.shine, hair.base, hair.deep))
    }
  } else if (style === 'swoop') {
    path(ctx, [[-27, 29], [-31, 13, -22, 5, -8, 6], [-11, 3, -16, 3],
      [-1, -2, 10, 14, 25, 2], [25, 8, 21, 11], [27, 11, 30, 7],
      [32, 17, 27, 23, 22, 25]], cap, 2.4)
    streak([[-23, 18], [-15, 3, -4, 19, 15, 12]])
    streak([[-20, 21], [-15, 15, -11, 18, -6, 17]])
    path(ctx, [[-3, 16], [12, 21, 23, 13]], null, 1.4, hair.shadow)
  } else if (style === 'braids') {
    oval(ctx, 0, 19, 27, 15, hair.deep, 2.3)
    for (let i = -3; i <= 3; i++) {
      const x = 2 + 7.8 * i
      const y = 5 + i * i
      const ridge = [[x, 24], [x, y, x * 0.68, y]]
      path(ctx, ridge, null, 8.7, hair.deep)
      path(ctx, ridge, null, 6.2, hair.base)
      streak([[x, y + 7], [x - 1, y + 2, x * 0.68, y]])
    }
  } else {
    if (style === 'puffs') {
      for (const side of [-1, 1]) {
        const cx = 25 * side
        oval(ctx, cx, 13, 12, 12, lit(ctx, cx - 3, 8, 16, hair.shine, hair.base, hair.deep), 2)
        streak([[cx - 8, 12], [cx - 7, 5, cx, 5]])
        oval(ctx, 20 * side, 19, 4, 6, color, 1.4)
      }
    }
    path(ctx, [[-27, 30], [-30, 2, -3, 1, 2, 6], [13, 1, 28, 10, 26, 24]], cap, 2.2)
    streak([[-20, 20], [-6, 20, 0, 10]])
    streak([[6, 10], [11, 17, 20, 16]])
    path(ctx, [[-24, 21], [-9, 22, 1, 14, 3, 9], [6, 17, 19, 20, 24, 18]], null, 1.3, hair.shadow)
  }
  const band = [[-29, 25], [-16, 19, 12, 17, 27, 21], [28, 30],
    [14, 27, -13, 28, -28, 35]]
  path(ctx, band, lit(ctx, 7, 20, 36, '#9defff', color, color, '#25286d'), 2)
  path(ctx, [[-27, 28], [-14, 23, 13, 21, 25, 24]], null, 1.8, '#fcffff')
}

function head(ctx, color, skin, hair, look) {
  const girl = look.gender === 'girl'
  oval(ctx, 24, 37, 5, 6, skin.shadow, 2.4)
  const face = lit(ctx, 3, 34, 28, skin.shine, skin.base, skin.shadow, skin.deep)
  const jaw = girl ? [[26, 48, 14, 57, 4, 57], [-6, 57, -21, 51, -24, 43]]
    : [[27, 51, 17, 57, 4, 57], [-13, 57, -24, 51, -24, 43]]
  path(ctx, [[-26, 30], [-27, 12, 26, 9, 26, 31], [27, 40], ...jaw], face, 2.6)
  oval(ctx, -24, 39, 6.5, 6.8, skin.base, 2.2)
  path(ctx, [[-27, 39], [-26, 35, -23, 39]], null, 2, skin.shadow)
  frontHair(ctx, look.hair, hair, color)

  for (const x of [-6, 16]) {
    const left = x < 0
    const sign = left ? -1 : 1
    const radius = (left ? 4.4 : 3.9) + (girl ? 1 : 0)
    if (girl) {
      path(ctx, [[x - sign * 3, 32.5], [x + sign, 29, x + sign * 5, 33]], null, 1.5, hair.deep)
    } else {
      path(ctx, [[x - sign * 4, 33.8], [x, 31, x + sign * 4, 33]], null, 2.5, hair.deep)
    }
    oval(ctx, x, 40.5, radius, 5.8, '#fff9e9')
    oval(ctx, x + 0.9, 40.6, radius - 0.6, 5.4, lit(ctx, x, 44, 6, '#6a372a', INK, INK))
    oval(ctx, x, 38.5, 1.35, 1.55, '#fff')
    if (girl) {
      path(ctx, [[x - sign * 2, 36], [x + sign, 33, x + sign * 4, 36],
        [x + sign * 7, 35], [x + sign * 4, 40]], INK, 0.9)
      oval(ctx, x + 2, 42, 0.95, 0.95, '#fff')
      oval(ctx, x + sign * 6, 46, 4.5, 2.4, '#ff69659c')
      oval(ctx, x + sign * 6, 45.6, 1.25, 0.65, '#ffcdaf')
    } else oval(ctx, x + (left ? -7 : 5), 46, 3.8, 2, '#ff765268')
  }
  path(ctx, [[4, 44], [6, 45.5, 8, 43]], null, 1.6, skin.shadow)
  path(ctx, [[-2, 48], [5, 50, 12, 47], [9, 54, 2, 55, -2, 48]], '#541d2c', 1.4, '#45172a')
  path(ctx, [[-1, 48], [5, 49.5, 11, 47.4], [7, 52, 2, 51.5, -1, 48]], '#fff')
}

/** A 100-unit figure, anchored at the soles of its sneakers. */
export function drawPlayer(ctx, x, y, height, { color = '#2479ff', number = 1, bounce = 0, shooting = false, look } = {}) {
  const appearance = look ?? defaultLook()
  const skin = SKINS[appearance.skin]
  const hair = HAIR_COLORS[appearance.hairColor]
  const jersey = look ? COLORS[look.uniform] : color
  const shoes = look ? COLORS[look.shoeColor] : color
  ctx.save()
  ctx.translate(x, y - height)
  ctx.scale(height / 100, height / 100)
  ctx.lineJoin = ctx.lineCap = 'round'
  const drop = Math.max(0, Math.min(1, bounce))
  backHair(ctx, appearance.hair, hair, jersey)
  const arm = (points, hx, hy) => {
    path(ctx, points, null, 12, INK)
    path(ctx, points, null, 7.8, lit(ctx, hx, hy, 20, skin.shine, skin.base, skin.shadow))
    oval(ctx, hx, hy, 6, 6.3, lit(ctx, hx - 1, hy - 3, 9, skin.shine, skin.base, skin.deep), 2)
  }
  if (shooting) {
    for (const s of [-1, 1]) {
      arm([[12 * s, 59], [32 * s, 49, 33 * s, 26]], 33 * s, 25)
    }
  } else {
    arm([[-13, 59], [-24, 61, -25, 71]], -25, 71)
    path(ctx, [[-28, 64], [-21, 66]], null, 4, '#fff')
    arm([[13, 58], [23, 67, 31, 56 + drop * 10]], 31, 56 + drop * 10)
    path(ctx, [[23, 57 + drop * 6], [26, 64 + drop * 6]], null, 3, '#fff')
  }
  uniform(ctx, jersey, number, skin, appearance.shoes, shoes)
  head(ctx, jersey, skin, hair, appearance)
  if (!shooting) {
    drawBall(ctx, 35, 69 + drop * 16, 15, drop * 0.55)
    path(ctx, [[27, 55 + drop * 10], [31, 51 + drop * 10, 37, 55 + drop * 10]], null, 3.6, skin.base)
  }
  ctx.restore()
}
