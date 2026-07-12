import '@fontsource-variable/fredoka'
import '../shared.css'

/* ============================================================
   Elements — a falling-sand toy.
   Uint8 grid at ~4css-px cells, rendered via ImageData at sim
   resolution then upscaled crisp (imageSmoothingEnabled=false).
   ============================================================ */

const canvas = document.getElementById('game')
const ctx = canvas.getContext('2d')
const stage = canvas.parentElement
const simCanvas = document.createElement('canvas')
const simCtx = simCanvas.getContext('2d')
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

/* element ids */
const EMPTY = 0, SAND = 1, WATER = 2, STONE = 3, PLANT = 4, FIRE = 5, STEAM = 6, EMBER = 7

const NX = [1, -1, 0, 0]
const NY = [0, 0, 1, -1]
const OX = [1, -1, 0, 0, 1, 1, -1, -1]
const OY = [0, 0, 1, -1, 1, -1, 1, -1]

/* ---------- colors (Uint32 ABGR for little-endian ImageData) ---------- */
const SHADES = 32
const cl = (n) => (n < 0 ? 0 : n > 255 ? 255 : n | 0)
const rgb = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0
const BG = rgb(12, 7, 20) // matches --bg
const lut = new Uint32Array(8 * SHADES)
function shadesFor(el, r, g, b, amp) {
  for (let v = 0; v < SHADES; v++) {
    const f = 1 + ((v - 16) / 16) * amp
    lut[el * SHADES + v] = rgb(cl(r * f), cl(g * f), cl(b * f))
  }
}
lut.fill(BG, EMPTY * SHADES, EMPTY * SHADES + SHADES)
shadesFor(SAND, 226, 190, 118, 0.14)
shadesFor(WATER, 52, 122, 226, 0.12)
shadesFor(STONE, 106, 106, 124, 0.13)
shadesFor(PLANT, 74, 172, 90, 0.2)
shadesFor(STEAM, 142, 152, 176, 0.12)
const fireRamp = new Uint32Array(51) // indexed by remaining life
for (let i = 0; i <= 50; i++) {
  const t = i / 50
  fireRamp[i] = rgb(cl(205 + 50 * t), cl(66 + 184 * t * t), cl(24 + 86 * t * t * t))
}
const emberRamp = new Uint32Array(13) // brief glow left behind by fire
for (let i = 0; i <= 12; i++) {
  const t = i / 12
  emberRamp[i] = rgb(cl(42 + 160 * t), cl(14 + 52 * t), cl(16 + 20 * t))
}

/* ---------- grid + resize ---------- */
let W = 0, H = 0, cols = 0, rows = 0
let grid, life, shade, moved, img, px

function resize() {
  W = stage.clientWidth
  H = stage.clientHeight
  canvas.width = W * devicePixelRatio
  canvas.height = H * devicePixelRatio
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
  ctx.imageSmoothingEnabled = false
  let cell = 4
  if ((W / cell) * (H / cell) > 64000) cell = Math.ceil(Math.sqrt((W * H) / 64000))
  const nc = Math.max(8, Math.floor(W / cell))
  const nr = Math.max(8, Math.floor(H / cell))
  if (nc === cols && nr === rows) return
  const old = grid ? { grid, life, shade, cols, rows } : null
  cols = nc
  rows = nr
  grid = new Uint8Array(cols * rows)
  life = new Uint16Array(cols * rows)
  shade = new Uint8Array(cols * rows)
  moved = new Uint8Array(cols * rows)
  simCanvas.width = cols
  simCanvas.height = rows
  img = simCtx.createImageData(cols, rows)
  px = new Uint32Array(img.data.buffer)
  if (old) {
    // keep the world, anchored to the floor
    const dy = old.rows - rows
    const w = Math.min(cols, old.cols)
    for (let y = 0; y < rows; y++) {
      const oy = y + dy
      if (oy < 0 || oy >= old.rows) continue
      grid.set(old.grid.subarray(oy * old.cols, oy * old.cols + w), y * cols)
      life.set(old.life.subarray(oy * old.cols, oy * old.cols + w), y * cols)
      shade.set(old.shade.subarray(oy * old.cols, oy * old.cols + w), y * cols)
    }
  }
}

