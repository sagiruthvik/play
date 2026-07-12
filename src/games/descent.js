import '@fontsource-variable/fredoka'
import '../shared.css'

/* ============================================================
   Descent — scroll from a London pavement to the centre of
   the Earth. The page is the borehole; scroll drives depth,
   temperature, background colour and general dread.
   ============================================================ */

const BORE_H = 26500 // px of borehole — the whole planet, vertically

// piecewise depth map: [depth in m, fraction of total scroll]
// crust (first 35 km) deliberately hogs half the page; the
// remaining 6,336 km accelerate — geology is mostly commute.
const MAP = [
  [0, 0], [4, 0.035], [41, 0.075], [105, 0.115],
  [1410, 0.185], [2212, 0.245], [4000, 0.315],
  [10935, 0.385], [12262, 0.435], [35000, 0.5],
  [100000, 0.585], [410000, 0.67], [2890000, 0.8],
  [5150000, 0.9], [6371000, 1],
]

// [depth m, °C] — roughly honest, lightly dramatised
const TEMP = [
  [0, 12], [100, 14], [1410, 45], [4000, 66], [12262, 180],
  [35000, 900], [100000, 1300], [410000, 1600],
  [2800000, 3700], [2950000, 4500], [5150000, 5400], [6371000, 5700],
]

// background colour stops: [scroll fraction, hex]
const BG = [
  [0, '#0b1026'], [0.03, '#161226'], [0.06, '#2b1c10'],
  [0.13, '#3a2814'], [0.22, '#453728'], [0.32, '#3f3f47'],
  [0.44, '#2f2c34'], [0.52, '#4a2312'], [0.62, '#7c2d12'],
  [0.74, '#9a3412'], [0.84, '#c2410c'], [0.93, '#f97316'],
  [0.975, '#fbbf24'], [1, '#ffedd5'],
]

function piecewise(stops, x) {
  if (x <= stops[0][0]) return stops[0][1]
  for (let i = 1; i < stops.length; i++) {
    if (x <= stops[i][0]) {
      const [x0, y0] = stops[i - 1]
      const [x1, y1] = stops[i]
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0)
    }
  }
  return stops[stops.length - 1][1]
}
const FRAC_TO_DEPTH = MAP.map(([d, f]) => [f, d])
const fracOf = (depth) => piecewise(MAP, depth)
const depthAt = (p) => piecewise(FRAC_TO_DEPTH, p)
const tempAt = (d) => piecewise(TEMP, d)

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const BG_R = BG.map(([p, h]) => [p, hex2rgb(h)[0]])
const BG_G = BG.map(([p, h]) => [p, hex2rgb(h)[1]])
const BG_B = BG.map(([p, h]) => [p, hex2rgb(h)[2]])
function bgAt(p) {
  const r = Math.round(piecewise(BG_R, p))
  const g = Math.round(piecewise(BG_G, p))
  const b = Math.round(piecewise(BG_B, p))
  return `rgb(${r},${g},${b})`
}

const fmt = (n) => Math.round(n).toLocaleString('en-GB')
function fmtDepth(d) {
  if (d < 1000) return `${Math.round(d)} m`
  if (d < 99500) return `${(d / 1000).toFixed(1)} km`
  return `${fmt(d / 1000)} km`
}

/* ---------- storage ---------- */
const load = (k) => { try { return Number(localStorage.getItem(k)) || 0 } catch { return 0 } }
const save = (k, v) => { try { localStorage.setItem(k, String(v)) } catch { /* incognito badgers */ } }
let bestDepth = load('descent.best')
let coreVisits = load('descent.cores')

/* ---------- elements ---------- */
const $ = (id) => document.getElementById(id)
const bg = $('bg')
const shimmer = $('shimmer')
const depthEl = $('depth')
const tempEl = $('temp')
const hint = $('hint')
const cage = $('cage')
const face = $('face')
const borehole = $('borehole')
const shaft = borehole.querySelector('.shaft')
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

