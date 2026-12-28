import {createCanvas} from '@napi-rs/canvas'
import {drawBall} from './player.js'

const ink='#091239'
function gradient(c,y,h,...colors){
  const fill=c.createLinearGradient(0,y,0,y+h)
  colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color))
  return fill
}
function rect(c,x,y,w,h,r,fill,stroke,width){
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function line(c,pts,color,width){
  c.beginPath()
  pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke()
}
function label(c,text,x,y,size,w){
  c.font='italic 900 '+size+'px Display, sans-serif'
  c.textAlign='center'
  c.textBaseline='middle'
  c.lineWidth=size*.09
  c.strokeStyle=ink
  c.strokeText(text,x,y,w)
  c.fillStyle='#fff'
  c.fillText(text,x,y,w)
}
function arc(c,x,y,r,lo=0,hi=2*Math.PI,width=.045,color='#fffbed'){
  c.beginPath()
  c.arc(x,y,r,lo,hi)
  c.lineWidth=width
  c.strokeStyle=color
  c.stroke()
}
const tiles={
  yellow:['#fff58e','#ffce30','#d98a14','#fff1a8'],
  orange:['#ffaf49','#ff7119','#c33f13','#ffca77'],
  red:['#ff716b','#fd2340','#b61036','#ffaaa0'],
  shot:['#57e3ff','#1168f4','#052589','#bbffff'],
  start:['#87dcff','#278bff','#154fc2','#b5f1ff'],
  finish:['#75ffcf','#05c48d','#048065','#cdffea'],
  spent:['#a6adbd','#797f96','#464768','#b6bdd2'],
}
function tile(kind){
  const canvas=createCanvas(192,192), c=canvas.getContext('2d')
  c.lineJoin=c.lineCap='round'
  const [light,base,shadow,edge]=tiles[kind]
  rect(c,0,0,192,192,18,shadow)
  rect(c,2,2,188,180,16,gradient(c,0,156,light,base),edge,4)
  c.save()
  c.clip()
  for(let i=0;i<7;i++){
    c.fillStyle=i%2?'#fffbdc19':'#a15c1b0a'
    c.fillRect(28*i,0,28,88+i*57%108)
    line(c,[[28*i,0],[28*i,192]],'#91450c13',1.7)
  }
  rect(c,7,7,178,166,13,null,'#fffbe242',4)
  c.restore()
  if(kind==='shot'){
    c.save()
    c.translate(96,91)
    c.scale(1,.93)
    c.fillStyle='#1146b5'
    c.beginPath()
    c.arc(0,0,79,0,Math.PI*2)
    c.fill()
    arc(c,0,0,78,0,Math.PI*2,6,'#acfeff')
    label(c,'3PT',0,3,88,135)
    c.restore()
  }else if(kind==='orange'){
    const pts=[[89,30],[143,30],[108,82],[136,82],[67,154],[81,102],[52,102],[89,30]]
    line(c,pts,'#ba3c0a',9)
    c.fillStyle='#fff8cb'
    c.fill()
  }else if(kind==='red'){
    label(c,'!',96,95,151,64)
  }else if(kind==='start'){
    for(const y of [61,111]) line(c,[[55,y+20],[96,y-6],[137,y+20]],'#d8fcff',14)
  }else if(kind==='finish'){
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.fillStyle=(i+j)%2?'#fff':'#0b5473'
      c.fillRect(28+i*34,29+j*31,34,31)
    }
  }
  return canvas
}
function lines(){
  const canvas=createCanvas(1408,1664),c=canvas.getContext('2d')
  c.scale(128,128)
  c.lineJoin=c.lineCap='round'
  const white='#fffef2e7'
  const stripe=pts=>line(c,pts,white,.054)
  stripe([[0,6.5],[11,6.5]])
  arc(c,5.5,6.5,1.19,0,2*Math.PI,.055,white)
  for(const sign of [1,-1]){
    c.save()
    c.translate(5.5,sign>0?0:13)
    c.scale(1,sign)
    stripe([[-1.5,0],[-1.5,2.52],[1.5,2.52],[1.5,0]])
    arc(c,0,2.52,.99)
    arc(c,0,.48,4,0,Math.PI,.055,white)
    arc(c,0,.27,.83,0,Math.PI)
    for(const x of [-1.5,1.5]){
      for(const z of [.73,1.05,1.66,2])stripe([[x,z],[x*1.1,z]])
      stripe([[Math.sign(x)*4,0],[Math.sign(x)*4,.48]])
    }
    c.restore()
  }
  c.globalAlpha=.23
  drawBall(c,5.5,6.5,.82,-.12)
  return canvas
}
function hardwood(paint,trim,border){
  const canvas=createCanvas(1728,1920),c=canvas.getContext('2d')
  c.scale(96,96)
  c.translate(9,3.4)
  c.lineJoin='round'
  c.fillStyle=gradient(c,-3.4,20,paint,trim,paint)
  c.fillRect(-9,-3.4,18,20)
  rect(c,-8.95,-3.36,17.9,19.9,.13,null,border,.08)
  rect(c,-7.8,-1.78,15.6,16.08,.01,gradient(c,-2,16.3,'#ffd47d','#ffb74f','#ec8833'))
  c.save()
  c.clip()
  let seed=30
  const rand=()=> ((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
  for(let i=0;i<40;i++){
    const x=-7.8+i*.39
    for(let z=-5.78+rand()*4;z<14.3;z+=4){
      rect(c,x,z,.39,4,0,rand()>.4?'#75300a12':'#fffaab22','#a7481029',.018)
      for(let j=0;j<4;j++){
        const xx=x+rand()*.39
        line(c,[[xx,z+rand()*3],[xx+.004,z+3.95]],'#81300510',.009)
      }
    }
  }
  const stripe=pts=>line(c,pts,'#fff9e6',.068)
  rect(c,-2.42,-1.78,4.84,5.96,0,paint,'#fff7dc',.065)
  rect(c,-1.78,-1.78,3.56,5.96,0,trim)
  arc(c,0,4.18,1.78,0,Math.PI*2,.073)
  arc(c,0,0,1.3,0,Math.PI,.063)
  arc(c,0,0,7.24,.245,Math.PI-.245,.08)
  arc(c,0,12.65,1.8,0,Math.PI*2,.073)
  stripe([[-7.8,12.65],[7.8,12.65]])
  for(const s of [-1,1]){
    stripe([[s*7.024,-1.78],[s*7.024,1.76]])
    for(let i=0;i<4;i++)stripe([[s*2.42,.75*i+.56],[s*2.7,.75*i+.56]])
    // Reflections from the banks of lights in the roof.
    for(let i=0;i<3;i++){
      const g=c.createLinearGradient(0,-2,0,8)
      g.addColorStop(0,'#fff9d175')
      g.addColorStop(1,'#fff0c200')
      c.fillStyle=g
      c.fillRect(s*(5+i*.44),-2,.27,10)
    }
  }
  c.restore()
  rect(c,-7.8,-1.78,15.6,16.08,.01,null,'#fffdf0',.094)
  return canvas
}
function banner(text,color,light){
  const canvas=createCanvas(480,160),c=canvas.getContext('2d')
  c.translate(24,11)
  c.transform(1,0,-.1,1,0,0)
  c.lineJoin='round'
  rect(c,0,10,438,130,23,ink,ink,14)
  rect(c,0,0,438,128,23,gradient(c,0,120,light,color),ink,13)
  rect(c,9,8,420,111,18,null,'#ffffffa6',4)
  label(c,text,221,67,118,366)
  return canvas
}
export function boardArt(save){
  for(const type of Object.keys(tiles))save(type,tile(type))
  save('start_flag',banner('START','#1851cb','#359fff'))
  save('finish_flag',banner('FINISH','#049275','#30e5a6'))
  save('markings',lines())
  save('classic',hardwood('#134fce','#3984f1','#94ecff'))
  save('sunset',hardwood('#bd255a','#ea5073','#ffe697'))
  save('neon',hardwood('#5725c5','#873dff','#88eeff'))
}
