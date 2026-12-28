// Shades run from the lit edge through to the deepest shadow. Saves hold
// palette indices and style IDs, never arbitrary colors or markup.
function palette(name, shine, base, shadow, deep) {
  return { name, shine, base, shadow, deep }
}

export const SKINS = [
  palette('Light', '#fff1d8', '#ffd7b5', '#d38e74', '#924950'),
  palette('Peach', '#ffe4c1', '#f4b785', '#c57052', '#853740'),
  palette('Golden', '#ffcf8c', '#df9453', '#ae5733', '#763138'),
  palette('Warm brown', '#ed9d66', '#c27344', '#91402c', '#492039'),
  palette('Brown', '#cc8254', '#975338', '#693121', '#3e1b2f'),
  palette('Deep brown', '#a56546', '#6f3929', '#4c241f', '#2d1922'),
]
export const HAIR_COLORS = [
  palette('Black', '#4b4766', '#242033', '#151428', '#0e0e1c'),
  palette('Brown', '#9a6042', '#603421', '#41202a', '#291323'),
  palette('Auburn', '#fe9e51', '#c05426', '#862e21', '#48212a'),
  palette('Blond', '#fff3a1', '#efb843', '#c57b23', '#843b21'),
  palette('Violet', '#caabff', '#9862ed', '#5833bc', '#29145e'),
]
export const COLORS = ['#3182ff', '#fa4263', '#14ca9a', '#ab69ff', '#ff7a24', '#ffd232', '#f6f9ff', '#25304b']
// Team markers stay consistent even if two players choose identical uniforms.
export const teamColor = id => COLORS[id-1]
export const COLOR_NAMES = ['Blue', 'Red', 'Green', 'Purple', 'Orange', 'Yellow', 'White', 'Midnight']
export const HAIRSTYLES = ['curls','fade','swoop','braids','puffs','ponytail']
export const SHOES = ['court','high','speed','retro']

const presets = [
  {gender:'boy',  skin:3, hair:'curls',    hairColor:0, uniform:0, shoes:'high',  shoeColor:0},
  {gender:'girl', skin:1, hair:'ponytail', hairColor:1, uniform:1, shoes:'court', shoeColor:1},
  {gender:'girl', skin:5, hair:'puffs',    hairColor:0, uniform:2, shoes:'speed', shoeColor:5},
  {gender:'boy',  skin:2, hair:'swoop',    hairColor:2, uniform:3, shoes:'retro', shoeColor:6},
  {gender:'girl', skin:4, hair:'braids',   hairColor:0, uniform:4, shoes:'high',  shoeColor:7},
  {gender:'boy',  skin:1, hair:'fade',     hairColor:3, uniform:5, shoes:'speed', shoeColor:0},
  {gender:'boy',  skin:5, hair:'braids',   hairColor:1, uniform:6, shoes:'retro', shoeColor:4},
  {gender:'girl', skin:2, hair:'curls',    hairColor:4, uniform:7, shoes:'court', shoeColor:3},
  {gender:'girl', skin:0, hair:'swoop',    hairColor:2, uniform:0, shoes:'speed', shoeColor:1},
  {gender:'boy',  skin:4, hair:'ponytail', hairColor:0, uniform:1, shoes:'high',  shoeColor:5},
]

export function defaultLook(i=0) {
  return {...presets[i]}
}

// Keep jerseys distinct while colors last. For a larger lineup, pair a
// repeated color with a different hairstyle so the players stay recognizable.
export function randomLook(others=[], random=Math.random) {
  const index=choices=>Math.floor(random()*choices.length)
  const pick=choices=>choices[index(choices)]
  const colors=COLORS.map((_,i)=>i)
  const unused=colors.filter(i=>!others.some(look=>look.uniform===i))
  const uniform=pick(unused.length ? unused : colors)
  const styles=HAIRSTYLES.filter(hair=>!others.some(look=>look.uniform===uniform && look.hair===hair))
  return {
    gender:pick(['boy','girl']), skin:index(SKINS), hair:pick(styles),
    hairColor:index(HAIR_COLORS), uniform, shoes:pick(SHOES), shoeColor:index(COLORS),
  }
}

// Pre-picker saves have no look at all. Preserve the game and supply a
// player-specific default for each absent or unrecognized field.
export function restoreLook(look, i) {
  const result = defaultLook(i)
  if (!look) return result
  for (const [key,choices] of Object.entries({
    gender:['boy','girl'], hair:HAIRSTYLES, shoes:SHOES,
  })) {
    if (choices.includes(look[key])) result[key] = look[key]
  }
  for (const [key,choices] of Object.entries({
    skin:SKINS, hairColor:HAIR_COLORS, uniform:COLORS, shoeColor:COLORS,
  })) {
    const n=look[key]
    if (Number.isInteger(n) && n >= 0 && n < choices.length) result[key] = n
  }
  return result
}
