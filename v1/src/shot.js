import { drawBall, drawSneaker } from './player.js'
import { defaultLook, SKINS, COLORS, HAIR_COLORS } from './looks.js'

// Positions in metres, facing the rim. The backboard rotates relative to the
// shooter at each spot. Positive lateral aim is always the player's right.
const G = 9.81
const RIM = 3.05
const RELEASE = 2.05
const RADIUS = 0.16
const RING = 0.34
const BOARD = 0.66
const RAD = Math.PI / 180
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const spots = [
  // Distance, camera bearing, pull required at the comfortable 52° release
  [6.70, 64, .66], [7.24, 40, .70], [7.24, 0, .70], [7.24, -40, .70], [6.70, -64, .66],
  [4.18, 0, .50], [12.65, 0, .94],
]
const ideal = 52 * RAD

export function shotLayout(w, h, spot = 2) {
  const [distance, angle, pull] = spots[spot]
  // Calibrate the throwing speed for each drill independently of screen size.
  const speed2 = G * distance ** 2 / (2 * Math.cos(ideal) ** 2 *
    (distance * Math.tan(ideal) + RELEASE - RIM) * pull)
  const body = Math.min(h * .317, w * .53)
  const r = body * .146
  const y = h * .54
  const x = w * .5 - Math.min(w * .086, h * .082)
  const drag = Math.min(w * .32, h * .235)
  const floor = y + body * .85
  const hoopX = w * .5 + Math.min(w, h) * .047
  const hoopY = h * .393
  const focus = 6.1
  const zoom = focus / (focus + distance)
  return {
    x, y, w, h, floor, body, r, drag, hoopX, hoopY, focus, zoom,
    spot, distance, speed2, sin:Math.sin(angle * RAD), cos:Math.cos(angle * RAD),
    halfRim:r * RING / RADIUS * zoom,
  }
}

// Pull toward the camera for power, and to either side for direction. Keeping
// these axes independent lets the player line up a bank before adjusting power.
const STEERING = 16
export function aimFromDrag({ drag }, dx, dy, angle = 52) {
  const cancel = dy < Math.min(12, drag * .12)
  return {
    angle:clamp(angle, 25, 75),
    dir:cancel ? 0 : clamp(-dx / drag * STEERING, -15, 15),
    power:cancel ? 0 : Math.min(1, dy / drag),
  }
}

const height = (vy, t) => vy * t - G * t * t / 2
const dropTime = (vy, fall) => (vy + Math.sqrt(vy ** 2 + 2 * G * fall)) / G
function launch(l, { power, angle, dir = 0 }) {
  const speed = Math.sqrt(l.speed2 * clamp(power, 0, 1))
  const arc = clamp(angle, 25, 75) * RAD
  const bearing = clamp(dir, -15, 15) * RAD
  const horizontal = speed * Math.cos(arc)
  return {
    vx:horizontal * Math.cos(bearing), vz:horizontal * Math.sin(bearing), vy:speed * Math.sin(arc),
    bankTime:null, dvx:0, dvz:0,
  }
}

// Resolve the normal and tangential components against the finite rectangle
// of the glass. A corner bank requires a different heading from a straight one.
function bounceOffGlass({ cos, sin, distance }, f) {
  const normal = f.vx * cos - f.vz * sin
  if (normal <= 0) return
  const t = (BOARD - RADIUS + distance * cos) / normal
  const across = (f.vx * t - distance) * sin + f.vz * t * cos
  const up = RELEASE + height(f.vy, t)
  if (Math.abs(across) > 1.12 || up < RIM || up > RIM + 1.18) return
  const tangent = f.vx * sin + f.vz * cos
  f.bankTime = t
  f.dvx = -1.65 * normal * cos - .24 * tangent * sin
  f.dvz = 1.65 * normal * sin - .24 * tangent * cos
}

function position(f, t) {
  const bank = f.bankTime === null ? 0 : Math.max(0, t - f.bankTime)
  return [f.vx * t + f.dvx * bank, f.vz * t + f.dvz * bank, RELEASE + height(f.vy, t)]
}

// A swish needs the entire ball to clear the wire, including the front of
// the rim as the ball descends. Near-edge makes rattle into the basket.
function clipsRim(f, distance, t) {
  for (let i = -12; i <= 12; i++) {
    const [forward, side, up] = position(f, t + i * .006)
    const radial = Math.hypot(forward - distance, side)
    if (Math.hypot(radial - RING, up - RIM) < RADIUS + .014) return true
  }
  return false
}

