// Re-render the static link preview with the game's own art. No match data
// or random player selections belong in a shared image.
import {readFile, writeFile} from 'node:fs/promises'
import {createCanvas, loadImage} from '@napi-rs/canvas'
import {drawArena} from '../src/arena.js'
import {drawCourt} from '../src/court.js'
import {defaultLook} from '../src/looks.js'
import {drawBall, drawPlayer} from '../src/player.js'
import {projection} from '../src/projection.js'

function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g
  c.fillRect(x-r,y-r,2*r,2*r)
}

function arena(c) {
  drawArena(c,{w:1200,h:630,cx:600,top:439,bottom:910,far:755,near:1310},'classic',1)
  const shade=c.createLinearGradient(0,60,0,530)
  shade.addColorStop(0,'#08176225')
  shade.addColorStop(.5,'#081762aa')
  shade.addColorStop(1,'#0c144dcc')
  c.fillStyle=shade
  c.fillRect(0,0,1200,630)
  glow(c,600,176,540,'#2156e8ab')
  for (const x of [210,990]) glow(c,x,354,339,'#048affd7')

  // Zoom in on the far half of the board so the shooting spaces stay visible.
  const view=projection(1820,910)
  c.save()
  c.translate(600-view.cx,420-view.top)
  drawCourt(c,view,'classic')
  c.restore()
}

function lights(c) {
  c.save()
  c.globalCompositeOperation='screen'
  for (const side of [-1,1]) {
    c.save()
    c.translate(600+side*360,83)
    glow(c,0,0,113,'#349eff45')
    c.rotate(side*.13)
    c.scale(1,.31)
    glow(c,0,0,151,'#8bd5ff70')
    for (let i=-4;i<=4;i++) for (const y of [-33,33]) glow(c,i*19.1,y,20,'#bffaffda')
    c.restore()
    glow(c,600+side*240,365,244,'#1983ff64')
  }
  for (const [x,y,r] of [[53,156,11],[337,313,15],[452,279,7],[1069,129,10],[867,274,10],
    [787,348,9],[39,385,7],[845,192,8],[399,365,6],[1165,375,8]]) {
    glow(c,x,y,r*3,'#b6faff85')
    c.fillStyle='#dafaff'
    c.beginPath()
    c.moveTo(x,y-r)
    c.quadraticCurveTo(x,y,x+r*.86,y)
    c.quadraticCurveTo(x,y,x,y+r)
    c.quadraticCurveTo(x,y,x-r*.86,y)
    c.quadraticCurveTo(x,y,x,y-r)
    c.fill()
  }
  c.restore()
}

function confetti(c) {
  const pieces=[[37,228,14,40],[97,78,20,-18],[221,141,13,68],[291,143,12,32],
    [381,282,18,-37],[468,334,12,23],[767,239,16,28],[832,321,14,-19],[991,145,12,21],
    [1128,103,16,-22],[1148,48,15,32],[42,435,16,-22],[1141,400,12,26]]
  pieces.forEach(([x,y,size,angle],i)=>{
    c.save()
    c.translate(x,y)
    c.rotate(angle*Math.PI/180)
    c.fillStyle=['#ffe04d','#ff5867','#75f0ff'][i%3]
    c.fillRect(-size*.23,-size*.5,size*.46,size)
    c.restore()
  })
}

function piece(c,x,direction,color,look,number) {
  c.save()
  c.translate(x,548)
  c.scale(direction,1)
  function disc(rx,ry,y,fill) {
    c.beginPath()
    c.ellipse(0,y,rx,ry,0,0,Math.PI*2)
    c.fillStyle=fill
    c.fill()
  }
  disc(157,37,15,'#030e378a')
  disc(151,37,8,'#080e2e')
  disc(145,35,4,color)
  disc(151,37,-4,'#071238')
  disc(144,31,-4,color)
  disc(134,26,-4,'#ecfcff')
  disc(128,21,-4,color)
  disc(118,19,1,'#0104239f')
  c.rotate(-.016)
  drawPlayer(c,0,0,380,{look,number,bounce:.028})
  c.restore()
}

async function card(c) {
  arena(c)
  lights(c)
  confetti(c)
  piece(c,186,1,'#147fff',defaultLook(0),1)
  piece(c,1014,-1,'#f0335c',{...defaultLook(1),hair:'puffs',hairColor:2},8)

  // Leave room for the logo's strokes outside its inline SVG viewBox.
  const html=await readFile('src/index.html','utf8')
  const logo=html.match(/<svg [^>]*class="logo"[^>]*>([\s\S]*?)<\/svg>/)
  if (!logo) throw new Error('Missing Hoopin’ logo in src/index.html')
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1376" height="568" viewBox="-12 -16 344 142">'+logo[1]+'</svg>'
  c.shadowColor='#00022ebd'
  c.shadowBlur=24
  c.shadowOffsetY=14
  c.drawImage(await loadImage(Buffer.from(svg)),295,20,606,250)
}

function icon(c) {
  const g=c.createRadialGradient(101,60,0,90,90,116)
  g.addColorStop(0,'#79f7ff')
  g.addColorStop(.47,'#2279ff')
  g.addColorStop(.84,'#16399a')
  g.addColorStop(1,'#082064')
  c.fillStyle=g
  c.fillRect(0,0,180,180)
  for (const [color,x,y,x1,y1,x2,y2] of [
    ['#4ad8ff',-5,98,82,61,0,118],['#ffdf42',-5,121,87,82,55,139],
    ['#ff8618',10,164,67,91,95,125],['#34baff',28,191,92,97,107,118],
  ]) {
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x1,y1)
    c.lineTo(x2,y2)
    c.fillStyle=color
    c.fill()
  }
  drawBall(c,98,82,70,-.24)
}

async function render(draw,w,h,scale) {
  const c=createCanvas(w*scale,h*scale).getContext('2d')
  c.scale(scale,scale)
  await draw(c)
  const out=createCanvas(w,h)
  const ctx=out.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(c.canvas,0,0,w,h)
  return out
}

const preview=await render(card,1200,630,2)
const touch=await render(icon,180,180,4)
await writeFile('src/hoopin-share.jpg',await preview.encode('jpeg',92))
await writeFile('src/apple-touch-icon.png',await touch.encode('png'))