/* ---------- content ---------- */
const CARDS = [
  { d: 0, side: 'c', label: '0 m — the surface', emoji: '🚶', title: 'A London pavement',
    fact: 'Mind the gap — today we’re going THROUGH it. Destination: the centre of the Earth, 6,371 km straight down. Fifteen scenic stops. No refunds.' },
  { d: 4, side: 'l', label: '−4 m', emoji: '🦡', title: 'Badger sett & mega-basements',
    fact: 'Badgers dig about this deep. So do Londoners, to fit home cinemas under their houses. The badgers remain unimpressed.' },
  { d: 41, side: 'r', label: '−41 m', emoji: '🚇', title: 'Hampstead station',
    fact: 'London’s deepest Tube platform. 320-ish steps if the lifts break. The lifts know this, and they choose violence.' },
  { d: 105, side: 'l', label: '−105 m', emoji: '🚉', title: 'Arsenalna, Kyiv',
    fact: 'The world’s deepest metro station. The escalator ride takes about five minutes — long enough to rethink your life twice.' },
  { d: 1410, side: 'r', label: '−1,410 m', emoji: '⛏️', title: 'Bingham Canyon Mine',
    fact: 'The deepest open-pit mine on Earth, visible from space. Humans dug this by hand and truck. For copper. We REALLY like copper.' },
  { d: 2212, side: 'l', label: '−2,212 m', emoji: '🧗', title: 'Veryovkina Cave',
    fact: 'The deepest known cave. Expedition teams take about a week to reach the bottom. You did it by scrolling. Show-off.' },
  { d: 4000, side: 'r', label: '−4,000 m', emoji: '🥇', title: 'Mponeng gold mine',
    fact: 'The deepest mine on the planet. The rock face sits at 66 °C, so they pump ice slurry down to stop the miners from cooking.' },
  { d: 10935, side: 'l', label: '−10,935 m', emoji: '🌊', title: 'Challenger Deep (aside)',
    fact: 'If this were ocean, you’d now pass the deepest point of the sea. Pressure: ~1,000 atmospheres. Your ears wouldn’t pop — they’d resign.' },
  { d: 12262, side: 'r', label: '−12,262 m', emoji: '🕳️', title: 'Kola Superdeep Borehole',
    fact: 'The deepest hole humans ever drilled. It took 20 years and the drill bits kept melting. Beyond this point: nobody has ever been. Except you, just now.' },
  { d: 35000, side: 'l', label: '−35 km', emoji: '🧱', title: 'The Moho',
    fact: 'Crust ends, mantle begins. Named after Andrija Mohorovičić, because “the crust–mantle boundary” was apparently too easy to spell.' },
  { d: 100000, side: 'r', label: '−100 km', emoji: '🍯', title: 'Asthenosphere',
    fact: 'Rock so hot it flows — like extremely angry treacle, moving at roughly the speed your fingernails grow.' },
  { d: 410000, side: 'l', label: '−410 km', emoji: '💎', title: 'Transition zone',
    fact: 'Pressure here crushes minerals into denser forms. This layer may hold more water than every ocean combined, locked inside rock. Very committed to the bit.' },
  { d: 2890000, side: 'r', label: '−2,890 km', emoji: '🧲', title: 'Outer core',
    fact: 'A liquid iron ocean at ~4,500–5,500 °C. Its churning generates Earth’s magnetic field. Your compass’s entire personality starts here.' },
  { d: 5150000, side: 'l', label: '−5,150 km', emoji: '🪩', title: 'Inner core',
    fact: 'A solid iron ball roughly the size of the Moon, spinning slightly independently of the rest of the planet. Main-character behaviour.' },
]