/* ---------- cell helpers ---------- */
function move(i, j) {
  grid[j] = grid[i]
  life[j] = life[i]
  shade[j] = shade[i]
  grid[i] = EMPTY
  life[i] = 0
  moved[j] = 1
}
function swap(i, j) {
  const g = grid[i]; grid[i] = grid[j]; grid[j] = g
  const l = life[i]; life[i] = life[j]; life[j] = l
  const s = shade[i]; shade[i] = shade[j]; shade[j] = s
  moved[i] = 1
  moved[j] = 1
}
function put(i, el, lf) {
  grid[i] = el
  life[i] = lf
  shade[i] = (Math.random() * 256) | 0
  moved[i] = 1
}

/* ---------- per-element rules ---------- */
function updateSand(x, y, i) {
  if (y + 1 >= rows) return
  const b = i + cols
  const be = grid[b]
  if (be === EMPTY) { move(i, b); return }
  if ((be === WATER || be === STEAM) && !moved[b]) { swap(i, b); return } // sinks through
  let dx = Math.random() < 0.5 ? 1 : -1
  for (let n = 0; n < 2; n++, dx = -dx) {
    const nx = x + dx
    if (nx < 0 || nx >= cols) continue
    const j = b + dx
    const je = grid[j]
    if (je === EMPTY) { move(i, j); return }
    if (je === WATER && !moved[j]) { swap(i, j); return }
  }
}

function updateWater(x, y, i) {
  if (y + 1 < rows) {
    const b = i + cols
    const be = grid[b]
    if (be === EMPTY) { move(i, b); return }
    if (be === STEAM && !moved[b]) { swap(i, b); return }
    let dx = Math.random() < 0.5 ? 1 : -1
    for (let n = 0; n < 2; n++, dx = -dx) {
      const nx = x + dx
      if (nx < 0 || nx >= cols) continue
      if (grid[b + dx] === EMPTY && grid[i + dx] === EMPTY) { move(i, b + dx); return }
    }
  }
  // spread sideways (dispersal up to 4 cells)
  let dx = Math.random() < 0.5 ? 1 : -1
  for (let n = 0; n < 2; n++, dx = -dx) {
    let steps = 0
    for (let s = 1; s <= 4; s++) {
      const nx = x + dx * s
      if (nx < 0 || nx >= cols) break
      if (grid[i + dx * s] !== EMPTY) break
      steps = s
    }
    if (steps > 0) { move(i, i + dx * steps); return }
  }
  // settled water shimmers a little (decorative — off for reduced motion)
  if (!reduceMotion && Math.random() < 0.05) shade[i] = (shade[i] + 24) & 255
}

function updatePlant(x, y) {
  if (Math.random() >= 0.3) return
  // taste one random neighbour; if it's water, drink it and grow
  const r = (Math.random() * 4) | 0
  const nx = x + NX[r]
  const ny = y + NY[r]
  if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) return
  const j = ny * cols + nx
  if (grid[j] === WATER) put(j, PLANT, 0)
}

function updateFire(x, y, i) {
  if (life[i] <= 1) { grid[i] = EMBER; life[i] = 4 + ((Math.random() * 9) | 0); return }
  life[i]--
  for (let k = 0; k < 8; k++) {
    const nx = x + OX[k]
    const ny = y + OY[k]
    if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue
    const j = ny * cols + nx
    const je = grid[j]
    if (je === PLANT) {
      if (Math.random() < 0.25) { grid[j] = FIRE; life[j] = 30 + ((Math.random() * 25) | 0); moved[j] = 1 }
    } else if (je === WATER) {
      put(j, STEAM, (Math.random() * 30) | 0) // boil it off…
      life[i] = 1 // …at the cost of the flame
      return
    }
  }
  // flicker upward
  if (y > 0 && Math.random() < 0.6) {
    const r = Math.random()
    const dx = r < 0.25 ? -1 : r < 0.5 ? 1 : 0
    const nx = x + dx
    if (nx >= 0 && nx < cols && grid[i - cols + dx] === EMPTY) move(i, i - cols + dx)
  }
}

