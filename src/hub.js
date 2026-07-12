import '@fontsource-variable/fredoka'
import './hub.css'

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

const GAMES = [
  { slug: 'orbit', emoji: '🪐', name: 'ORBIT', desc: 'gravity sandbox', color: '#7dd3fc', plat: 1 },
  { slug: 'elements', emoji: '🧪', name: 'ELEMENTS', desc: 'falling-sand chemistry set', color: '#5eead4', plat: 2 },
  { slug: 'kaleido', emoji: '🌀', name: 'KALEIDO', desc: 'infinite symmetry doodler', color: '#fda4af', plat: 3 },
  { slug: 'descent', emoji: '🌋', name: 'DESCENT', desc: 'scroll to the centre of the Earth', color: '#fdba74', plat: 4 },
  { slug: 'money', emoji: '💸', name: 'MONEY MACHINE', desc: 'the printers go brrr, live', color: '#86efac', plat: 5 },
  { slug: 'reflex', emoji: '⚡', name: 'REFLEX', desc: 'hummingbird or sloth?', color: '#fde047', plat: 6 },
  { slug: 'wordfall', emoji: '⌨️', name: 'WORDFALL', desc: 'typing tower defence', color: '#c4b5fd', plat: 7 },
]

/* ============ bouncy title ============ */
{
  const el = document.getElementById('bouncyTitle')
  const hues = ['#fde047', '#86efac', '#7dd3fc', '#f0abfc', '#fda4af', '#c4b5fd', '#5eead4']
  const text = el.textContent
  el.textContent = ''
  let i = 0
  text.split(' ').forEach((word, w) => {
    if (w > 0) el.appendChild(document.createTextNode(' '))
    const wordSpan = document.createElement('span')
    wordSpan.style.whiteSpace = 'nowrap'
    wordSpan.style.display = 'inline-block'
    ;[...word].forEach((ch) => {
      const s = document.createElement('span')
      s.className = 'ltr'
      s.textContent = ch
      s.style.animationDelay = `${i * 0.035}s`
      s.style.setProperty('--hl', hues[i % hues.length])
      wordSpan.appendChild(s)
      i++
    })
    el.appendChild(wordSpan)
  })
}

/* ============ build the train ============ */
const train = document.getElementById('train')
const endSign = train.querySelector('.end-sign')
for (const g of GAMES) {
  const a = document.createElement('a')
  a.className = 'cart'
  a.href = g.slug + '/'
  a.target = '_blank'
  a.rel = 'noopener'
  a.style.setProperty('--c', g.color)
  a.setAttribute('aria-label', `${g.name} — ${g.desc} (opens in a new tab)`)
  a.innerHTML = `
    <span class="cart__body">
      <span class="cart__board">BOARD →</span>
      <span class="cart__emoji">${g.emoji}</span>
      <span class="cart__name">${g.name}</span>
      <span class="cart__desc">${g.desc}</span>
      <span class="cart__windows"><i></i><i></i><i></i></span>
    </span>
    <span class="cart__wheels"><b class="wheel"></b><b class="wheel"></b></span>
  `
  train.insertBefore(a, endSign)
}

/* ============ departures board ============ */
{
  const board = document.getElementById('board')
  for (const g of GAMES) {
    const row = document.createElement('a')
    row.className = 'board__row'
    row.href = g.slug + '/'
    row.target = '_blank'
    row.rel = 'noopener'
    row.style.setProperty('--c', g.color)
    row.innerHTML = `
      <span class="board__time">NOW</span>
      <span class="board__dest"><span class="e">${g.emoji}</span><span class="n">${g.name}</span><span class="d">${g.desc}</span></span>
      <span class="board__plat">${g.plat}</span>
      <span class="board__status"><span class="s1">● BOARDING</span><span class="s2">BOARD →</span></span>
    `
    board.appendChild(row)
  }
}

/* ============ starfield ============ */
{
  const sky = document.getElementById('sky')
  for (let i = 0; i < 90; i++) {
    const s = document.createElement('span')
    s.className = 'star'
    s.style.left = Math.random() * 100 + '%'
    s.style.top = Math.random() * 62 + '%'
    const sz = 1 + Math.random() * 2.4
    s.style.width = s.style.height = sz + 'px'
    s.style.animationDelay = Math.random() * 3.2 + 's'
    s.style.opacity = 0.4 + Math.random() * 0.6
    sky.appendChild(s)
  }
}

/* ============ drive the train with scroll ============ */
const journey = document.getElementById('journey')
const scene = document.getElementById('scene')
const layerFar = document.getElementById('layerFar')
const layerMid = document.getElementById('layerMid')
const layerTrack = document.getElementById('layerTrack')
const chimney = document.getElementById('chimney')

let startPad = 60
let maxCam = 1
let journeyTop = 0

