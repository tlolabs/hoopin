import {boardFor, COLS, ROWS, START, SHOTS, FINISH, col, row} from './board.js'
import {current, canFinish, legalMoves} from './game.js'
import {COLORS, teamColor} from './looks.js'
import {drawPlayer, drawBall} from './player.js'

const navy = '#091239'
const sides = {
  classic:['#347dff','#16399f','#0b205e','#7ad7ff'],
  sunset:['#ff5867','#be2452','#561b58','#ffd08a'],
  neon:['#9958ff','#461295','#210d55','#37fffd'],
}
const tiles = {
  yellow:['#fff084','#ffd544','#ef9e1e','#ffeda1'],
  orange:['#ffad47','#ff791f','#cd410d','#ffc060'],
  red:['#ff6660','#f53044','#b91639','#ff9187'],
  start:['#63cdff','#1682ff','#133593','#bff2ff'],
  finish:['#67ffc0','#0ac78d','#067167','#c7ffe2'],
  shot:['#5ee5ff','#1475fb','#0631a2','#b1faff'],
}

function finishPath(c, fill, stroke, width) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
function poly(c, points, fill, stroke, width) {
  c.beginPath()
  points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y))
  if (fill) c.closePath()
  finishPath(c,fill,stroke,width)
}
function oval(c, x, y, rx, ry, fill, stroke, width) {
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
  finishPath(c,fill,stroke,width)
}
function box(c,x,y,w,h,r,fill,stroke,width) {
  c.beginPath()
  if (c.roundRect) c.roundRect(x,y,w,h,r)
  else c.rect(x,y,w,h)
  finishPath(c,fill,stroke,width)
}
function fade(c,y0,y1,...colors) {
  const g = c.createLinearGradient(0,y0,0,y1)
  colors.forEach((s,i) => g.addColorStop(i / (colors.length-1), s))
  return g
}
function label(c, text, x, y, h, w, fill, stroke, width) {
  c.save()
  c.translate(x,y)
  c.textAlign = 'center'
  c.textBaseline = 'alphabetic'
  c.font = 'italic 900 ' + h + 'px "Barlow Condensed",Impact,sans-serif'
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.strokeText(text,0,h*.34,w)
  }
  c.fillStyle = fill
  c.fillText(text,0,h*.34,w)
  c.restore()
}
function star(c,x,y,r,color) {
  poly(c,Array.from({length:10},(_,i) => {
    const a = i * Math.PI / 5, s = i%2 ? .48*r : r
    return [x + Math.sin(a)*s, y - Math.cos(a)*s]
  }),color)
}

// Model the raised top of a tile in court coordinates, then project the arcs.
// Using the same frustum as picking keeps the highlights aligned at all pitches.
function surface(c, l, n, gap = .024, lift = 0) {
  c.beginPath()
  traceSurface(c,l,n,gap,lift)
}
function traceSurface(c,l,n,gap,lift) {
  const x = col(n), z = row(n), r = .085, b = 1-gap
  const at = (a,b) => l.project(x+a,z+b,lift)
  c.moveTo(...at(gap+r,gap))
  c.lineTo(...at(b-r,gap))
  c.quadraticCurveTo(...at(b,gap),...at(b,gap+r))
  c.lineTo(...at(b,b-r))
  c.quadraticCurveTo(...at(b,b),...at(b-r,b))
  c.lineTo(...at(gap+r,b))
  c.quadraticCurveTo(...at(gap,b),...at(gap,b-r))
  c.lineTo(...at(gap,gap+r))
  c.quadraticCurveTo(...at(gap,gap),...at(gap+r,gap))
  c.closePath()
}

function floorTile(c,l,n,type,theme) {
  const {y,width:w,height:h} = l.tile(n)
  const [light,mid,low,sheen] = tiles[type]
  surface(c,l,n,.012,-.067)
  finishPath(c,low,'#612513bc',Math.max(.6,w*.021))
  surface(c,l,n)
  const base = theme==='neon' && type==='yellow' ? '#ffbd37' : mid
  finishPath(c,fade(c,y-h*.5,y+h*.55,light,base,mid),sheen,Math.max(.7,w*.016))
  c.save()
  c.clip()
  // Staggered narrow parquet planks and a soft varnish highlight.
  const x = col(n), z = row(n)
  for (let k=0;k<5;k++) {
    const left = x + k*.2
    const offset = ((n*13 + k*7) % 17)/17
    const corner = (dx,dz) => l.project(left+dx,z+dz)
    poly(c,[corner(0,0),corner(.2,0),corner(.2,offset),corner(0,offset)],
      k%2 ? '#fffbdc15' : '#a15c1b0a')
    poly(c,[corner(0,0),corner(0,1)],null,'#91450c10',w*.009)
    if (k%2) poly(c,[corner(0,offset),corner(.2,offset)],null,'#91450c11',w*.009)
  }
  surface(c,l,n,.048)
  finishPath(c,null,'#fffce140',Math.max(.5,w*.017))
  c.restore()
}

