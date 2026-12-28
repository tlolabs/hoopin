// Bake the original vector illustration style into textures used directly
// by Godot's native and web renderers. Works offline after npm ci.
import {createCanvas,loadImage,GlobalFonts} from '@napi-rs/canvas'
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {icon} from '../v1/src/icons.js'
import {drawBall,playerLayers} from './art/player.js'
import {boardArt} from './art/court.js'

const output='godot/art/'
const save=(file,canvas)=>writeFileSync(output+file+'.png',canvas.toBuffer('image/png'))
// Unpack the OFL web font tables into standard sfnt files for Godot.
function unpack(name,style,file) {
  const src='node_modules/@fontsource/'+name+'/'
  const data=readFileSync(src+'files/'+name+'-latin-'+style+'.woff')
  if (data.toString('ascii',0,4)!=='wOFF') throw Error('Invalid web font')
  const out=Buffer.alloc(data.readUInt32BE(16)), n=data.readUInt16BE(12)
  const exp=Math.floor(Math.log2(n)), range=16*(2**exp)
  data.copy(out,0,4,8)
  ;[n,range,exp,n*16-range].forEach((value,i)=>out.writeUInt16BE(value,4+i*2))
  let at=12+16*n
  for(let i=0;i<n;i++){
    const p=44+20*i, q=12+16*i
    const start=data.readUInt32BE(p+4), size=data.readUInt32BE(p+8), original=data.readUInt32BE(p+12)
    const chunk=data.subarray(start,start+size)
    data.copy(out,q,p,p+4)
    data.copy(out,q+4,p+16,p+20)
    out.writeUInt32BE(at,q+8)
    out.writeUInt32BE(original,q+12)
    ;(size===original?chunk:inflateSync(chunk)).copy(out,at)
    at+=(original+3)&~3
  }
  writeFileSync('godot/fonts/'+file+'.ttf',out)
  copyFileSync(src+'LICENSE','godot/fonts/'+file+'-OFL.txt')
  GlobalFonts.register(out,file)
}
unpack('barlow-condensed','900-italic','Display')
unpack('barlow','900-italic','Barlow')
unpack('nunito-sans','800-normal','Nunito')

const parts=[]
playerLayers((key,draw)=>{
  const canvas=createCanvas(448,448),ctx=canvas.getContext('2d')
  ctx.translate(224,24)
  ctx.scale(4,4)
  ctx.lineJoin=ctx.lineCap='round'
  draw(ctx)
  const {data}=ctx.getImageData(0,0,448,448)
  let x=448,y=448,right=0,bottom=0
  for(let i=0;i<data.length;i+=4){
    if(data[i+3]===0) continue
    const u=(i/4)%448, v=Math.floor(i/(4*448))
    x=Math.min(x,u)
    y=Math.min(y,v)
    right=Math.max(right,u+1)
    bottom=Math.max(bottom,v+1)
  }
  if(x>=right||y>=bottom)throw Error('Blank layer '+key)
  parts.push({key,canvas,x,y,w:right-x,h:bottom-y})
})
let left=0,top=0,row=0
const index={}
for(const p of parts.sort((a,b)=>b.h-a.h)){
  if(left+p.w>2048){top+=row+2;left=row=0}
  index[p.key]=[left,top,p.w,p.h,p.x,p.y]
  row=Math.max(row,p.h)
  left+=p.w+2
}
const atlas=createCanvas(2048,top+row),ctx=atlas.getContext('2d')
for(const p of parts){
  const [u,v]=index[p.key]
  ctx.drawImage(p.canvas,p.x,p.y,p.w,p.h,u,v,p.w,p.h)
}
save('players',atlas)
writeFileSync(output+'players.json',JSON.stringify(index,null,1)+'\n')

const additions={
  prev:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',
  plus:'<path d="M4 12H20M12 4V20"/>',minus:'<path d="M4 12H20"/>',
  back:'<path d="M21 12H3m7-7-7 7 7 7"/>',
  aim:'<circle cx="12" cy="12" r="8"/><path d="M12 1v6M12 17v6M1 12h6M17 12h6"/>',
  lock:'<path d="M6 10H18V21H6ZM8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  shuffle:'<rect x="3" y="3" width="18" height="18" rx="4"/><path stroke-width="3" d="M8 8h.1M12 12h.1M16 16h.1M8 16h.1M16 8h.1"/>',
  play:'<path d="m7 4 12 8-12 8Z" fill="#fff"/>',
  eye:'<path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/>',
}
const icons=['sound','mute','camera','palette','help','close','trophy','users','edit','bolt','flame','star','alert','flag','check','jersey','ball',...Object.keys(additions)]
const symbols=createCanvas(8*96,Math.ceil(icons.length/8)*96)
for(const [n,name] of icons.entries()){
  const xml=(additions[name]?icon('none').replace('undefined',additions[name]):icon(name))
    .replace('<svg ', '<svg width="96" height="96" xmlns="http://www.w3.org/2000/svg" ')
    .replaceAll('var(--fire,currentColor)','#ff7b14').replaceAll('var(--ember,#fff3a1)','#fff38c').replaceAll('currentColor','#fff')
  symbols.getContext('2d').drawImage(await loadImage(Buffer.from(xml)),n%8*96,Math.floor(n/8)*96)
}
save('symbols',symbols)
writeFileSync(output+'symbols.json',JSON.stringify(icons)+'\n')
const ball=createCanvas(256,256)
drawBall(ball.getContext('2d'),128,128,128,-.22)
save('ball',ball)
boardArt(save)
import {hudArt} from './art/ui.js'
hudArt(save)
