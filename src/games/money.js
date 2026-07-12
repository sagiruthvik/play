import '@fontsource-variable/fredoka'
import '../shared.css'

/* ================= 💸 money machine =================
   every counter ticks from the exact moment the page
   opened. numbers are extremely back-of-envelope. */

const YEAR = 31_536_000 // seconds in a year, give or take a party
const FX = 0.79 // 1 USD in GBP, frozen lovingly in time
const SALARY_KEY = 'money.salary'
const EQ_PERIOD = 3.5 // seconds each equivalence line hangs around

const rm = matchMedia('(prefers-reduced-motion: reduce)')
const moneyFmt = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const intFmt = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })

/* ---------- the contestants ---------- */
const rows = [
  { name: 'you (allegedly)', emoji: '🫵', sym: '£', fx: 1, perSec: 0, you: true },
  { name: 'UK minimum wage worker', emoji: '🧹', blurb: '£12.21/hour, 37.5h weeks', sym: '£', fx: 1, perSec: (12.21 * 37.5 * 52) / YEAR },
  { name: 'UK median earner', emoji: '📊', blurb: '£37,000/year, gloriously average', sym: '£', fx: 1, perSec: 37e3 / YEAR },
  { name: 'NHS junior doctor', emoji: '🩺', blurb: '£61,000/year, please clap', sym: '£', fx: 1, perSec: 61e3 / YEAR },
  { name: 'Premier League star', emoji: '⚽', blurb: '£350,000/week for the kicky ball', sym: '£', fx: 1, perSec: (350e3 * 52) / YEAR },
  { name: 'Cristiano Ronaldo', emoji: '🐐', blurb: '$260M/year incl. saying "siu"', sym: '$', fx: FX, perSec: 260e6 / YEAR },
  { name: 'Taylor Swift', emoji: '🎤', blurb: '$180M/year, era after era', sym: '$', fx: FX, perSec: 180e6 / YEAR },
  { name: 'Apple', emoji: '🍎', blurb: '$100B profit/year, mostly rectangles', sym: '$', fx: FX, perSec: 100e9 / YEAR },
  { name: 'Amazon', emoji: '📦', blurb: '$640B revenue/year, box by box', sym: '$', fx: FX, perSec: 640e9 / YEAR },
  { name: 'the entire UK', emoji: '🫖', blurb: 'GDP £2.8T/year, group project', sym: '£', fx: 1, perSec: 2.8e12 / YEAR },
  { name: 'the entire world', emoji: '🌍', blurb: 'GDP $110T/year, bit of a show-off', sym: '$', fx: FX, perSec: 110e12 / YEAR },
]

const EQUIV = [
  { unit: 'Freddos', price: 0.3, emoji: '🐸' },
  { unit: 'flat whites', price: 3.5, emoji: '☕' },
  { unit: 'iPhones', price: 999, emoji: '📱' },
  { unit: 'Greggs sausage rolls', price: 1.3, emoji: '🥐' },
  { unit: 'London pints', price: 7, emoji: '🍺' },
  { unit: 'years of average rent', price: 18e3, emoji: '🏠' },
]

const MILESTONES = [
  [1e6, 'the machine has printed £1,000,000 while you sat there 🎉'],
  [1e7, '£10,000,000. it has been literal seconds 🤑'],
  [1e8, '£100,000,000. you could leave — it would keep going 🖨️'],
  [1e9, 'ONE BILLION POUNDS. the machine sends its regards 🫡'],
]

/* ---------- formatting ---------- */
function fmtRate(n) {
  if (n <= 0) return '0'
  if (n >= 1000) return intFmt.format(n)
  if (n >= 0.01) return n.toFixed(2)
  return n.toFixed(Math.min(10, 1 - Math.floor(Math.log10(n))))
}