const DECOS = [
  { f: 0.047, emoji: '🪱', label: 'regional worm manager', x: 78 },
  { f: 0.095, emoji: '🧦', label: 'one (1) sock, est. 1987', x: -82 },
  { f: 0.155, emoji: '🦴', label: 'somebody’s femur', x: 86 },
  { f: 0.21, emoji: '🐚', label: 'ancient seabed says hi', x: -90 },
  { f: 0.275, emoji: '🦖', label: 'definitely a dinosaur (probably a cow)', x: 94 },
  { f: 0.355, emoji: '💎', label: 'pressure makes diamonds (this one’s taken)', x: -86 },
  { f: 0.41, emoji: '🫠', label: 'the drill bit that melted (RIP)', x: 80 },
  { f: 0.545, emoji: '🔥', label: 'it’s not the heat, it’s the heat', x: -90 },
  { f: 0.63, emoji: '🌡️', label: 'the thermometer gave up here', x: 90 },
  { f: 0.82, emoji: '🧭', label: 'compasses point AT you now', x: -94 },
  { f: 0.94, emoji: '🕺', label: 'the core spins to its own beat', x: 84 },
]

/* ---------- build the borehole ---------- */
const items = [] // { el, frac } — everything positioned by layout()

function place(el, frac) {
  borehole.appendChild(el)
  items.push({ el, frac })
  return el
}

for (const c of CARDS) {
  const el = document.createElement('article')
  el.className = `card card--${c.side}`
  el.innerHTML =
    `<div class="card__depth">${c.label}</div>` +
    `<div class="card__title">${c.emoji} ${c.title}</div>` +
    `<p class="card__fact">${c.fact}</p>` +
    (c.d === 0 && bestDepth > 0
      ? `<p class="card__fact" style="margin-top:.4rem">📼 previous best: <b style="color:var(--accent)">${fmtDepth(bestDepth)}</b> down</p>`
      : '')
  place(el, fracOf(c.d))
}

// the gauge-recalibration note, between Kola and the Moho
const note = document.createElement('div')
note.className = 'note'
note.innerHTML = '⚠️ gauge recalibrated — <b>speeding up…</b><br>the crust took half the trip; the remaining 6,336 km will absolutely fly by. hold onto your emoji.'
place(note, fracOf(20000))

for (const d of DECOS) {
  const el = document.createElement('div')
  el.className = 'deco'
  el.innerHTML = `<span style="font-size:1.5rem">${d.emoji}</span><small>${d.label}</small>`
  el.style.left = `calc(50% + ${d.x}px)`
  place(el, d.f)
}

// a gold seam near the gold mine, naturally
const seam = document.createElement('div')
seam.className = 'seam'
place(seam, 0.3)

// magma bubbles, mantle onwards
for (let i = 0; i < 10; i++) {
  const b = document.createElement('div')
  b.className = 'bubble'
  const size = 10 + (i % 4) * 5
  b.style.width = `${size}px`
  b.style.height = `${size}px`
  b.style.left = `calc(50% + ${[-18, -7, 9, 17][i % 4]}px)`
  b.style.animationDelay = `${(i * 0.7).toFixed(1)}s`
  place(b, 0.555 + i * 0.0445)
}

// the finale certificate
const finale = document.createElement('article')
finale.className = 'card card--c card--finale'
finale.innerHTML =
  '<div class="finale__emoji">🌍🏅</div>' +
  '<div class="card__depth">−6,371 km — THE CENTRE</div>' +
  '<div class="card__title">Core Explorer</div>' +
  '<p class="card__fact">This certifies that you have reached the centre of the Earth. You are now <b>everywhere’s UP</b>. Every direction is out. Gravity has no idea what to do with you.</p>' +
  '<p class="finale__stats">depth <b>6,371 km</b> · temp <b>~5,500 °C</b> · drilling time saved <b>≈ 20 years</b> · scrolled <b id="pxStat">?</b> px</p>' +
  '<p class="finale__records" id="records"></p>' +
  '<div class="finale__btns">' +
  '<button class="gbtn gbtn--primary" id="riseBtn">🎈 back to the surface</button>' +
  '<a class="gbtn" href="../">← back to the playground</a>' +
  '</div>'
place(finale, 1)