export function shotResult(l, aim) {
  const f = launch(l, aim)
  bounceOffGlass(l, f)
  const { distance } = l
  const tFloor = dropTime(f.vy, RELEASE - RADIUS)
  const tHoop = dropTime(f.vy, RELEASE - RIM)
  let contact = 'floor'
  let eventTime = tFloor
  if (Number.isFinite(tHoop)) {
    const [forward, side] = position(f, tHoop)
    const offset = Math.hypot(forward - distance, side)
    if (offset < RING + RADIUS) {
      contact = offset <= RING - .38 * RADIUS ? 'net' : 'rim'
      eventTime = tHoop
    }
  }
  if (contact === 'floor' && f.bankTime === null && f.vx * tFloor > distance + 1.95) {
    contact = 'out'
    eventTime = (distance + 1.95) / f.vx
  }
  const made = contact === 'net'
  const banked = f.bankTime !== null
  const rimmed = contact === 'rim' || (made && clipsRim(f, distance, eventTime))
  const swish = made && !banked && !rimmed
  const [forward, side, y] = position(f, eventTime)
  const incoming = f.vy - eventTime * G
  const rebound = contact === 'rim' ? 1.8 : made ? incoming * (rimmed ? .28 : .65) : 0
  const bounceTime = eventTime + dropTime(rebound, Math.max(0, y - RADIUS))
  const duration = contact === 'out' ? eventTime + .12 : bounceTime + .43
  return {
    ...f, x:forward / distance, forward, side, y, rebound, contact, made, swish, rimmed, banked,
    eventTime, bounceTime, duration,
  }
}

function ballPosition(l, f, time) {
  const dt = time - f.eventTime
  if (dt <= 0 || f.contact === 'out') return position(f, time)
  const drag = f.contact === 'rim' ? -2.4 : (f.vx + f.dvx) * .45
  let forward = f.made ? l.distance + (f.forward - l.distance) * Math.exp(-10 * dt) : f.forward + dt * drag
  const side = f.made ? f.side * Math.exp(-10 * dt) : f.side + dt * (f.vz + f.dvz) * .45
  let y = f.y + height(f.rebound, dt)
  if (time > f.bounceTime) {
    const t = time - f.bounceTime
    y = RADIUS + Math.max(0, height(2.1, t))
    if (f.made) forward -= 1.3 * t
  }
  return [forward, side, y]
}

// Perspective in the player's frame. The centerline passes through the
// throwing hand and hoop. A soft ceiling keeps very high shots below the HUD.
function project(l, forward, side, up) {
  const scale = l.focus / Math.max(.25, l.focus + forward)
  const k = (scale - l.zoom) / (1 - l.zoom)
  const x = l.hoopX + (l.x - l.hoopX) * k + side * scale * l.r / RADIUS
  const offset = up <= RELEASE
    ? l.floor - l.hoopY - up * (l.floor - l.y) / RELEASE
    : (RIM - up) * (l.y - l.hoopY) / (RIM - RELEASE)
  let y = l.hoopY + offset * scale
  if (y < l.h * .26) y = l.h * (.26 - .064 * Math.tanh((.26 - y / l.h) / .064))
  return [x, y, l.r * scale]
}

function world(l, x, z, up = 0) {
  return project(l, l.distance + x * l.sin + z * l.cos, x * l.cos - z * l.sin, up)
}

const ink = '#091238'
const white = '#fff9e6'
const accent = '#62ffac'
const themes = {
  classic:['#134fce','#3984f1','#94ecff'],
  sunset:['#b72966','#ea5073','#ffe697'],
  neon:['#5725c5','#873dff','#88eeff'],
}

function oval(c, x, y, rx, ry, color, edge, width) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  if (color) { c.fillStyle = color; c.fill() }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke() }
}

function shape(c, points, fill, edge, width) {
  c.beginPath()
  c.moveTo(points[0][0], points[0][1])
  for (const [x, y] of points.slice(1)) c.lineTo(x, y)
  if (fill) { c.closePath(); c.fillStyle = fill; c.fill() }
  if (edge) { c.strokeStyle = edge; c.lineWidth = width; c.stroke() }
}
const line = (c, color, width, ...points) => shape(c, points, null, color, width)
function wash(c, y0, y1, ...colors) {
  const g = c.createLinearGradient(0, y0, 0, y1)
  colors.forEach((color,i) => g.addColorStop(i / (colors.length - 1),color))
  return g
}

