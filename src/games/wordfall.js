import '@fontsource-variable/fredoka'
import '../shared.css'

const canvas = document.getElementById('game')
const ctx = canvas.getContext('2d')
const stage = canvas.parentElement
const overlay = document.getElementById('overlay')
const scoreEl = document.getElementById('score')
const bestEl = document.getElementById('best')
const livesEl = document.getElementById('lives')

const BEST_KEY = 'wordfall-best'
bestEl.textContent = localStorage.getItem(BEST_KEY) || 0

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

const WORDS = (
  'code bug pixel loop array cloud stack queue merge async token lambda vector ' +
  'kernel socket thread cache proxy shell query index regex linter deploy docker ' +
  'python java spring angular react mongo redis linux git vim npm api json yaml ' +
  'swap bond trade quant hedge yield curve delta gamma vega risk price value ' +
  'boids orbit flock pixel glitch vibe chaos crumb waffle noodle pickle wobble ' +
  'zap pow bonk yeet whoosh kapow blip bloop ding dong tick tock beep boop ' +
  'cricket wicket bowler yorker googly london brunel telugu samosa chai biryani'
).split(/\s+/)

let words = []        // {text, x, y, speed, hue, matched}
let sparks = []       // particles
let lasers = []       // {x1,y1,x2,y2,life,hue}
let typed = ''
let score = 0
let lives = 3
let running = false
let spawnAcc = 0
let elapsed = 0

function reset() {
  words = []
  sparks = []
  lasers = []
  typed = ''
  score = 0
  lives = 3
  spawnAcc = 0
  elapsed = 0
  scoreEl.textContent = 0
  livesEl.textContent = '❤️❤️❤️'
}

function spawnWord() {
  const text = WORDS[(Math.random() * WORDS.length) | 0]
  ctx.font = '600 22px Fredoka, sans-serif'
  const w = ctx.measureText(text).width
  words.push({
    text,
    x: 20 + Math.random() * Math.max(W - w - 40, 10),
    y: -20,
    speed: (0.5 + Math.random() * 0.35 + elapsed * 0.008) * (H / 900 + 0.45),
    hue: [265, 190, 150, 55, 330][(Math.random() * 5) | 0],
    dead: false,
  })
}

function explode(x, y, hue, n = 22) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const v = 1 + Math.random() * 4
    sparks.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 1,
      life: 1,
      hue,
    })
  }
}

function zap(word) {
  const wx = word.x + ctx.measureText(word.text).width / 2
  lasers.push({ x1: W / 2, y1: H + 10, x2: wx, y2: word.y, life: 1, hue: word.hue })
  explode(wx, word.y, word.hue)
  score += word.text.length * 10
  scoreEl.textContent = score
  word.dead = true
}

function keyHandler(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (!running) {
    if (overlay.classList.contains('is-hidden')) return
    overlay.classList.add('is-hidden')
    reset()
    running = true
    return
  }
  if (e.key === 'Backspace') {
    typed = typed.slice(0, -1)
  } else if (e.key === 'Escape') {
    typed = ''
  } else if (/^[a-z]$/i.test(e.key)) {
    typed += e.key.toLowerCase()
    // full match?
    const hit = words.find((w) => !w.dead && w.text === typed)
    if (hit) {
      zap(hit)
      typed = ''
      return
    }
    // keep buffer only while it prefixes something
    if (!words.some((w) => !w.dead && w.text.startsWith(typed))) {
      // maybe they started a new word
      typed = typed[typed.length - 1]
      if (!words.some((w) => !w.dead && w.text.startsWith(typed))) typed = ''
    }
  }
}
addEventListener('keydown', keyHandler)

function gameOver() {
  running = false
  const best = parseInt(localStorage.getItem(BEST_KEY) || '0')
  const isRecord = score > best
  if (isRecord) {
    localStorage.setItem(BEST_KEY, String(score))
    bestEl.textContent = score
  }
  overlay.innerHTML = `
    <h2>💥 Game over</h2>
    <p class="big">${score}</p>
    <p>${isRecord ? '🏆 new personal best!' : `best: ${Math.max(best, score)}`}</p>
    <p><b>Press any key to play again</b></p>
  `
  overlay.classList.remove('is-hidden')
}

