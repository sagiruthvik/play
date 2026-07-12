import '@fontsource-variable/fredoka'
import '../shared.css'

const arena = document.getElementById('arena')
const bestEl = document.getElementById('best')
const ROUNDS = 5
const BEST_KEY = 'reflex-best-avg'

let state = 'idle' // idle | wait | go | result | done
let times = []
let goAt = 0
let waitTimer = null

const best = localStorage.getItem(BEST_KEY)
if (best) bestEl.textContent = best + 'ms'

function rating(avg) {
  if (avg < 200) return ['⚡🐦', 'cybernetic hummingbird']
  if (avg < 240) return ['🐆', 'caffeinated cheetah']
  if (avg < 280) return ['🦊', 'respectable fox']
  if (avg < 330) return ['🐢', 'thoughtful tortoise']
  if (avg < 400) return ['🦥', 'relaxed sloth']
  return ['🪨', 'sentient rock (impressive, honestly)']
}

function roundsDots() {
  return `<div class="rounds">${Array.from({ length: ROUNDS })
    .map((_, i) => `<span class="${i < times.length ? 'done' : ''}"></span>`)
    .join('')}</div>`
}

function show(html, cls = '') {
  arena.className = cls
  arena.innerHTML = html
}

function idle() {
  state = 'idle'
  times = []
  show(`
    <span class="big-emoji">⚡</span>
    <h2>Reflex test</h2>
    <p>The screen will turn red… wait for it… then <b>green</b> — click the instant it does. ${ROUNDS} rounds.</p>
    <p><b>Click anywhere to start</b></p>
  `)
}

function wait() {
  state = 'wait'
  show(`
    <span class="big-emoji">✋</span>
    <h2>Wait for green…</h2>
    ${roundsDots()}
  `, 'state-wait')
  waitTimer = setTimeout(go, 1200 + Math.random() * 2600)
}

function go() {
  state = 'go'
  goAt = performance.now()
  show(`
    <span class="big-emoji">🟢</span>
    <h2>CLICK NOW!</h2>
  `, 'state-go')
}

function result(ms) {
  times.push(ms)
  if (times.length >= ROUNDS) return done()
  state = 'result'
  show(`
    <p class="ms">${ms}<small>ms</small></p>
    <p>${ms < 220 ? 'sharp. very sharp.' : ms < 300 ? 'solid human performance' : 'the sloth within stirs'}</p>
    ${roundsDots()}
    <p><b>Click for round ${times.length + 1}</b></p>
  `)
}

function falseStart() {
  clearTimeout(waitTimer)
  state = 'result'
  show(`
    <span class="big-emoji">🚨</span>
    <h2>Too eager!</h2>
    <p>It wasn't green yet. That round doesn't count.</p>
    ${roundsDots()}
    <p><b>Click to try again</b></p>
  `)
}

function done() {
  state = 'done'
  const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length)
  const fastest = Math.min(...times)
  const [emoji, title] = rating(avg)
  const prev = parseInt(localStorage.getItem(BEST_KEY) || '999999')
  const isRecord = avg < prev
  if (isRecord) {
    localStorage.setItem(BEST_KEY, String(avg))
    bestEl.textContent = avg + 'ms'
  }
  show(`
    <span class="big-emoji">${emoji}</span>
    <h2>${title}</h2>
    <p class="ms">${avg}<small>ms avg</small></p>
    <p>fastest round: ${fastest}ms ${isRecord ? '· 🏆 new personal best!' : ''}</p>
    <p><b>Click to go again</b></p>
  `)
}

arena.addEventListener('pointerdown', () => {
  switch (state) {
    case 'idle':
    case 'result':
      wait()
      break
    case 'wait':
      falseStart()
      break
    case 'go':
      result(Math.round(performance.now() - goAt))
      break
    case 'done':
      idle()
      break
  }
})

idle()
