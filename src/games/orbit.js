import '@fontsource-variable/fredoka'
import '../shared.css'

const canvas = document.getElementById('game')
const ctx = canvas.getContext('2d')
const stage = canvas.parentElement

let W = 0, H = 0
function resize() {
  W = stage.clientWidth
  H = stage.clientHeight
  canvas.width = W * devicePixelRatio
  canvas.height = H * devicePixelRatio
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
}
resize()
addEventListener('resize', resize)

const G = 9000            // gravitational strength of the star
const STAR_R = 22
const star = () => ({ x: W / 2, y: H / 2 })

const HUES = [190, 30, 300, 130, 55, 265, 350, 210]
let planets = []
let eaten = 0
let trails = true

// starfield
let stars = []
function makeStars() {
  stars = Array.from({ length: 140 }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: Math.random() * 1.3 + 0.3,
    tw: Math.random() * Math.PI * 2,
  }))
}
makeStars()
addEventListener('resize', makeStars)

function spawn(x, y, vx, vy, r = 4 + Math.random() * 6) {
  planets.push({
    x, y, vx, vy, r,
    m: r * r,
    hue: HUES[(Math.random() * HUES.length) | 0],
    burst: 0,
  })
}

function randomOrbiter() {
  const s = star()
  const ang = Math.random() * Math.PI * 2
  const dist = 90 + Math.random() * Math.min(W, H) * 0.32
  const x = s.x + Math.cos(ang) * dist
  const y = s.y + Math.sin(ang) * dist
  // near-circular orbital velocity, perpendicular to radius
  const v = Math.sqrt(G / dist) * (0.85 + Math.random() * 0.3)
  const dir = Math.random() < 0.5 ? 1 : -1
  spawn(x, y, -Math.sin(ang) * v * dir, Math.cos(ang) * v * dir)
}

/* drag-to-slingshot */
let drag = null
canvas.addEventListener('pointerdown', (e) => {
  const r = canvas.getBoundingClientRect()
  drag = { x0: e.clientX - r.left, y0: e.clientY - r.top, x1: e.clientX - r.left, y1: e.clientY - r.top }
  canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return
  const r = canvas.getBoundingClientRect()
  drag.x1 = e.clientX - r.left
  drag.y1 = e.clientY - r.top
})
canvas.addEventListener('pointerup', () => {
  if (!drag) return
  const dx = drag.x1 - drag.x0
  const dy = drag.y1 - drag.y0
  const len = Math.hypot(dx, dy)
  if (len < 6) {
    // simple tap → gentle orbiter at tap point
    const s = star()
    const rx = drag.x0 - s.x, ry = drag.y0 - s.y
    const dist = Math.max(Math.hypot(rx, ry), 40)
    const v = Math.sqrt(G / dist)
    spawn(drag.x0, drag.y0, (-ry / dist) * v, (rx / dist) * v)
  } else {
    spawn(drag.x0, drag.y0, dx * 0.06, dy * 0.06)
  }
  drag = null
  updateHud()
})

/* controls */
const countEl = document.getElementById('count')
const eatenEl = document.getElementById('eaten')
function updateHud() {
  countEl.textContent = planets.length
  eatenEl.textContent = eaten
}
document.getElementById('clearBtn').addEventListener('click', () => {
  planets = []
  ctx.clearRect(0, 0, W, H)
  updateHud()
})
document.getElementById('chaosBtn').addEventListener('click', () => {
  for (let i = 0; i < 10; i++) randomOrbiter()
  updateHud()
})
const trailsBtn = document.getElementById('trailsBtn')
trailsBtn.addEventListener('click', () => {
  trails = !trails
  trailsBtn.classList.toggle('is-on', trails)
})

/* physics + render */
let last = performance.now()
function tick(now) {
  requestAnimationFrame(tick)
  const dt = Math.min((now - last) / 16.67, 3)
  last = now
  const s = star()

  // integrate
  for (const p of planets) {
    const dx = s.x - p.x
    const dy = s.y - p.y
    const d2 = dx * dx + dy * dy
    const d = Math.sqrt(d2)
    const a = G / Math.max(d2, 400)
    p.vx += (dx / d) * a * dt
    p.vy += (dy / d) * a * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
  }

  // star consumption + escape
  planets = planets.filter((p) => {
    const d = Math.hypot(p.x - s.x, p.y - s.y)
    if (d < STAR_R + p.r * 0.4) { eaten++; updateHud(); return false }
    if (d > Math.max(W, H) * 2.5) { updateHud(); return false }
    return true
  })

  // planet-planet merge
  for (let i = 0; i < planets.length; i++) {
    for (let j = i + 1; j < planets.length; j++) {
      const a = planets[i], b = planets[j]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (d < a.r + b.r) {
        const m = a.m + b.m
        a.x = (a.x * a.m + b.x * b.m) / m
        a.y = (a.y * a.m + b.y * b.m) / m
        a.vx = (a.vx * a.m + b.vx * b.m) / m
        a.vy = (a.vy * a.m + b.vy * b.m) / m
        a.m = m
        a.r = Math.sqrt(m)
        a.burst = 1
        planets.splice(j, 1)
        j--
        updateHud()
      }
    }
  }

  // draw
  if (trails) {
    ctx.fillStyle = 'rgba(8, 6, 18, 0.16)'
    ctx.fillRect(0, 0, W, H)
  } else {
    ctx.clearRect(0, 0, W, H)
  }

  // stars twinkle
  ctx.save()
  for (const st of stars) {
    st.tw += 0.03 * dt
    ctx.globalAlpha = 0.35 + Math.sin(st.tw) * 0.25
    ctx.fillStyle = '#cbd5e1'
    ctx.beginPath()
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()

  // the star
  const pulse = 1 + Math.sin(now * 0.002) * 0.06
  const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, STAR_R * 3.2 * pulse)
  grad.addColorStop(0, 'rgba(255, 236, 170, 1)')
  grad.addColorStop(0.25, 'rgba(255, 190, 90, 0.85)')
  grad.addColorStop(0.6, 'rgba(255, 120, 60, 0.25)')
  grad.addColorStop(1, 'rgba(255, 120, 60, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(s.x, s.y, STAR_R * 3.2 * pulse, 0, Math.PI * 2)
  ctx.fill()

  // planets
  for (const p of planets) {
    ctx.save()
    if (p.burst > 0) {
      ctx.globalAlpha = p.burst * 0.5
      ctx.strokeStyle = `hsl(${p.hue} 90% 70%)`
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r + (1 - p.burst) * 26, 0, Math.PI * 2)
      ctx.stroke()
      p.burst -= 0.04 * dt
      ctx.globalAlpha = 1
    }
    const pg = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, 0, p.x, p.y, p.r)
    pg.addColorStop(0, `hsl(${p.hue} 85% 75%)`)
    pg.addColorStop(1, `hsl(${p.hue} 70% 45%)`)
    ctx.fillStyle = pg
    ctx.shadowColor = `hsl(${p.hue} 90% 65%)`
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  // slingshot preview
  if (drag) {
    ctx.save()
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)'
    ctx.lineWidth = 2
    ctx.setLineDash([6, 6])
    ctx.beginPath()
    ctx.moveTo(drag.x0, drag.y0)
    ctx.lineTo(drag.x1, drag.y1)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = 'rgba(125, 211, 252, 0.9)'
    ctx.beginPath()
    ctx.arc(drag.x0, drag.y0, 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}
requestAnimationFrame(tick)

// a little welcome party
for (let i = 0; i < 4; i++) randomOrbiter()
updateHud()