function updateSteam(x, y, i) {
  const lf = ++life[i]
  if (lf > 150 && Math.random() < 0.02) { grid[i] = WATER; life[i] = 0; return } // condense
  if (y > 0 && Math.random() < 0.85) {
    const r = Math.random()
    const dx = r < 0.3 ? -1 : r < 0.6 ? 1 : 0
    const nx = x + dx
    if (nx >= 0 && nx < cols && grid[i - cols + dx] === EMPTY) { move(i, i - cols + dx); return }
  }
  if (Math.random() < 0.5) {
    const dx = Math.random() < 0.5 ? 1 : -1
    const nx = x + dx
    if (nx >= 0 && nx < cols && grid[i + dx] === EMPTY) move(i, i + dx)
  }
}

/* ---------- simulation step ---------- */
function step() {
  moved.fill(0)
  // falling / settling things: bottom-up
  for (let y = rows - 1; y >= 0; y--) {
    const ltr = Math.random() < 0.5
    const row = y * cols
    for (let k = 0; k < cols; k++) {
      const x = ltr ? k : cols - 1 - k
      const i = row + x
      if (moved[i]) continue
      const el = grid[i]
      if (el === SAND) updateSand(x, y, i)
      else if (el === WATER) updateWater(x, y, i)
      else if (el === PLANT) updatePlant(x, y)
    }
  }
  // rising things: top-down
  for (let y = 0; y < rows; y++) {
    const ltr = Math.random() < 0.5
    const row = y * cols
    for (let k = 0; k < cols; k++) {
      const x = ltr ? k : cols - 1 - k
      const i = row + x
      if (moved[i]) continue
      const el = grid[i]
      if (el === FIRE) updateFire(x, y, i)
      else if (el === STEAM) updateSteam(x, y, i)
      else if (el === EMBER) {
        if (life[i] <= 1) { grid[i] = EMPTY; life[i] = 0 } else life[i]--
      }
    }
  }
}

/* ---------- painting ---------- */
const EL = { sand: SAND, water: WATER, stone: STONE, plant: PLANT, fire: FIRE, steam: STEAM, erase: EMPTY }
const paint = { el: SAND, brush: 3, active: false, show: false, x: 0, y: 0, px: 0, py: 0 }

function applyCell(cx, cy) {
  if (cx < 0 || cx >= cols || cy < 0 || cy >= rows) return
  const j = cy * cols + cx
  const cur = grid[j]
  const el = paint.el
  if (el === EMPTY) {
    if (cur !== EMPTY) { grid[j] = EMPTY; life[j] = 0 }
    return
  }
  if (cur === el) return
  if (el === FIRE) {
    if (cur === PLANT) put(j, FIRE, 30 + ((Math.random() * 25) | 0))
    else if ((cur === EMPTY || cur === STEAM) && Math.random() < 0.55) put(j, FIRE, 30 + ((Math.random() * 25) | 0))
  } else if (el === SAND) {
    if (cur === EMPTY || cur === WATER || cur === STEAM) put(j, SAND, 0)
  } else if (el === WATER) {
    if (cur === EMPTY || cur === STEAM) put(j, WATER, 0)
  } else if (el === STEAM) {
    if (cur === EMPTY && Math.random() < 0.7) put(j, STEAM, (Math.random() * 40) | 0)
  } else if (el === STONE) {
    if (cur === EMPTY || cur === WATER || cur === STEAM) put(j, STONE, 0)
  } else if (el === PLANT) {
    if (cur === EMPTY || cur === WATER || cur === STEAM) put(j, PLANT, 0)
  }
}

function stamp(cx, cy) {
  const r = paint.brush
  const rr = (r - 0.4) * (r - 0.4)
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > rr) continue
      applyCell(cx + dx, cy + dy)
    }
  }
}

function paintLine(x0, y0, x1, y1) {
  const cw = W / cols
  const ch = H / rows
  const dist = Math.hypot(x1 - x0, y1 - y0)
  const steps = Math.max(1, Math.ceil(dist / (Math.min(cw, ch) * 0.6)))
  for (let s = 0; s <= steps; s++) {
    const t = s / steps
    stamp(Math.floor((x0 + (x1 - x0) * t) / cw), Math.floor((y0 + (y1 - y0) * t) / ch))
  }
}

