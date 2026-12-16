// The Sky toggle from the first author's homepage. The new theme spreads over
// the page in a circle from the toggle, edged with a faint prismatic ring,
// where the browser supports view transitions and the reader allows motion.
const root = document.documentElement
const button = document.getElementById('theme')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const KEY = 'ai4math-theme'

function apply(theme, persist) {
  root.dataset.theme = theme
  const dark = theme === 'dark'
  button.setAttribute('aria-pressed', dark)
  button.title = dark ? 'Switch to light mode' : 'Switch to dark mode'
  if (persist) try { localStorage.setItem(KEY, theme) } catch {}
}
apply(root.dataset.theme || 'light')

function shootingStar() {
  button.classList.remove('switching')
  void button.offsetWidth
  button.classList.add('switching')
  setTimeout(() => button.classList.remove('switching'), 1400)
}

button.addEventListener('click', () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
  if (!document.startViewTransition || reduced.matches) {
    root.classList.add('theme-fade')
    apply(next, true)
    shootingStar()
    setTimeout(() => root.classList.remove('theme-fade'), 600)
    return
  }
  const box = button.getBoundingClientRect()
  const x = box.left + box.width / 2, y = box.top + box.height / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  let ring
  root.classList.add('theme-switching')
  const transition = document.startViewTransition(() => {
    apply(next, true)
    shootingStar()
    ring = document.createElement('div')
    ring.className = 'theme-ring'
    ring.style.cssText = `--x:${x}px;--y:${y}px`
    document.body.append(ring)
  })
  const duration = 1500, easing = 'cubic-bezier(.32,.42,.24,1)'
  transition.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration, easing, pseudoElement: '::view-transition-new(root)' }
    )
    ring?.animate({ '--ring-r': ['0px', radius + 'px'] }, { duration, easing, fill: 'forwards' })
    ring?.animate([{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], { duration, fill: 'forwards' })
  }).catch(() => {})
  const done = () => { root.classList.remove('theme-switching'); ring?.remove() }
  transition.finished.then(done, done)
})

// Follow a change made in another tab.
window.addEventListener('storage', event => {
  if (event.key === KEY && event.newValue) apply(event.newValue)
})