const records = $('records')
function updateRecords() {
  records.textContent = coreVisits > 0
    ? `core visits: ${coreVisits} — the inner core now recognises you on sight.`
    : ''
}
updateRecords()

$('riseBtn').addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' })
})

// gentle reveal as cards scroll into view
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      e.target.classList.add('is-in')
      io.unobserve(e.target)
    }
  }
}, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' })
document.querySelectorAll('.card, .note').forEach((el) => io.observe(el))

/* ---------- layout (rerun on resize) ---------- */
let scrollMax = 1
function layout() {
  borehole.style.height = `${BORE_H}px`
  const vh = window.innerHeight
  const boreTop = borehole.offsetTop
  scrollMax = Math.max(1, boreTop + BORE_H - vh)
  for (const it of items) {
    it.el.style.top = `${it.frac * scrollMax + vh / 2 - boreTop}px`
  }
  shaft.style.top = `${vh / 2 - boreTop}px` // the hole starts at the pavement
  $('pxStat').textContent = fmt(scrollMax)
}

/* ---------- scroll → smooth rAF-driven effects ---------- */
let targetP = 0
let smoothP = -1 // force first paint
let rattle = 0
let lastY = window.scrollY
let raf = 0
let coreCounted = false
let lastDepthTxt = ''
let lastTempTxt = ''
let lastFace = ''

function faceFor(p) {
  if (p < 0.44) return '🧍'
  if (p < 0.62) return '😅'
  if (p < 0.85) return '🥵'
  return '🫠'
}

function frame() {
  smoothP += (targetP - smoothP) * 0.12
  if (Math.abs(targetP - smoothP) < 0.00003) smoothP = targetP

  const depth = depthAt(smoothP)
  const depthTxt = fmtDepth(depth)
  if (depthTxt !== lastDepthTxt) { depthEl.textContent = depthTxt; lastDepthTxt = depthTxt }
  const tempTxt = `${fmt(tempAt(depth))} °C`
  if (tempTxt !== lastTempTxt) { tempEl.textContent = tempTxt; lastTempTxt = tempTxt }

  bg.style.backgroundColor = bgAt(smoothP)
  bg.style.setProperty('--stars', String(Math.max(0, 1 - smoothP / 0.05)))
  shimmer.style.opacity = String(Math.max(0, (smoothP - 0.8) / 0.2))

  const f = faceFor(smoothP)
  if (f !== lastFace) { face.textContent = f; lastFace = f }

  if (rattle > 0.15) {
    cage.style.transform =
      `translate(${(Math.random() - 0.5) * rattle}px, ${(Math.random() - 0.5) * rattle}px)` +
      ` rotate(${(Math.random() - 0.5) * rattle * 0.7}deg)`
    rattle *= 0.88
  } else if (rattle !== 0) {
    rattle = 0
    cage.style.transform = ''
  }

  if (depth > bestDepth) bestDepth = depth
  if (!coreCounted && targetP >= 0.995) {
    coreCounted = true
    coreVisits += 1
    save('descent.cores', coreVisits)
    save('descent.best', Math.round(bestDepth))
    updateRecords()
  }

  if (smoothP !== targetP || rattle !== 0) raf = requestAnimationFrame(frame)
  else raf = 0
}

const kick = () => { if (!raf) raf = requestAnimationFrame(frame) }

function onScroll() {
  const y = window.scrollY
  targetP = Math.min(1, Math.max(0, y / scrollMax))
  if (!reduceMotion.matches) rattle = Math.min(6, rattle + Math.abs(y - lastY) * 0.04)
  lastY = y
  hint.style.opacity = y > 300 ? '0' : '1'
  kick()
}

addEventListener('scroll', onScroll, { passive: true })
addEventListener('resize', () => { layout(); onScroll() })
addEventListener('pagehide', () => save('descent.best', Math.round(bestDepth)))
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') save('descent.best', Math.round(bestDepth))
})

layout()
onScroll()
kick()
