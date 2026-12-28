import {createCanvas} from '@napi-rs/canvas'

function gradient(c,x,y,x1,y1,colors){
  const g=c.createLinearGradient(x,y,x1,y1)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function glow(c,x,y,r,colors){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function box(c,x,y,w,h,r,color){
  c.fillStyle=color
  c.beginPath()
  c.roundRect(x,y,w,h,r)
  c.fill()
}
function oval(c,x,y,w,h,fill,stroke=null,line=1){
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,Math.PI*2)
  c.fillStyle=fill
  c.fill()
  if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke()}
}
function skin(id,bright,base,low,edge){
  const canvas=createCanvas(96,96),c=canvas.getContext('2d')
  
  const panel=id==='panel'
  const r=panel?20:14
  box(c,0,3,96,93,r,'#020924df')
  box(c,1,2,94,91,r-1,low)
  box(c,1,0,94,88,r-1,edge)
  box(c,3,2,90,84,r-3,gradient(c,0,2,panel?29:0,85,[bright,base]))
  box(c,5,3,86,40,r-4,gradient(c,0,3,0,23,['#ffffff23','#ffffff00']))
  return canvas
}
function die(n){
  const canvas=createCanvas(200,200),c=canvas.getContext('2d')
  box(c,12,16,178,180,35,'#020932c2')
  box(c,10,8,178,174,34,'#192c65')
  box(c,14,8,170,170,32,gradient(c,11,0,183,0,['#728fce','#a5b8ed','#839cd1','#435588']))
  box(c,20,4,158,156,29,gradient(c,57,0,157,164,['#fff','#ecf6ff','#ced6f2']))
  box(c,24,7,150,145,26,gradient(c,53,7,60,148,['#fff','#ffffff22']))
  for(const dot of [[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n]){
    const x=55+(dot%3)*44,y=39+Math.floor(dot/3)*43
    oval(c,x,y+2,17,17,'white')
    oval(c,x,y,17,17,gradient(c,x,y-14,x,y+17,['#010320','#192a53']))
    oval(c,x,y+2,13,12,'#0b122f')
  }
  return canvas
}
function stage(){
  const canvas=createCanvas(1024,280),c=canvas.getContext('2d')
  const edge=gradient(c,60,0,950,0,['#071438','#234f98','#0d255c','#234f98','#071438'])
  oval(c,512,165,496,111,'#02092188')
  oval(c,512,150,468,102,edge,'#020821',12)
  oval(c,512,134,467,102,edge,'#00bcff',8)
  const top=glow(c,510,114,453,['#5790f4','#1d397a','#142862'])
  c.save()
  c.shadowColor='#5eddff'
  c.shadowBlur=24
  oval(c,512,108,464,98,top,'#c3fcff',9)
  c.restore()
  oval(c,512,108,421,84,'#ffffff0a','#4bcfff',7)
  oval(c,512,108,388,69,'#0788ff50','#ffffff5c',3)
  oval(c,512,106,230,37,'#020b3f55')
  oval(c,512,115,197,24,'#030d35aa')
  return canvas
}
function spotlight(){
  const canvas=createCanvas(512,512),c=canvas.getContext('2d')
  c.fillStyle=glow(c,256,256,256,['#7df5ffff','#319cffbd','#185df482','#1849f500'])
  c.fillRect(0,0,512,512)
  for(let i=0;i<22;i++){
    c.save()
    c.translate(256,256)
    c.rotate(i*.2856)
    c.beginPath()
    c.moveTo(0,0)
    c.lineTo(-13,-254)
    c.lineTo(12,-254)
    c.fillStyle=gradient(c,0,-248,0,-75,['#adfaff00','#b7ffff2b'])
    c.fill()
    c.restore()
  }
  return canvas
}
function shade(id){
  const canvas=createCanvas(640,480),c=canvas.getContext('2d')
  c.fillStyle=gradient(c,0,0,0,480,id==='shot'?['#030825c2','#050d3000','#050d3000','#050d3008','#030726a3']:
    ['#01062280','#050d3033','#050d3014','#050d3056','#01051dc4'])
  c.fillRect(0,0,640,480)
  if(id!=='shot'){
    const shade=c.createLinearGradient(0,0,640,0)
    for(const [p,col] of [[0,'#030822d7'],[.165,'#03092ca8'],[.29,'#03082c00'],[.71,'#03082c00'],[.83,'#03092ca8'],[1,'#030822d7']])shade.addColorStop(p,col)
    c.fillStyle=shade
    c.fillRect(0,0,640,480)
  }
  return canvas
}
export function hudArt(save){
  save('panel',skin('panel','#203d7a','#0c173e','#050c2a','#577bc0'))
  save('primary',skin('gold','#ffe974','#ffb914','#ce6012','#fff499'))
  save('action',skin('blue','#3e8bff','#1044c4','#0c236a','#79d7ff'))
  save('stage',stage())
  save('spotlight',spotlight())
  save('vignette',shade('arena'))
  save('gradient',shade('shot'))
  for(let i=1;i<=6;i++)save('die'+i,die(i))
}