function pos(e) {
  const r = canvas.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return
  canvas.setPointerCapture(e.pointerId)
  const p = pos(e)
  paint.active = true
  paint.px = p.x
  paint.py = p.y
  paint.show = true
  paint.x = p.x
  paint.y = p.y
  paintLine(p.x, p.y, p.x, p.y)
})
canvas.addEventListener('pointermove', (e) => {
  const p = pos(e)
  if (paint.active) {
    paintLine(paint.px, paint.py, p.x, p.y)
    paint.px = p.x
    paint.py = p.y
  }
  paint.show = true
  paint.x = p.x
  paint.y = p.y
})
function endPaint(e) {
  paint.active = false
  if (e.pointerType !== 'mouse') paint.show = false
}
canvas.addEventListener('pointerup', endPaint)
canvas.addEventListener('pointercancel', endPaint)
canvas.addEventListener('pointerleave', () => { paint.show = false })
canvas.addEventListener('contextmenu', (e) => e.preventDefault())

/* ---------- world generator ---------- */
function seedWorld() {
  grid.fill(EMPTY)
  life.fill(0)
  // rolling stone terrain
  const h = new Float32Array(cols)
  let v = rows * (0.66 + Math.random() * 0.12)
  let slope = 0
  for (let x = 0; x < cols; x++) {
    slope = (slope + (Math.random() - 0.5) * 0.6) * 0.88
    v += slope
    if (v < rows * 0.5) { v = rows * 0.5; slope = Math.abs(slope) }
    if (v > rows * 0.93) { v = rows * 0.93; slope = -Math.abs(slope) }
    h[x] = v
  }
  // scoop a lake basin
  const bw = Math.max(6, (cols * 0.14) | 0)
  const span = Math.max(1, cols - 2 * (bw + 2))
  const bx = bw + 2 + ((Math.random() * span) | 0)
  const rim = Math.min(h[Math.max(0, bx - bw)], h[Math.min(cols - 1, bx + bw)])
  for (let x = Math.max(0, bx - bw); x <= Math.min(cols - 1, bx + bw); x++) {
    const t = (x - bx) / bw
    const scoop = Math.cos((t * Math.PI) / 2)
    h[x] = Math.min(rows - 2, Math.max(h[x], rim) + rows * 0.13 * scoop * scoop)
  }
  // stone below the surface
  for (let x = 0; x < cols; x++) {
    for (let y = Math.ceil(h[x]); y < rows; y++) put(y * cols + x, STONE, 0)
  }
  // pour the lake
  const waterTop = Math.ceil(rim) + 1
  for (let x = Math.max(0, bx - bw); x <= Math.min(cols - 1, bx + bw); x++) {
    for (let y = waterTop; y < Math.ceil(h[x]); y++) {
      if (y >= 0 && y < rows) put(y * cols + x, WATER, 0)
    }
  }
  // sand dunes (away from the lake)
  for (let d = 0; d < 2; d++) {
    let dx0 = (Math.random() * cols) | 0
    for (let tries = 0; tries < 8 && Math.abs(dx0 - bx) < bw + 8; tries++) dx0 = (Math.random() * cols) | 0
    const amp = 4 + Math.random() * 7
    const w = 6 + Math.random() * 10
    for (let xx = Math.max(0, (dx0 - w * 2) | 0); xx <= Math.min(cols - 1, (dx0 + w * 2) | 0); xx++) {
      const g = Math.exp(-((xx - dx0) * (xx - dx0)) / (w * w))
      const hgt = Math.round(amp * g)
      for (let k = 1; k <= hgt; k++) {
        const y = Math.ceil(h[xx]) - k
        if (y >= 0 && y < rows && grid[y * cols + xx] === EMPTY) put(y * cols + xx, SAND, 0)
      }
    }
  }
  // a few optimistic plants on dry land
  let planted = 0
  for (let tries = 0; tries < 40 && planted < 3; tries++) {
    const x = 2 + ((Math.random() * (cols - 4)) | 0)
    if (grid[x] !== EMPTY) continue
    let y = 0
    while (y < rows - 1 && grid[(y + 1) * cols + x] === EMPTY) y++
    if (y >= rows - 1) continue
    const below = grid[(y + 1) * cols + x]
    if (below !== STONE && below !== SAND) continue
    const tall = 3 + ((Math.random() * 3) | 0)
    for (let k = 0; k < tall; k++) {
      const py = y - k
      if (py >= 0 && grid[py * cols + x] === EMPTY) put(py * cols + x, PLANT, 0)
    }
    planted++
  }
  // a pinch of falling sky-stuff for drama
  const sprinkles = ((cols * rows) * 0.004) | 0
  for (let s = 0; s < sprinkles; s++) {
    const x = (Math.random() * cols) | 0
    const y = (Math.random() * rows * 0.3) | 0
    const j = y * cols + x
    if (grid[j] === EMPTY) put(j, Math.random() < 0.7 ? SAND : WATER, 0)
  }
  // shy steam wisps over the lake
  for (let s = 0; s < 25; s++) {
    const x = bx - bw + ((Math.random() * 2 * bw) | 0)
    const y = Math.max(1, waterTop - 2 - ((Math.random() * 6) | 0))
    if (x >= 0 && x < cols && grid[y * cols + x] === EMPTY) put(y * cols + x, STEAM, (Math.random() * 100) | 0)
  }
}

