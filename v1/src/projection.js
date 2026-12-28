import { COLS, ROWS, col, row } from './board.js'

// A pinhole camera looking down the court. Positive z goes towards the
// near baseline. Fit the frustum to leave the two control rails clear.
export function projection(w, h, overhead = false) {
  const compact = w < 800 && h > w * 0.91 || h > w * 1.09
  const edge = Math.min(38, Math.max(14, w * 0.024))
  const rail = Math.min(264, Math.max(174, w * .174), h * .345)
  const avail = compact ? w * .89 : (w - 2 * (edge + rail)) * .92
  const space = compact ? Math.min(h * .515, h - 326, w * 1.18) : h * .697
  const depth = Math.max(h * .345, Math.min(space, avail * 1.21))
  const top = compact ? (h - depth) * .53 : h * .54 - depth / 2
  const bottom = top + depth
  const near = Math.min(avail, depth * (overhead ? 1.1 : 1.41))
  const far = near * (overhead ? .84 : compact ? .69 : .565)
  const cx = w / 2
  const scale = far / COLS
  const q = (1 - far / near) / ROWS
  const vz = depth / ROWS * far / near
  // In portrait the play surface is stretched along the baseline axis.
  const pitch = overhead ? 1.12 : .66
  const vertical = Math.cos(pitch) * scale
  const rise = q * Math.tan(pitch)
  function project(x, z, y = 0) {
    const inverse = 1 / (1 - q * z - rise * y)
    return [cx + scale * (x - COLS / 2) * inverse, top + (vz * z - vertical * y) * inverse]
  }
  function pick(px, py) {
    const dy = py - top
    if (dy < 0 || py >= bottom) return null
    const z = dy / (vz + dy * q)
    const x = (px - cx) * (1 - q * z) / scale + COLS / 2
    return x < 0 || x >= COLS || z >= ROWS ? null : Math.floor(z) * COLS + Math.floor(x)
  }
  function tile(cell) {
    const x = col(cell), z = row(cell)
    const [px, py] = project(x + .5, z + .5)
    const width = scale / (1 - q * (z + .5))
    const height = project(x, z + 1)[1] - project(x, z)[1]
    return {x:px, y:py, width, height}
  }
  return { w, h, cx, top, bottom, far, near, project, pick, tile, compact, edge, rail, overhead }
}