function fmtCount(n) {
  if (n <= 0) return '0'
  if (n >= 1e12) return (n / 1e12).toFixed(2) + 'T'
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (n >= 100) return intFmt.format(n)
  if (n >= 1) return n.toFixed(1)
  if (n >= 0.01) return n.toFixed(2)
  return n.toFixed(Math.min(10, 1 - Math.floor(Math.log10(n))))
}

function fmtElapsed(s) {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/* ---------- odometer: per-character spans, rolled via WAAPI ---------- */
function makeOdometer(el) {
  let spans = []
  let rolledAt = []
  let last = ''
  return (str) => {
    if (str === last) return
    last = str
    if (str.length !== spans.length) {
      el.textContent = ''
      spans = []
      rolledAt = []
      for (const ch of str) {
        const s = document.createElement('span')
        s.textContent = ch
        el.appendChild(s)
        spans.push(s)
        rolledAt.push(0)
      }
      return
    }
    const now = performance.now()
    for (let i = 0; i < spans.length; i++) {
      if (spans[i].textContent !== str[i]) {
        spans[i].textContent = str[i]
        if (!rm.matches && now - rolledAt[i] > 220) {
          rolledAt[i] = now
          spans[i].animate(
            [
              { transform: 'translateY(-0.65em)', opacity: 0.15 },
              { transform: 'translateY(0)', opacity: 1 },
            ],
            { duration: 180, easing: 'ease-out' },
          )
        }
      }
    }
  }
}

/* ---------- salary (yours, allegedly) ---------- */
let salary = 35_000
try {
  const saved = parseInt(localStorage.getItem(SALARY_KEY), 10)
  if (Number.isFinite(saved) && saved >= 0) salary = saved
} catch { /* private browsing: the taxman finds nothing */ }

/* ---------- build the cards ---------- */
const rowsEl = document.getElementById('rows')
let salaryInput = null

for (const row of rows) {
  const card = document.createElement('article')
  card.className = row.you ? 'mcard mcard--you' : 'mcard'

  const head = document.createElement('div')
  head.className = 'mcard__head'
  const name = document.createElement('span')
  name.className = 'mcard__name'
  name.textContent = `${row.emoji} ${row.name}`
  const rate = document.createElement('span')
  rate.className = 'mcard__rate'
  head.append(name, rate)

  const amount = document.createElement('div')
  amount.className = 'mcard__amount digits'
  const eq = document.createElement('div')
  eq.className = 'mcard__eq'
  card.append(head, amount, eq)

  if (row.you) {
    const srow = document.createElement('div')
    srow.className = 'salaryrow'
    const lbl = document.createElement('label')
    lbl.htmlFor = 'salaryInput'
    lbl.textContent = 'annual salary £'
    const input = document.createElement('input')
    input.id = 'salaryInput'
    input.type = 'text'
    input.inputMode = 'numeric'
    input.autocomplete = 'off'
    input.value = intFmt.format(salary)
    const note = document.createElement('span')
    note.textContent = "we won't tell HMRC 🤫"
    srow.append(lbl, input, note)
    card.appendChild(srow)
    salaryInput = input
  } else {
    rate.textContent = `${row.blurb} · ≈ ${row.sym}${fmtRate(row.perSec)}/sec`
  }

  rowsEl.appendChild(card)
  row.rateEl = rate
  row.eqEl = eq
  row.setAmount = makeOdometer(amount)
}

function applySalary() {
  const you = rows[0]
  you.perSec = salary / YEAR
  you.rateEl.textContent = `£${intFmt.format(salary)}/year, "allegedly" · ≈ £${fmtRate(you.perSec)}/sec`
}
applySalary()

salaryInput.addEventListener('input', () => {
  const digits = salaryInput.value.replace(/[^0-9]/g, '').slice(0, 12)
  salary = digits ? parseInt(digits, 10) : 0
  applySalary()
  try { localStorage.setItem(SALARY_KEY, String(salary)) } catch { /* shrug */ }
})
salaryInput.addEventListener('blur', () => {
  salaryInput.value = intFmt.format(salary)
})

/* ---------- toast ---------- */
const toastEl = document.getElementById('toast')
let toastTimer = 0
function showToast(msg) {
  toastEl.textContent = msg
  toastEl.classList.add('is-show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 4200)
}

/* ---------- confetti ---------- */
const cCanvas = document.getElementById('confetti')
const cctx = cCanvas.getContext('2d')
const CONFETTI_COLORS = ['#86efac', '#4ade80', '#facc15', '#f4f0ff', '#fda4af']
let particles = []

function sizeConfetti() {
  cCanvas.width = Math.floor(innerWidth * devicePixelRatio)
  cCanvas.height = Math.floor(innerHeight * devicePixelRatio)
  cctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
}
sizeConfetti()
addEventListener('resize', sizeConfetti)

function burst() {
  if (rm.matches) return
  const cx = innerWidth / 2
  const cy = innerHeight * 0.35
  for (let i = 0; i < 140; i++) {
    const ang = Math.random() * Math.PI * 2
    const sp = 3 + Math.random() * 9
    particles.push({
      x: cx, y: cy,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 3,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.35,
      w: 5 + Math.random() * 6,
      h: 4 + Math.random() * 4,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      life: 1,
    })
  }
}

function stepConfetti(dt) {
  if (!particles.length) return
  cctx.clearRect(0, 0, innerWidth, innerHeight)
  const alive = []
  for (const p of particles) {
    p.vy += 0.16 * dt
    p.vx *= 0.99
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.rot += p.vr * dt
    p.life -= 0.007 * dt
    if (p.life <= 0 || p.y > innerHeight + 30) continue
    alive.push(p)
    cctx.save()
    cctx.translate(p.x, p.y)
    cctx.rotate(p.rot)
    cctx.globalAlpha = Math.min(1, p.life * 2)
    cctx.fillStyle = p.color
    cctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h)
    cctx.restore()
  }
  particles = alive
  if (!particles.length) cctx.clearRect(0, 0, innerWidth, innerHeight)
}

/* ---------- the machine itself ---------- */
const setGrand = makeOdometer(document.getElementById('grandTotal'))
const elapsedEl = document.getElementById('elapsed')
const resetBtn = document.getElementById('resetBtn')

let t0 = performance.now()
let prev = t0
let milestoneIdx = 0
let lastElapsed = -1

resetBtn.addEventListener('click', () => {
  t0 = performance.now()
  milestoneIdx = 0
  lastElapsed = -1
  particles = []
  cctx.clearRect(0, 0, innerWidth, innerHeight)
  showToast('machine reset. all that imaginary money? gone. poof 💨')
})

function frame(now) {
  const dt = Math.min(3, (now - prev) / 16.667)
  prev = now
  const sec = Math.max(0, (now - t0) / 1000)

  let grand = 0
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    const amt = r.perSec * sec
    const gbp = amt * r.fx
    grand += gbp
    r.setAmount(r.sym + moneyFmt.format(amt))
    const e = EQUIV[(Math.floor((sec + i * 1.31) / EQ_PERIOD) + i) % EQUIV.length]
    const line = `that's ${fmtCount(gbp / e.price)} ${e.unit} ${e.emoji}`
    if (r.eqEl.textContent !== line) r.eqEl.textContent = line
  }
  setGrand('£' + moneyFmt.format(grand))

  const es = Math.floor(sec)
  if (es !== lastElapsed) {
    lastElapsed = es
    elapsedEl.textContent = fmtElapsed(es)
  }

  let crossedMsg = ''
  while (milestoneIdx < MILESTONES.length && grand >= MILESTONES[milestoneIdx][0]) {
    crossedMsg = MILESTONES[milestoneIdx][1]
    milestoneIdx++
  }
  if (crossedMsg) {
    showToast(crossedMsg)
    burst()
  }

  stepConfetti(dt)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
