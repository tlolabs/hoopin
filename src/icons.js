const paths = {
  sound:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5Z" fill="currentColor"/><path d="M15.5 8.3a5.5 5.5 0 0 1 0 7.4M18.5 4.7a10 10 0 0 1 0 14.6"/>',
  mute:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5Z" fill="currentColor"/><path d="m16 9 6 6m-6 0 6-6"/>',
  camera:'<path d="M2 8q0-2 2-2h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2Z"/><circle cx="12" cy="13" r="4"/>',
  palette:'<path d="M12 2a10 10 0 1 0 0 20c4 0 .5-4 3-5.6 1.7-1.1 7 1.8 7-4.4A10 10 0 0 0 12 2Z"/><path d="M7 14h.01M7.6 9h.01M12.3 6.6h.01M17 10h.01" stroke-width="3.2"/>',
  help:'<path d="M7 8a5 5 0 1 1 8 3.6Q12 13.5 12 15m0 5v.1" stroke-width="3.6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  trophy:'<path d="M7 5H2q0 8 6 8m9-8h5q0 8-6 8M12 15v5m-4 1h8"/><path fill="currentColor" d="M6 3h12q0 12-6 12T6 3"/>',
  users:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2c0-6 14-6 14 0v2M16 4a4 4 0 0 1 0 8m3 3q4 1 3 6"/>',
  edit:'<path d="m4 16 13-13 4 4L8 20l-5 1Z M14 6l4 4"/>',
  bolt:'<path fill="currentColor" d="M13 2 4 14h7l-1 8 10-13h-8Z"/>',
  flame:'<path d="M10 1.5C12 8 5 8 7 14Q4 13 4 9C-1 17 6 22.5 12 22.5C20 22.5 24 15 19 8Q19 11 16 12Q18 5 10 1.5Z" fill="var(--fire,currentColor)" stroke-width="1.65"/><path d="M12 21C7 21 8 16 11 14Q11 16 12 16Q14 14 13 11C17 15 17 21 12 21Z" fill="var(--ember,#fff3a1)" stroke="none"/>',
  star:'<path d="M12 2 15.1 8.6 22.4 9.5 17 14.5 18.4 21.7 12 18.1 5.6 21.7 7 14.5 1.6 9.5 8.9 8.6Z" fill="currentColor" stroke-width="1.5"/>',
  alert:'<path d="m12 4 .01 9m0 6v.2" stroke-width="4.8"/>',
  flag:'<path d="M5 22V3m0 1q4-2 8 0t7-1v10q-3 3-7 1t-8 0Z" fill="currentColor"/>',
  check:'<path d="m4 12 5 5L20 6" stroke-width="3.6"/>',
  jersey:'<path d="M8 2Q12 10 16 2l4 1q-2 6 2 9l-1 10H3L2 12Q6 9 4 3Z" stroke="#071536" stroke-width="1.4" fill="currentColor"/><path d="M6 3q6 11 12 0M4 19.5h16" stroke="#fff" stroke-width="1.2"/>',
  ball:'<circle cx="12" cy="12" r="10.7" fill="currentColor" stroke="#101332" stroke-width="1.35"/><path transform="rotate(-28 12 12)" d="M1 12h22M12 1v22M5 4q9 7 0 16M19 4q-9 7 0 16" stroke="#101332" stroke-width="1.6"/>',
}
export const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>'

const dots = [[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
function face(n, side) {
  return '<span class="face '+side+'">'+dots[n].map(i =>
    '<i style="grid-column:'+(i%3+1)+';grid-row:'+(1+Math.floor(i/3))+'"></i>').join('')+'</span>'
}
export function dice(values, counted = -1) {
  return values.map((n,i) => '<div class="die'+(i===counted?' counted':'')+'">' + face(n,'front') +
    face(n===1||n===6?4:1,'top') + face(n===2||n===5?3:2,'side') + '</div>').join('')
}
