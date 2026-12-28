// The arena is drawn into a cache. Reuse the same seating plan for both poses.
const palettes = {
  classic: { ceiling: '#070d2d', shade: '#0d1946', rail: '#16369a', rim: '#428dff', light: '#85efff', floor: '#193b84' },
  neon: { ceiling: '#10072b', shade: '#240f4f', rail: '#7124bc', rim: '#f557ff', light: '#77ffff', floor: '#45208d' },
  sunset: { ceiling: '#230e39', shade: '#381c58', rail: '#b93270', rim: '#ff805e', light: '#ffe69e', floor: '#713058' },
}

const jerseys = ['#f24c5f', '#4c71f6', '#fdb049', '#32c6cb', '#a779fa', '#ebeeff', '#fd813e', '#3361d7', '#182b6e']
const complexions = ['#ffbf89', '#ad5b43', '#f4a06a', '#ffe1ad', '#8a4538', '#cf7a59']
const haircuts = ['#231d3c', '#1d1335', '#f2a649', '#41233d', '#924134', '#191938']
const sides = [-1, 1]

function randomSequence() {
  let state = 73
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function polygon(ctx, color, points) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(...points[0])
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i])
  ctx.closePath()
  ctx.fill()
}

function oval(ctx, color, x, y, rx, ry = rx) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
}

function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
}

function fan(ctx, x, y, scale, rand, cheer, upper) {
  const pick = colors => colors[Math.floor(rand() * colors.length)]
  const shirt = pick(jerseys)
  const skin = pick(complexions)
  const hair = pick(haircuts)
  const style = rand()
  const energy = rand()
  const facing = rand() < 0.5 ? -1 : 1
  const lift = energy + cheer * 0.88
  ctx.save()
  ctx.translate(x, y - Math.max(0, lift - 1) * 0.38 * scale)
  ctx.scale(scale * facing, scale)
  if (lift > 0.84) {
    ctx.lineWidth = 0.13
    ctx.lineCap = 'round'
    ctx.strokeStyle = skin
    for (const sign of sides) {
      if (sign === -1 && lift < 0.94) continue
      ctx.beginPath()
      ctx.moveTo(sign * 0.3, -0.3)
      ctx.lineTo(sign * 0.47, -0.55)
      ctx.lineTo(sign * 0.5, -0.94)
      ctx.stroke()
      oval(ctx, skin, sign * 0.5, -0.99, 0.099, 0.13)
    }
  }
  oval(ctx, shirt, 0, -0.08, 0.47, 0.42)
  if (!upper) {
    polygon(ctx, '#f7fbff99', [[-0.22, -0.43], [0.2, -0.43], [0, -0.2]])
    ctx.fillStyle = '#15154136'
    ctx.fillRect(-0.25, -0.12, 0.5, 0.23)
  }
  oval(ctx, hair, 0, -0.72, 0.37, 0.38)
  oval(ctx, skin, 0.01, -0.67, 0.32, 0.29)
  if (style < 0.27) {
    oval(ctx, shirt, 0, -1, 0.35, 0.19)
    oval(ctx, shirt, 0.08, -0.92, 0.42, 0.076)
  } else if (style < 0.56) {
    oval(ctx, hair, -0.19, -0.91, 0.21, 0.11)
    oval(ctx, hair, 0.11, -0.94, 0.24, 0.13)
    if (style < 0.38) oval(ctx, hair, -0.22, -1.08, 0.18)
  } else if (style < 0.71) {
    ctx.fillStyle = '#e4eeff'
    ctx.fillRect(-0.35, -0.94, 0.7, 0.09)
  }
  if (!upper) {
    oval(ctx, '#191335', -0.096, -0.68, 0.04, 0.059)
    oval(ctx, '#191335', 0.15, -0.68, 0.04, 0.059)
    oval(ctx, '#632041', 0.03, -0.52, 0.081, lift > 0.78 ? 0.083 : 0.029)
  }
  ctx.restore()
}

// Wrap the illuminated boards around the far baseline and both sidelines.
function ribbon(ctx, theme, cx, h, y, radius, size, growth, upper) {
  const height = upper ? 0.7 : 1.08
  const end = h + height * size * (1 + growth * (h - y))
  for (const side of [0, ...sides]) {
    // d measures depth along a side rail or distance along the end rail.
    const point = (d, v) => side
      ? [cx + side * radius * (1 + growth * d), y + d + size * v * (1 + growth * d)]
      : [cx + d, y + size * v]
    const start = side ? 0 : -radius
    const finish = side ? end - y : radius
    const band = (v1, v2, color) => polygon(ctx, color, [
      point(start, v1), point(finish, v1), point(finish, v2), point(start, v2),
    ])
    band(-0.14, height + 0.12, theme.ceiling)
    band(0, height, upper ? theme.rail : theme.shade)
    band(0.03, 0.11, theme.rim)
    band(-0.02, 0.04, theme.light)
    band(height - 0.13, height - 0.06, theme.rim)
    for (let d = start; d < finish;) {
      const step = (side ? (1 + growth * d) * 0.69 : 1) * size
      if (d + step * 1.6 > finish) break
      const slant = side || d > 0 ? -1 : 1
      for (let i = 0; i < 3; i++) {
        const x = d + step * (0.3 + i * 0.35)
        const tip = x + slant * step * 0.2
        polygon(ctx, i === 1 ? theme.light : theme.rim, [
          point(x, 0.23 * height), point(x + step * 0.2, 0.23 * height),
          point(tip + step * 0.2, 0.74 * height), point(tip, 0.74 * height),
        ])
      }
      d += step * (upper ? 2.9 : 5)
    }
  }
}