let last = performance.now()
function tick(now) {
  requestAnimationFrame(tick)
  const dt = Math.min((now - last) / 16.67, 3)
  last = now

  ctx.fillStyle = '#0b0714'
  ctx.fillRect(0, 0, W, H)

  // subtle ground line
  ctx.fillStyle = 'rgba(196, 181, 253, 0.18)'
  ctx.fillRect(0, H - 4, W, 4)

  if (running) {
    elapsed += dt / 60
    // spawn rate ramps from ~1.8s down to ~0.7s
    spawnAcc += dt * 16.67
    const interval = Math.max(1800 - elapsed * 55, 700)
    if (spawnAcc > interval) {
      spawnAcc = 0
      spawnWord()
    }
  }

  ctx.font = '600 22px Fredoka, sans-serif'
  ctx.textBaseline = 'middle'

  for (const w of words) {
    if (w.dead) continue
    if (running) w.y += w.speed * dt
    if (w.y > H - 10) {
      w.dead = true
      explode(w.x + 30, H - 12, 0, 14)
      lives--
      livesEl.textContent = '❤️'.repeat(lives) + '🖤'.repeat(3 - lives)
      if (typed && !words.some((o) => !o.dead && o.text.startsWith(typed))) typed = ''
      if (lives <= 0) { gameOver() }
      continue
    }
    const isPrefix = typed && w.text.startsWith(typed)
    // glow bubble
    const tw = ctx.measureText(w.text).width
    ctx.save()
    if (isPrefix) {
      ctx.shadowColor = `hsl(${w.hue} 90% 70%)`
      ctx.shadowBlur = 18
    }
    ctx.fillStyle = isPrefix ? `hsl(${w.hue} 40% 22%)` : 'rgba(255,255,255,0.06)'
    ctx.beginPath()
    ctx.roundRect(w.x - 10, w.y - 17, tw + 20, 34, 17)
    ctx.fill()
    ctx.restore()
    if (isPrefix) {
      ctx.fillStyle = `hsl(${w.hue} 95% 72%)`
      ctx.fillText(typed, w.x, w.y)
      ctx.fillStyle = 'rgba(244, 240, 255, 0.9)'
      ctx.fillText(w.text.slice(typed.length), w.x + ctx.measureText(typed).width, w.y)
    } else {
      ctx.fillStyle = 'rgba(244, 240, 255, 0.8)'
      ctx.fillText(w.text, w.x, w.y)
    }
  }
  words = words.filter((w) => !w.dead)

  // lasers
  for (const l of lasers) {
    ctx.strokeStyle = `hsla(${l.hue}, 95%, 70%, ${l.life})`
    ctx.lineWidth = 3 * l.life
    ctx.beginPath()
    ctx.moveTo(l.x1, l.y1)
    ctx.lineTo(l.x2, l.y2)
    ctx.stroke()
    l.life -= 0.08 * dt
  }
  lasers = lasers.filter((l) => l.life > 0)

  // sparks
  for (const s of sparks) {
    s.x += s.vx * dt
    s.y += s.vy * dt
    s.vy += 0.12 * dt
    s.life -= 0.025 * dt
    ctx.globalAlpha = Math.max(s.life, 0)
    ctx.fillStyle = s.hue === 0 ? '#f87171' : `hsl(${s.hue} 95% 70%)`
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4)
  }
  ctx.globalAlpha = 1
  sparks = sparks.filter((s) => s.life > 0)

  // typing buffer
  if (running && typed) {
    ctx.font = '700 34px Fredoka, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(196, 181, 253, 0.95)'
    ctx.fillText(typed, W / 2, H - 46)
    ctx.textAlign = 'left'
  }
}
requestAnimationFrame(tick)

// hide keyboard note if a keyboard-ish device
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.getElementById('touchNote').style.display = 'none'
}