function markings(c,l,theme) {
  const { project:p } = l
  const neon=theme==='neon'
  const line = (points, closed=false) => {
    const coords = points.map(([x,z])=>p(x,z))
    if (closed) coords.push(coords[0])
    const w = (p(1,points[0][1])[0]-p(0,points[0][1])[0])*.052
    poly(c,coords,null,neon?'#3d148ea5':'#99501721',w*1.6)
    poly(c,coords,null,neon?'#6ffaff':'#fffdefdc',w)
  }
  const arc = (x,z,r,from=0,to=2*Math.PI) =>
    Array.from({length:81},(_,i) => {
      const a = from + (to-from)*i/80
      return [x + r*Math.cos(a),z + r*Math.sin(a)]
    })
  line([[0,6.5],[COLS,6.5]])
  line(arc(5.5,6.5,1.19),true)
  for (const dir of [-1,1]) {
    const z = dir === 1 ? 0 : ROWS
    line([[4,z],[4,z+dir*2.52],[7,z+dir*2.52],[7,z]])
    line(arc(5.5,z+dir*2.52,.99),true)
    line([[1.5,z],...arc(5.5,z+dir*.48,4,0,Math.PI*dir).reverse(),[9.5,z]])
    line(arc(5.5,z+dir*.27,.83,0,Math.PI*dir))
    for (const a of [4,7]) {
      for (const v of [.73,1.05,1.66,2]) line([[a,z+dir*v],[a+(a<5?-1:1)*.14,z+dir*v]])
    }
  }
  const center = l.tile((COLS*ROWS-1)/2)
  c.save()
  c.globalAlpha = .27
  c.translate(center.x,center.y)
  c.scale(1,center.height/center.width)
  drawBall(c,0,0,center.width*.79,-.12)
  c.restore()
}

function icon(c,l,n,kind) {
  const {x,y,width:w,height:h} = l.tile(n)
  if (kind==='yellow' || n===START || n===FINISH) return
  c.save()
  c.translate(x,y)
  const s = Math.min(w*.76,h*1.31)
  c.scale(s, Math.min(s,h))
  if (kind==='orange') {
    const bolt = [[-.025,-.34],[.22,-.34],[.05,-.06],[.22,-.06],[-.13,.36],[-.05,.065],[-.23,.065]]
    poly(c,bolt,'#fff7cd','#cb4f0c',.04)
  } else if (kind==='red') {
    poly(c,[[-.08,-.32],[.08,-.32],[.048,.09],[-.048,.09]],'#fff','#b3102b',.033)
    oval(c,0,.236,.083,.085,'#fff','#b3102b',.031)
  } else {
    oval(c,0,0,.55,.46,'#1242ad','#b5feff',.045)
    label(c,'3PT',0,-.012,.64,.88,'#fff',navy,.04)
  }
  c.restore()
}

function apron(c,l,theme) {
  const {project:p,top,bottom,near,far} = l
  const [light,mid,dark,rim] = sides[theme]
  const frame = (x,z,front,y) => [p(-x,-z,y),p(COLS+x,-z,y),p(COLS+x,13+front,y),p(-x,13+front,y)]
  c.save()
  c.shadowColor = '#02061fd9'
  c.shadowBlur = near*.055
  c.shadowOffsetY = near*.036
  poly(c,frame(.42,.48,.56,-.22),navy,navy,near*.009)
  c.restore()
  poly(c,frame(.42,.48,.56,-.14),dark,mid,near*.009)
  c.save()
  if (theme==='neon') {
    c.shadowColor=rim
    c.shadowBlur=near*.027
  }
  poly(c,frame(.42,.48,.56,-.06),fade(c,top,bottom,light,mid,dark),rim,near*.004)
  c.restore()
  for (const x of [-.23,COLS+.23]) {
    for (let z=.32;z<=12.8;z+=.62) {
      const [sx,sy] = p(x,z)
      const size = (p(1,z)[0]-p(0,z)[0])*.087
      if (z>5 && z<8) {
        star(c,sx,sy,size*1.12,'#d7efff')
      } else {
        poly(c,[p(x-.08,z+.09),p(x,z-.09),p(x+.08,z+.09)],null,'#ffffff60',size*.54)
      }
    }
  }
  const area = frame(.024,.042,.042,-.04)
  poly(c,area,'#8d4c12','#fff9d7',Math.max(2.4,near*.006))
  for (const x of [2.2,COLS-2.2]) for (let i=-1;i<=1;i++) {
    star(c,...p(x+i*.41,13.3),near*.012,'#8ebdff')
  }
}