function banks(ctx, layout, theme) {
  const { w, cx, top, far } = layout
  const offset = Math.min(w * 0.3, far * 0.64)
  const width = Math.min(w * 0.146, top * 0.7, far * 0.31)
  for (const dir of sides) {
    const x = cx + offset * dir
    const y = top * 0.19
    const beam = ctx.createLinearGradient(0, y, 0, y + top * 1.44)
    beam.addColorStop(0, theme.light + '96')
    beam.addColorStop(1, theme.light + '00')
    polygon(ctx, beam, [
      [x - width * 0.44, y], [x + width * 0.44, y],
      [cx + dir * offset * 0.61 + width, y + top * 1.44],
      [cx + dir * offset * 0.61 - width, y + top * 1.44],
    ])
    glow(ctx, x, y, width * 1.06, theme.rim + 'b0')
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(dir * 0.13)
    ctx.scale(width, width)
    ctx.fillStyle = theme.ceiling
    ctx.fillRect(-0.52, -0.147, 1.04, 0.294)
    ctx.fillStyle = theme.rim
    ctx.fillRect(-0.49, -0.12, 0.98, 0.24)
    for (let i = -4; i <= 4; i++) {
      for (const j of sides) {
        const u = i * 0.109
        const v = j * 0.06
        glow(ctx, u, v, 0.13, theme.light)
        oval(ctx, '#ffffff', u, v, 0.044)
      }
    }
    ctx.restore()
    glow(ctx, x, y, width * 0.53, '#ffffff88')
  }
}

export function drawArena(ctx, layout, theme, cheer = 0) {
  const { w, h, cx, top, bottom, far, near } = layout
  const colors = palettes[theme] || palettes.classic
  const rand = randomSequence()
  const seat = Math.max(9, Math.min(0.049 * far, top * 0.125))
  const growth = Math.max(0, (near / far - 1) / Math.max(1, bottom - top))
  // Keep distant seats in front of the vanishing point on very short screens.
  const sizeAt = y => Math.max(0.25, 1 + growth * (y - top))
  const railY = top - far * 0.03
  const radius = far * 0.592
  const rows = Math.max(3, Math.min(12, Math.round((railY - 1.08 * seat - top * 0.34) / (0.85 * seat))))

  ctx.save()
  ctx.fillStyle = colors.ceiling
  ctx.fillRect(0, 0, w, h)
  glow(ctx, cx, 0, far, colors.rail + 'a6')

  // Raise and widen each successive row. At a given depth, spectators and
  // boards get the same perspective scale as that part of the court.
  for (let row = rows + 13; row >= 0; row--) {
    const upper = row > rows
    const base = railY - seat * 0.36 * row
    const rise = seat * (1.08 + 0.44 * row)
    const y = base - sizeAt(base) * rise
    const r = (radius + (0.56 + row * 0.94) * seat) * sizeAt(base)
    const s = seat * sizeAt(base)
    const k = growth / Math.max(0.4, 1 - growth * rise) / sizeAt(base)
    const end = h + seat * 3
    const edge = r * (1 + k * (end - y))
    ctx.globalAlpha = 1
    polygon(ctx, upper ? colors.ceiling : colors.shade, [
      [cx - r, y], [cx + r, y], [cx + edge, end], [cx - edge, end],
    ])
    if (row === rows) {
      ribbon(ctx, colors, cx, h, y - s * 0.87, r, s, k, true)
      continue
    }
    ctx.globalAlpha = upper ? Math.max(0.09, 0.36 - (row - rows) * 0.022) : 0.87 - row / rows * 0.24
    const count = Math.max(1, Math.round(2 * r / s))
    if (y > -s) {
      for (let i = 0; i < count; i++) {
        const x = cx + r * ((i + 0.5) * 2 / count - 1)
        if (x < -s || x > w + s) continue
        fan(ctx, x, y, s * (0.93 + rand() * 0.18), rand, cheer, upper)
      }
    }
    for (const side of sides) {
      let d = s * (0.79 + 0.23 * (row % 2))
      while (d + y < end) {
        const x = cx + side * r * (1 + k * d)
        const scale = s * (1 + k * d)
        if (x < -scale || x > w + scale) break
        if (d + y > 0) fan(ctx, x, d + y, scale * (0.94 + rand() * 0.13), rand, cheer, upper)
        d += scale * 0.84
      }
    }
  }

  ctx.globalAlpha = 1
  const floor = ctx.createLinearGradient(0, railY, 0, h)
  floor.addColorStop(0, colors.rail)
  floor.addColorStop(0.65, colors.floor)
  floor.addColorStop(1, colors.ceiling)
  const back = radius * sizeAt(railY)
  const front = radius * sizeAt(h)
  polygon(ctx, floor, [[cx - back, railY], [cx + back, railY], [cx + front, h], [cx - front, h]])
  ribbon(ctx, colors, cx, h, railY - seat * sizeAt(railY) * 1.08, back, seat * sizeAt(railY), growth / sizeAt(railY), false)

  // Cool haze and pinpricks of light among the spectators.
  ctx.fillStyle = colors.shade + '55'
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < Math.floor(w / 7); i++) {
    const x = w * rand()
    const y = h * rand() ** 2
    if (y > railY - seat && Math.abs(x - cx) < radius * sizeAt(y)) continue
    const r = 0.6 + rand() * 1.65
    glow(ctx, x, y, r * 5, colors.light + '7d')
    oval(ctx, '#edfaffc7', x, y, r)
  }
  banks(ctx, layout, colors)
  const shade = ctx.createRadialGradient(cx, top, far * 0.38, cx, top, Math.max(w * 0.59, h * 0.83))
  shade.addColorStop(0, '#04071a00')
  shade.addColorStop(0.75, '#04071a40')
  shade.addColorStop(1, '#04071a9c')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}