function court(c, l, [paint, trim]) {
  const {w,h} = l
  const map = (x,z) => world(l,x,z)
  const quad = (x,z,a,b) => [map(x,z),map(a,z),map(a,b),map(x,b)]
  const stripe = Math.max(1.3, l.halfRim * .16)
  const arc = (x,z,r,a,b) => {
    const pts = Array.from({length:61},(_,i)=>{
      const angle = a + i / 60 * (b - a)
      return map(x + Math.sin(angle) * r,z - Math.cos(angle) * r)
    })
    shape(c,pts,null,'#fffae6e5',stripe)
  }
  // Run wood grain and the key in court coordinates so the markings rotate
  // with the spot and the half-court view really does look down a longer lane.
  shape(c,quad(-9,2.9,9,-15.5),paint,trim,stripe * 2)
  const wood = wash(c,h * .48,h,'#ffcc7c','#ef983e','#c46a2d')
  const bounds = quad(-7.8,1.78,7.8,-14.2)
  shape(c,bounds,wood)
  c.save()
  c.clip()
  for (let i = -16; i < 16; i++) {
    const x = i * .5
    for (let j = 0; j < 5; j++) {
      const z = 3.8 - j * 4 - (i % 3) * .83
      shape(c, quad(x,z,x+.5,z-4), (i+j) % 3 ? '#75300a12' : '#fff8b331','#6e280819',.9)
    }
  }
  shape(c,quad(-2.42,1.78,2.42,-4.18),paint,'#fff4dccc',stripe)
  shape(c,quad(-1.78,1.78,1.78,-4.18),trim)
  arc(0,-4.18,1.78,0,Math.PI * 2)
  arc(0,0,1.3,-Math.PI * .5,Math.PI * .5)
  arc(0,0,7.24,-Math.PI * .42,Math.PI * .42)
  arc(0,-12.65,1.8,0,Math.PI * 2)
  line(c,white,stripe,map(-7.8,-12.65),map(7.8,-12.65))
  for (const s of [-1,1]) {
    line(c,white,stripe,map(s*7.01,-1.81),map(s*7.01,1.78))
    for (let i = 0; i < 4; i++) {
      const z = -.75 * i - .56
      line(c,white,stripe,map(s*2.42,z),map(s*2.7,z))
    }
  }
  c.restore()
  shape(c,bounds,null,white,stripe * 1.5)
  c.fillStyle = wash(c,h*.60,h,'#0b103000','#0b10302c','#070d32eb')
  c.fillRect(0,h*.60,w,h*.40)
}

function backboard(c, l, lit, [paint, trim, light]) {
  const { hoopX:x, hoopY:y, halfRim:r } = l
  const pole = world(l,0,1.97)
  const arm = world(l,0,1.97,3.37)
  const bracket = world(l,0,BOARD,3.37)
  const glass = (across,height) => world(l,across,BOARD,height)
  oval(c,...pole.slice(0,2),r * 2,r * .34,'#2d143870')
  line(c,ink,r * .84,pole,arm,bracket)
  line(c,'#536aa9',r * .61,pole,arm,bracket)
  line(c,'#99b5e1',r * .19,pole,arm,bracket)
  const pad = world(l,0,1.97,1.71)
  line(c,ink,r * 1.37,pole,pad)
  line(c,paint,r * 1.13,pole,pad)
  line(c,trim,r * .29,[pad[0]-r*.32,pad[1]],[pole[0]-r*.32,pole[1]])
  const pane = [glass(-1.12,4.23),glass(1.12,4.23),glass(1.12,2.75),glass(-1.12,2.75)]
  const frame = lit ? accent : light
  shape(c,pane,wash(c,pane[0][1],pane[2][1],'#dff8ffe5','#80c7f5aa','#5897ccad'),ink,r*.38)
  shape(c,pane,null,frame,r*.146)
  for (const dx of [0,.24]) {
    line(c,'#ffffff88',r*(dx ? .095 : .21),glass(-1 + dx,3.47),glass(-.47 + dx,4.08))
  }
  const target = [glass(-.39,3.05),glass(-.39,3.68),glass(.39,3.68),glass(.39,3.05)]
  shape(c,target,'#2c7dcc4d','#f6fcff',r * .135)
  line(c,ink,r * .42,glass(0,RIM),[x,y])
  line(c,'#ff6924',r * .24,glass(0,RIM),[x,y])
  oval(c,x,y,r,r * .19,'#692942',ink,r * .27)
  oval(c,x,y,r,r * .19,null,'#ff7721',r * .16)
}

