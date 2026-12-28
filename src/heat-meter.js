export function refreshHeat(p) {
  const button=document.getElementById('heat')
  const slots=button.children
  for (let i=0;i<slots.length;i++) slots[i].classList.toggle('lit',i<p.heat)
  button.classList.toggle('full',p.heat===slots.length)
  button.title='Heat Meter · '+p.heat+' of '+slots.length+' flames · View rewards'
  button.setAttribute('aria-label',button.title)
}