function hoop(c,l,theme) {
  const {cx,top,far} = l
  const s = Math.min(top*.94,far*.34)
  const [light,mid,dark] = sides[theme]
  c.save()
  c.translate(cx,top)
  c.scale(s/160,s/160)
  oval(c,0,-9,56,7,'#06144066')
  box(c,-15,-91,30,81,4,'#21345e',navy,5)
  box(c,-18,-54,36,47,5,mid,navy,4)
  box(c,-15,-50,5,37,1,light)
  box(c,-76,-143,152,85,7,dark,navy,6)
  box(c,-75,-146,150,84,6,fade(c,-146,-62,'#efffff','#9ce7ff','#639cf7'),navy,4)
  box(c,-69,-140,138,71,3,'#70bded','#ffffff',4)
  poly(c,[[-66,-111],[-42,-137],[-11,-137],[-65,-80]],'#ffffff60')
  poly(c,[[31,-71],[66,-110],[66,-95],[44,-71]],'#ffffff4a')
  box(c,-31,-109,62,39,1,'#5b92cc60',navy,6)
  box(c,-31,-109,62,39,1,null,'#fff',3.7)
  box(c,-16,-78,32,14,2,'#f85420',navy,3)
  oval(c,0,-67,34,9,'#a02a0b',navy,5)
  oval(c,0,-67,34,9,'#461c39','#ff561a',4)
  poly(c,[[-32,-66],[32,-66],[19,-22],[-19,-22]],'#19376788')
  for (let layer=0;layer<2;layer++) {
    const strand = points => poly(c,points,null,layer ? '#fff' : '#0c1638',layer ? 1.9 : 3.85)
    for (const dir of [-1,1]) {
      for (let i=-3;i<=3;i++) {
        const a=i/3
        const b=Math.max(-1,Math.min(1,a+.67*dir))
        strand([[a*32,-64],[b*23,-42],[a*19,-23]])
      }
      strand([[dir*32,-66],[dir*23,-42],[dir*19,-23]])
    }
    strand([[-19,-23],[0,-21],[19,-23]])
  }
  c.beginPath()
  c.ellipse(0,-67,34,9,0,0,Math.PI)
  finishPath(c,null,navy,8)
  c.strokeStyle='#ff4a16'
  c.lineWidth=5
  c.stroke()
  c.strokeStyle='#ffb142'
  c.lineWidth=1.6
  c.stroke()
  c.restore()
}

function banner(c, x, y, w, h, text, color, bright) {
  c.save()
  c.translate(x,y)
  c.transform(1,0,-.11,1,0,0)
  const rect = (y,color,stroke,d) => box(c,-w/2,y-h/2,w,h,h*.21,color,stroke,d)
  rect(h*.11,navy,navy,h*.1)
  rect(0,fade(c,-h*.5,h*.5,bright,color),navy,h*.09)
  box(c,-w/2+h*.065,-h*.43,w-h*.13,.86*h,.15*h,null,'#ffffff91',h*.033)
  label(c,text,0,-h*.045,h*.92,w*.8,'#fff',navy,h*.09)
  c.restore()
}

export function drawCourt(c,l,theme,playerCount=10) {
  const board=boardFor(playerCount)
  c.save()
  c.lineJoin=c.lineCap='round'
  apron(c,l,theme)
  board.forEach((kind,n)=>floorTile(c,l,n,kind,theme))
  markings(c,l,theme)
  board.forEach((kind,n)=>icon(c,l,n,kind))
  hoop(c,l,theme)
  const {x,width,height} = l.tile(FINISH)
  const fh = Math.max(13,Math.min(Math.max(18,height*1.13),width*.68))
  banner(c,x,l.top+height*.09,Math.max(39,Math.min(fh*3.35,width*1.84)),fh,'FINISH','#079374','#30e5a6')
  const sh = Math.max(19,Math.min(l.near*.044,l.h*.047))
  banner(c,l.cx,l.bottom+sh*.47,sh*3.25,sh,'START','#1851cb','#359fff')
  c.restore()
}

// Desaturate all used faces in one pass. The parquet, court lines and
// original symbols stay visible, as do the outlines of legal moves.
function spentTiles(c,l,spent) {
  if (!spent.length) return
  c.save()
  c.beginPath()
  for (const n of spent) traceSurface(c,l,n,.038,0)
  c.globalCompositeOperation='saturation'
  finishPath(c,'#888')
  c.globalCompositeOperation='source-over'
  finishPath(c,'#55596370')
  c.restore()
}