/* ---------- HUD ---------- */
const countEl = document.getElementById('pcount')
const bestEl = document.getElementById('pbest')
const brushEl = document.getElementById('brush')
const brushVal = document.getElementById('brushVal')
const pauseBtn = document.getElementById('pauseBtn')
let paused = false
let best = +(localStorage.getItem('elements.best') || 0)
let bestDirty = false
bestEl.textContent = best

const palBtns = [...document.querySelectorAll('[data-el]')]
palBtns.forEach((b) =>
  b.addEventListener('click', () => {
    paint.el = EL[b.dataset.el]
    palBtns.forEach((o) => o.classList.toggle('is-on', o === b))
  })
)
brushEl.addEventListener('input', () => {
  paint.brush = +brushEl.value
  brushVal.textContent = brushEl.value
})
pauseBtn.addEventListener('click', () => {
  paused = !paused
  pauseBtn.textContent = paused ? '▶ resume' : '⏸ pause'
  pauseBtn.classList.toggle('is-on', paused)
})
document.getElementById('clearBtn').addEventListener('click', () => {
  grid.fill(EMPTY)
  life.fill(0)
})
document.getElementById('seedBtn').addEventListener('click', seedWorld)
addEventListener('pagehide', () => {
  if (bestDirty) localStorage.setItem('elements.best', String(best))
})

/* ---------- render + main loop ---------- */
let frameN = 0
let shownCount = -1
function render() {
  const n = cols * rows
  let count = 0
  for (let i = 0; i < n; i++) {
    const el = grid[i]
    if (el === EMPTY) { px[i] = BG; continue }
    count++
    if (el === FIRE) px[i] = fireRamp[life[i] > 50 ? 50 : life[i]]
    else if (el === EMBER) px[i] = emberRamp[life[i] > 12 ? 12 : life[i]]
    else px[i] = lut[el * SHADES + (shade[i] >> 3)]
  }
  simCtx.putImageData(img, 0, 0)
  ctx.drawImage(simCanvas, 0, 0, W, H)
  if (paint.show) {
    const r = Math.max((paint.brush - 0.25) * (W / cols), 4)
    ctx.beginPath()
    ctx.arc(paint.x, paint.y, r, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.85)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  if (count !== shownCount) {
    shownCount = count
    countEl.textContent = count
    if (count > best) {
      best = count
      bestEl.textContent = best
      bestDirty = true
    }
  }
  if (bestDirty && frameN % 120 === 0) {
    localStorage.setItem('elements.best', String(best))
    bestDirty = false
  }
}

const STEP_MS = 1000 / 60
let last = performance.now()
let acc = 0
function frame(now) {
  requestAnimationFrame(frame)
  acc += Math.min(now - last, 100)
  last = now
  let steps = 0
  while (acc >= STEP_MS && steps < 3) {
    if (!paused) step()
    acc -= STEP_MS
    steps++
  }
  if (acc >= STEP_MS) acc = 0 // drop backlog rather than spiral
  frameN++
  render()
}

/* ---------- go ---------- */
resize()
addEventListener('resize', resize)
seedWorld()
requestAnimationFrame(frame)