function net(c, l, swish) {
  const { hoopX:x, hoopY:y, halfRim:r } = l
  const depth = r * (1.53 + .48 * swish)
  const bottom = r * (.60 + .18 * swish)
  for (const s of [-1,1]) {
    for (let i = -3; i <= 3; i++) {
      const u = i / 3
      const top = [x + u * r, y + r * .14]
      const end = [x + clamp(u + s * .65,-1,1) * bottom + swish * r * .19, y + depth]
      line(c,'#0a143b99',r * .095,top,end)
      line(c,'#f3fcffef',r * .058,top,end)
    }
  }
  const lip = [[x-r,y],[x-r*.67,y+r*.18],[x,y+r*.235],[x+r*.67,y+r*.18],[x+r,y]]
  line(c,ink,r*.36,...lip)
  line(c,'#ff461d',r*.255,...lip)
  line(c,'#ffbe52',r*.074,...lip)
}

// The camera sits behind the shooting shoulder. The jersey, sneakers, skin and
// rear hair silhouettes all use the same player selection as the board.
function shooter(c, l, look, jersey, number, elapsed) {
  const skin = SKINS[look.skin]
  const hair = HAIR_COLORS[look.hairColor]
  const female = look.gender === 'girl'
  const x = l.x - .354 * l.body
  const jump = Math.sin(Math.PI * Math.min(1,elapsed / .46))
  const reach = Math.sin(Math.PI * Math.min(1,Math.sqrt(elapsed / .86)))
  const scale = l.body / 100
  oval(c,x,l.floor,l.body * .36,l.body * .053,'#28153380')
  c.save()
  c.translate(x,l.floor - l.body - jump * scale * 7)
  c.scale(scale,scale)
  const fabric = wash(c,50,78,jersey,jersey,'#1a2255')
  for (const s of [-1,1]) {
    c.save()
    c.scale(s,1)
    line(c,ink,10,[10,77],[14,94])
    line(c,skin.shadow,6,[10,77],[14,94])
    line(c,white,6,[13,89],[14,94])
    drawSneaker(c,18,93,24,look)
    c.restore()
  }

  // Follow through from the wrist, then lower both arms after the release.
  for (const s of [-1,1]) {
    const right = s === 1
    const hand = right ? [36-reach*7,29-reach*26] : [22-reach*15,21-reach*16]
    const points = [[s*11,58],[s*(33-reach*7),48-reach*12],hand]
    line(c,ink,11,...points)
    line(c,wash(c,15,57,skin.shine,skin.base,skin.shadow),7,...points)
    oval(c,...hand,5,5.6,skin.base,ink,1.8)
    if (right) {
      line(c,white,4,[hand[0]-4,hand[1]+8],[hand[0]+3,hand[1]+9])
      line(c,skin.shadow,1.6,[hand[0]-2,hand[1]-1],[hand[0]+2,hand[1]-2])
    }
  }
  shape(c,[[-15,71],[15,71],[20,84],[5,86],[0,81],[-5,86],[-20,84]],fabric,ink,2.6)
  for (const s of [-1,1]) line(c,white,1.6,[s*6,83],[s*17,81])
  const shoulder = female ? 13 : 16
  shape(c,[[-shoulder,54],[0,49],[shoulder,54],[13,61],[16,75],[2,77],[-16,75],[-13,61]],
    fabric,ink,2.4)
  for (const s of [-1,1]) line(c,white,1.6,[s*11,58],[s*12,73])
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '900 16px "Arial Black", sans-serif'
  c.strokeStyle = ink
  c.fillStyle = '#fff'
  c.lineWidth = 2.6
  c.strokeText(String(number),0,67,16)
  c.fillText(String(number),0,67,16)

  const cap = wash(c,4,52,hair.shine,hair.base,hair.shadow,hair.deep)
  for (const s of [-1,1]) {
    oval(c,s*25,36,5,6,skin.base,ink,2)
    if (female) oval(c,s*26,40,1.7,1.7,'#ffe442',ink,.65)
  }
  oval(c,0,33,25,22,skin.shadow,ink,2.5)
  oval(c,0,28,27,look.hair==='fade'?20:24,cap,ink,2.5)
  if (look.hair === 'curls') {
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (.9+i*.12)
      const x = 23*Math.cos(a), y = 24+15*Math.sin(a)
      oval(c,x,y,7,7,cap,ink,1.5)
      line(c,hair.shine,1.6,[x-4,y],[x-2,y-3])
    }
  } else if (look.hair === 'swoop') {
    shape(c,[[-25,18],[-24,7],[-10,9],[-16,3],[-4,1],[18,10],[25,24]],cap,ink,2)
    line(c,hair.shine,1.6,[-21,13],[-12,18],[10,21])
  } else if (look.hair === 'fade') {
    line(c,hair.shine,1.8,[-24,30],[-13,34],[0,35],[16,33],[24,30])
  } else if (look.hair === 'braids') {
    for (let i=-2;i<=2;i++) {
      const start = [i*7,10+Math.abs(i)*2], end = [i*12,43]
      line(c,hair.deep,7,start,end)
      line(c,hair.shine,1.5,start,end)
    }
    for (const s of [-1,1]) {
      for (let i=0;i<6;i++) oval(c,s*(23+(i%2)*2),38+i*4,5,5,hair.base,ink,1.4)
      oval(c,s*24,59,4,2,jersey,ink,1.3)
    }
  } else if (look.hair === 'puffs') {
    for (const s of [-1,1]) oval(c,s*24,14,12,12,cap,ink,2)
  } else {
    oval(c,-10,21,7,9,jersey,ink,2)
    oval(c,-22,25+3*jump,13,21,cap,ink,2)
    line(c,hair.shine,2,[-16,11],[-26,18],[-30,31])
  }
  if (look.hair !== 'braids') {
    const band = [[-26,26],[-15,30],[0,31],[15,30],[26,26]]
    line(c,ink,8,...band)
    line(c,jersey,5,...band)
    line(c,'#fff7eabb',1.6,...band)
  }
  c.restore()
}

