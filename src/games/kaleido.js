import '@fontsource-variable/fredoka'
import '../shared.css'

const canvas = document.getElementById('game')
const ctx = canvas.getContext('2d')
const stage = canvas.parentElement

// separate paint layer so the fade doesn't erase the background
let paint = document.createElement('canvas')
let pctx = paint.getContext('2d')

let W = 0, H = 0
function resize() {
  const old = paint
  W = stage.clientWidth
  H = stage.clientHeight
  canvas.width = W * devicePixelRatio
  canvas.height = H * devicePixelRatio
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
  paint = document.createElement('canvas')
  paint.width = canvas.width
  paint.height = canvas.height
  pctx = paint.getContext('2d')
  pctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
  pctx.lineCap = 'round'
  pctx.lineJoin = 'round'
  if (old.width) pctx.drawImage(old, 0, 0, old.width / devicePixelRatio, old.height / devicePixelRatio)
}
resize()
addEventListener('resize', resize)

const segsEl = document.getElementById('segs')
const segsVal = document.getElementById('segsVal')
segsEl.addEventListener('input', () => (segsVal.textContent = segsEl.value))

let fade = true
const fadeBtn = document.getElementById('fadeBtn')
fadeBtn.addEventListener('click', () => {
  fade = !fade
  fadeBtn.classList.toggle('is-on', fade)
})

/* ink mode: auto rainbow, or a colour of your choosing */
const INK_KEY = 'kaleido.ink'
const rainbowBtn = document.getElementById('rainbowBtn')
const colorInput = document.getElementById('inkColor')
const swatches = [...document.querySelectorAll('.swatch')]
let rainbow = true
let ink = { h: 190, s: 85, l: 62 } // recomputed whenever a colour is picked

function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  let h = 0
  let s = 0
  if (d > 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    if (max === r) h = ((g - b) / d + 6) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
  }
  return { h, s: s * 100, l: l * 100 }
}

function syncInkUI() {
  rainbowBtn.classList.toggle('is-on', rainbow)
  for (const s of swatches) {
    s.classList.toggle('is-on', !rainbow && s.dataset.c.toLowerCase() === colorInput.value.toLowerCase())
  }
}

function saveInk() {
  localStorage.setItem(INK_KEY, JSON.stringify({ rainbow, color: colorInput.value }))
}

function pickInk(hex) {
  rainbow = false
  colorInput.value = hex
  ink = hexToHsl(hex)
  syncInkUI()
  saveInk()
}

rainbowBtn.addEventListener('click', () => {
  rainbow = true
  syncInkUI()
  saveInk()
})
colorInput.addEventListener('input', () => pickInk(colorInput.value))
for (const s of swatches) s.addEventListener('click', () => pickInk(s.dataset.c))

// restore last session's ink
try {
  const saved = JSON.parse(localStorage.getItem(INK_KEY) || 'null')
  if (saved) {
    rainbow = !!saved.rainbow
    if (/^#[0-9a-fA-F]{6}$/.test(saved.color)) colorInput.value = saved.color
  }
} catch { /* corrupted jar of ink — start fresh */ }
ink = hexToHsl(colorInput.value)
syncInkUI()

document.getElementById('clearBtn').addEventListener('click', () => {
  pctx.clearRect(0, 0, W, H)
})

document.getElementById('saveBtn').addEventListener('click', () => {
  // compose on dark background for export
  const out = document.createElement('canvas')
  out.width = paint.width
  out.height = paint.height
  const octx = out.getContext('2d')
  octx.fillStyle = '#0c0714'
  octx.fillRect(0, 0, out.width, out.height)
  octx.drawImage(paint, 0, 0)
  const a = document.createElement('a')
  a.download = 'kaleido.png'
  a.href = out.toDataURL('image/png')
  a.click()
})

let hue = Math.random() * 360
let wobble = 0
let drawing = false
let prev = null

function toLocal(e) {
  const r = canvas.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

canvas.addEventListener('pointerdown', (e) => {
  drawing = true
  prev = toLocal(e)
  canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove', (e) => {
  if (!drawing) return
  const cur = toLocal(e)
  strokeMirrored(prev, cur)
  prev = cur
})
addEventListener('pointerup', () => { drawing = false; prev = null })

function strokeMirrored(a, b) {
  const n = parseInt(segsEl.value)
  const cx = W / 2
  const cy = H / 2
  const speed = Math.hypot(b.x - a.x, b.y - a.y)
  const width = Math.max(2, 13 - speed * 0.28)
  if (rainbow) {
    hue = (hue + 1.4) % 360
    pctx.strokeStyle = `hsl(${hue} 90% 65%)`
    pctx.shadowColor = `hsl(${hue} 90% 60%)`
  } else {
    // fixed ink still breathes: hue wobbles ±6, lightness rides stroke speed ±10
    wobble += 0.3
    const h = ink.h + Math.sin(wobble) * 6
    const l = Math.min(92, Math.max(12, ink.l + Math.max(-10, Math.min(10, speed * 0.7 - 10))))
    pctx.strokeStyle = `hsl(${h} ${ink.s}% ${l}%)`
    pctx.shadowColor = `hsl(${ink.h} ${ink.s}% ${Math.max(30, ink.l - 5)}%)`
  }
  pctx.shadowBlur = 10
  pctx.lineWidth = width

  const ax = a.x - cx, ay = a.y - cy
  const bx = b.x - cx, by = b.y - cy

  for (let i = 0; i < n; i++) {
    const ang = (i * Math.PI * 2) / n
    const cos = Math.cos(ang), sin = Math.sin(ang)
    // rotated copy
    pctx.beginPath()
    pctx.moveTo(cx + ax * cos - ay * sin, cy + ax * sin + ay * cos)
    pctx.lineTo(cx + bx * cos - by * sin, cy + bx * sin + by * cos)
    pctx.stroke()
    // mirrored copy (reflect y before rotating)
    pctx.beginPath()
    pctx.moveTo(cx + ax * cos + ay * sin, cy + ax * sin - ay * cos)
    pctx.lineTo(cx + bx * cos + by * sin, cy + bx * sin - by * cos)
    pctx.stroke()
  }
  pctx.shadowBlur = 0
}

/* render loop: background + optional slow fade of the paint layer */
let frame = 0
function tick() {
  requestAnimationFrame(tick)
  frame++

  if (fade && frame % 6 === 0) {
    // erode the paint layer very slowly
    pctx.save()
    pctx.setTransform(1, 0, 0, 1, 0, 0)
    pctx.globalCompositeOperation = 'destination-out'
    pctx.fillStyle = 'rgba(0, 0, 0, 0.02)'
    pctx.fillRect(0, 0, paint.width, paint.height)
    pctx.restore()
  }

  ctx.fillStyle = '#0c0714'
  ctx.fillRect(0, 0, W, H)

  // faint guide rings
  ctx.save()
  ctx.strokeStyle = 'rgba(253, 164, 175, 0.05)'
  ctx.lineWidth = 1
  for (const r of [120, 240, 380]) {
    ctx.beginPath()
    ctx.arc(W / 2, H / 2, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()

  ctx.drawImage(paint, 0, 0, W, H)
}
requestAnimationFrame(tick)
