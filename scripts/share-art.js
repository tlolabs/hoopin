// Versioned branding shared by the game, launch screen and social preview.
import {writeFile,readFile,mkdir} from 'node:fs/promises'
import {createCanvas,loadImage} from '@napi-rs/canvas'
await mkdir('web',{recursive:true})
const render=async (file,width,height=width)=>{
  const canvas=createCanvas(width,height), c=canvas.getContext('2d')
  c.imageSmoothingQuality='high'
  c.drawImage(await loadImage(await readFile(file)),0,0,width,height)
  return canvas
}
const png=async (canvas,file)=>writeFile(file,await canvas.encode('png'))
const mark=await render('assets/wordmark.svg',1376,544)
await png(mark,'godot/art/wordmark.png')
const card=await render('assets/fast-break.png',1200,630)
const c=card.getContext('2d')
c.save()
c.shadowColor='#01042bc0'
c.shadowOffsetY=9
c.shadowBlur=12
c.drawImage(mark,321,0,536,212)
c.restore()
await writeFile('web/hoopin-share.jpg',await card.encode('jpeg',94))
await png(await render('assets/favicon.svg',512),'godot/art/icon.png')
await png(await render('assets/favicon.svg',180),'web/apple-touch-icon.png')
await png(await render('assets/favicon.svg',64),'web/favicon.png')
// PNG-compressed icon directory for browsers that request /favicon.ico.
const icons=await Promise.all([16,32,48,64].map(async s=>(await render('assets/favicon.svg',s)).encode('png')))
const entries=Buffer.alloc(6+16*icons.length)
entries.writeUInt16LE(1,2)
entries.writeUInt16LE(icons.length,4)
let offset=entries.length
icons.forEach((data,i)=>{
  const p=6+16*i
  entries[p]=entries[p+1]=(i+1)*16
  entries.writeUInt16LE(1,p+4)
  entries.writeUInt16LE(32,p+6)
  entries.writeUInt32LE(data.length,p+8)
  entries.writeUInt32LE(offset,p+12)
  offset+=data.length
})
await writeFile('web/favicon.ico', Buffer.concat([entries,...icons]))