function preview(c, l, aim, f, easy) {
  const color = easy && f.made ? accent : white
  const dots = easy ? Math.ceil(32*f.eventTime) : 7
  for (let i=1; i<=dots; i++) {
    const t = easy ? i*f.eventTime/dots : i*.03
    const [x,y,r] = project(l,...position(f,t))
    const size = Math.max(2,r*.14)
    oval(c,x,y,size,size,color,'#06143ebf',size*.57)
  }
  const grip = [l.x - (aim.dir || 0)*l.drag/STEERING, l.y + aim.power*l.drag]
  line(c,ink,l.r*.35,[l.x,l.y],grip)
  line(c,color,l.r*.19,[l.x,l.y],grip)
  oval(c,...grip,l.r*.32,l.r*.32,color,ink,l.r*.07)
}

export function drawShot(c, l, {
  aim, flight, elapsed = 0, color, look, number = 1, theme, time = 0, easy = false, blind = false,
}) {
  const palette = themes[theme] || themes.classic
  const guiding = !flight && !blind && aim?.power > 0
  const guide = guiding && (easy ? shotResult(l,aim) : launch(l,aim))
  const lit = easy && guide?.made
  const sinceHit = flight ? elapsed - flight.eventTime : -1
  const swish = flight?.made && sinceHit > 0 ? Math.sin(Math.min(1,sinceHit/.38)*Math.PI) : 0
  const pos = flight ? ballPosition(l,flight,elapsed) : [0,0,RELEASE]
  const [bx,by,r] = project(l,...pos)
  const [sx,sy] = project(l,pos[0],pos[1],0)
  c.save()
  c.lineJoin = c.lineCap = 'round'
  c.fillStyle = '#070e3575'
  c.fillRect(0,0,l.w,l.h)
  court(c,l,palette)
  oval(c,sx,sy,r*1.05,r*.23,'#35183158')
  backboard(c,l,lit || (easy && !blind && swish > 0),palette)
  const crossing = flight?.made && sinceHit > -.045
  if (!crossing) net(c,l,0)
  const jersey = look ? COLORS[look.uniform] : color || COLORS[0]
  shooter(c,l,look ?? defaultLook(),jersey,number,flight ? elapsed : 0)
  if (guiding) preview(c,l,aim,guide,easy)
  if (flight) {
    for (let i=6; i>0; i--) {
      const [x,y,r0] = project(l,...ballPosition(l,flight,Math.max(0,elapsed - i*.016)))
      const size = r0*(1-i/8)
      oval(c,x,y,size,size,'#ffa5336b')
    }
  } else {
    const glow = r*(1.2+.075*Math.sin(time*5))
    oval(c,bx,by,glow,glow,lit ? '#64ffbbbd' : '#fff99476')
  }
  drawBall(c,bx,by,r,flight ? elapsed*8 : 0)
  if (crossing) net(c,l,swish)
  c.restore()
}