function measure() {
  startPad = Math.max(40, innerWidth * 0.06)
  // total width of the train contents (signs + loco + carts + gaps)
  const w = train.scrollWidth
  maxCam = Math.max(1, w + startPad + 120 - innerWidth)
  journey.style.height = `calc(100svh + ${Math.round(maxCam)}px)`
  journeyTop = journey.offsetTop
}
measure()
addEventListener('resize', measure)
// fonts can change sign widths — remeasure once loaded
document.fonts?.ready.then(measure)

let cam = 0
let roll = 0
let lastPuff = 0

function tick(now) {
  requestAnimationFrame(tick)
  const target = Math.min(Math.max(scrollY - journeyTop, 0), maxCam)
  const d = (target - cam) * 0.09
  cam += d
  const moving = Math.abs(d) > 0.25

  const bob = moving && !reduced ? Math.sin(now * 0.02) * 1.3 : 0
  train.style.transform = `translate3d(${startPad - cam}px, ${bob}px, 0)`
  layerFar.style.backgroundPositionX = -cam * 0.18 + 'px'
  layerMid.style.backgroundPositionX = -cam * 0.45 + 'px'
  layerTrack.style.backgroundPositionX = startPad - cam + 'px'

  roll += d * 3.4
  layerTrack.style.setProperty('--roll', roll + 'deg')

  // chimney smoke while moving
  if (moving && !reduced && now - lastPuff > 130) {
    lastPuff = now
    const p = document.createElement('span')
    p.className = 'puff'
    const cr = chimney.getBoundingClientRect()
    const tr = layerTrack.getBoundingClientRect()
    p.style.left = cr.left - tr.left + cr.width / 2 - 10 + 'px'
    p.style.top = cr.top - tr.top - 14 + 'px'
    layerTrack.appendChild(p)
    setTimeout(() => p.remove(), 2000)
  }
}
requestAnimationFrame(tick)

/* drag to drive (converts horizontal drag into page scroll) */
{
  let dragging = false
  let lastX = 0
  let travelled = 0
  scene.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return // native vertical scroll handles touch
    dragging = true
    travelled = 0
    lastX = e.clientX
    scene.classList.add('is-dragging')
  })
  addEventListener('pointermove', (e) => {
    if (!dragging) return
    const dx = e.clientX - lastX
    lastX = e.clientX
    travelled += Math.abs(dx)
    scrollBy(0, -dx)
  })
  addEventListener('pointerup', () => {
    dragging = false
    scene.classList.remove('is-dragging')
    // swallow the click that follows a real drag
    if (travelled > 8) {
      const stop = (e) => { e.preventDefault(); e.stopPropagation() }
      addEventListener('click', stop, { capture: true, once: true })
      setTimeout(() => removeEventListener('click', stop, { capture: true }), 0)
    }
  })
}

/* arrows + keyboard */
{
  const step = () => Math.min(420, maxCam / GAMES.length + 60)
  document.getElementById('arrowL').addEventListener('click', () => scrollBy({ top: -step(), behavior: 'smooth' }))
  document.getElementById('arrowR').addEventListener('click', () => scrollBy({ top: step(), behavior: 'smooth' }))

  let sceneVisible = false
  new IntersectionObserver(([en]) => (sceneVisible = en.isIntersecting), { threshold: 0.4 }).observe(scene)
  addEventListener('keydown', (e) => {
    if (!sceneVisible) return
    if (e.key === 'ArrowRight') { e.preventDefault(); scrollBy({ top: step(), behavior: 'smooth' }) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); scrollBy({ top: -step(), behavior: 'smooth' }) }
  })
}

/* ============ confetti cursor trail ============ */
{
  const canvas = document.getElementById('confetti')
  const ctx = canvas.getContext('2d')
  const colors = ['#fde047', '#86efac', '#7dd3fc', '#f0abfc', '#fda4af', '#c4b5fd']
  let parts = []

  function resizeCanvas() {
    canvas.width = innerWidth * devicePixelRatio
    canvas.height = innerHeight * devicePixelRatio
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
  }
  resizeCanvas()
  addEventListener('resize', resizeCanvas)

  if (!reduced) {
    let lastSpawn = 0
    addEventListener('pointermove', (e) => {
      const now = performance.now()
      if (now - lastSpawn < 24) return
      lastSpawn = now
      parts.push({
        x: e.clientX, y: e.clientY,
        vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2 - 0.5,
        size: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
        life: 1,
        color: colors[(Math.random() * colors.length) | 0],
      })
    })
    ;(function loop() {
      requestAnimationFrame(loop)
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      parts = parts.filter((p) => p.life > 0)
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.05
        p.rot += p.vr; p.life -= 0.025
        ctx.globalAlpha = Math.max(p.life, 0)
        ctx.fillStyle = p.color
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size)
        ctx.restore()
      }
      ctx.globalAlpha = 1
    })()
  }
}