function twinkle(c,l,n,light) {
  const {x,y,width,height}=l.tile(n)
  const r=Math.max(3,Math.min(width,height)*.22)*(.64+.36*light)
  c.save()
  c.translate(x,y)
  c.scale(r*.8,r)
  c.globalAlpha=.5+.5*light
  c.shadowColor='#b56300aa'
  c.shadowBlur=2
  c.beginPath()
  c.moveTo(0,-1)
  c.quadraticCurveTo(.10,-.10,1,0)
  c.quadraticCurveTo(.10,.10,0,1)
  c.quadraticCurveTo(-.10,.10,-1,0)
  c.quadraticCurveTo(-.10,-.10,0,-1)
  finishPath(c,'#fffef5')
  c.restore()
}

export function drawPieces(c,l,g,{time,hover,move,reduced}) {
  const active = current(g)
  const moving = g.phase==='move'
  const pulse = reduced ? .5 : Math.sin(time*4.8)*.5+.5
  const options = legalMoves(g)
  c.save()
  c.lineJoin = c.lineCap = 'round'
  if (moving) {
    const board=boardFor(g.players.length)
    c.save()
    c.fillStyle='#130d3655'
    c.beginPath()
    for(const pair of [[0,0],[COLS,0],[COLS,ROWS],[0,ROWS]]) c.lineTo(...l.project(...pair))
    c.fill()
    c.restore()
    for (const n of options) {
      const t=l.tile(n)
      surface(c,l,n,.024)
      finishPath(c,tiles[board[n]][1],n===hover?'#042b9c':'#0a334b',Math.max(2.2,t.width*.085))
      finishPath(c,n===hover?'#ffffff66':'#ffffff15',n===hover?'#9bffff':'#fff',Math.max(1.6,t.width*.048))
      icon(c,l,n,board[n])
      if (n===START || n===FINISH) {
        label(c,n===START?'START':'FINISH',t.x,t.y,t.height*.61,t.width*.89,'#fff',navy,2.8)
      }
    }
    const path = g.path.map(n=>l.tile(n))
    c.setLineDash([1,8])
    poly(c,path.map(t=>[t.x,t.y]),null,'#09235e7a',3)
    c.setLineDash([])
  }
  spentTiles(c,l,g.spent)
  for (const n of g.golden) twinkle(c,l,n,reduced ? .8 : .5+.5*Math.sin(time*3+n))
  if (!moving) for (const spot of SHOTS) {
    const t=l.tile(spot)
    surface(c,l,spot,.035)
    finishPath(c,null,'#c6fbff',Math.max(1.7,t.width*(.02+pulse*.025)))
  }
  if (canFinish(g)) {
    surface(c,l,FINISH,.01)
    finishPath(c,null,'#b5ffdc',4)
  }
  // The waiting roster stays off court. Draw only the current entrant
  // at the starting gate and clear each finisher from the floor.
  const order = g.players.map((p,i)=>i)
    .filter(i=>g.players[i].finished ? g.phase==='won' && i===g.active :
      g.players[i].cell!==START || i===g.active)
    .sort((a,b)=>g.players[a].cell-g.players[b].cell)
  for (const i of order) {
    const {cell,look,team}=g.players[i]
    let {x,y,width:w,height:h}=l.tile(cell)
    const mine=i===g.active
    if (mine && move) {
      const a=l.tile(move.from)
      x+=(a.x-x)*(1-move.progress)
      y+=(a.y-y)*(1-move.progress)
    }
    y+=Math.min(.23*h,.15*w)
    const size=Math.min(w*(moving ? .63 : mine ? 1.04 : .86),l.h*.133)
    const base=size*.384
    const rise=move && mine?Math.sin(move.progress*Math.PI)*size*.25:0
    c.save()
    if (moving && !mine) c.globalAlpha=.82
    oval(c,x,y+size*.03,base*1.11,base*.42,'#3b101b66')
    oval(c,x,y,base,base*.4,navy)
    oval(c,x,y-size*.045,base,base*.38,team?teamColor(team):COLORS[look.uniform],navy,size*.036)
    oval(c,x,y-size*.046,base*.86,base*.29,null,mine?'white':'#ffffff83',size*.023)
    drawPlayer(c,x,y-size*.04-rise,size,{number:i+1,look,bounce:mine&&!reduced?Math.abs(Math.sin(time*3.8)):0})
    if (mine && !moving && cell!==FINISH) {
      const yy=y-rise-size*(1.145+.036*pulse)
      const d=size*.125
      poly(c,[[x-d,yy-d],[x+d,yy-d],[x,yy+d*.17]],'#fff',navy,Math.max(1.5,d*.33))
    }
    c.restore()
  }
  c.restore()
}
