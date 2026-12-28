import { drawPlayer } from './player.js'

// Frame the same illustration used on the court down to the top of the jersey.
export function portrait(canvas, look, i) {
  const c=canvas.getContext('2d')
  const {width:w,height:h}=canvas
  const tail=look.hair==='ponytail'
  const size=Math.min(h*1.49,w*(tail ? 1.16 : 1.29))
  c.clearRect(0,0,w,h)
  drawPlayer(c,w*(tail ? .59 : .5),h*.94+size*.415,size,{look,number:i+1,bounce:1})
}
