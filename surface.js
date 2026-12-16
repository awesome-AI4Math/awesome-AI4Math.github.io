// A pair of wireframe surfaces behind the title, drawn only when the canvas
// changes size. Each is drawn in a 1440 × 660 frame, scaled evenly and set on
// the canvas's lower edge, so the hero's height decides how high they rise.
const canvas = document.querySelector('.atmosphere canvas')
const ctx = canvas.getContext('2d')
const bell = x => Math.exp(-x * x)

function paint() {
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (!w || !h) return
  const dpr = Math.min(devicePixelRatio || 1, 1.7)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  const scale = Math.min(1.25, Math.max(.6, w / 1440))
  const top = h - 660 * scale
  for (const side of [0, 1]) {
    ctx.save()
    ctx.translate(side ? w : 0, top)
    ctx.scale(side ? -scale : scale, scale)
    const color = side ? '149 95 243' : '59 145 240'
    const at = (u, v) => [
      u + 110 * (v - .45) - 34 * Math.sin(v * 5 + u / 180),
      398 + 220 * v
        - (side ? 242 : 225) * bell((u - (side ? 137 : 105)) / 132) * bell((v - .34) * 3.55)
        + 62 * Math.sin(u / 120 + v * 4.8 + (side ? .65 : 0))
        + 32 * Math.cos(u / 88 - v * 5)
        - 66 * bell((u - 245) / 138) * bell((v - .87) * 5)
    ]
    const fade = ctx.createLinearGradient(0, 0, 560, 0)
    for (const [t, alpha] of [[0, .66], [.25, .74], [.5, .4], [.78, .12], [1, 0]]) fade.addColorStop(t, `rgb(${color} / ${alpha})`)
    ctx.strokeStyle = fade
    ctx.fillStyle = fade
    // Depth-sorted strips leave highlights where the wireframe folds over.
    for (let row = 0; row <= 40; row++) {
      const v = row / 40
      ctx.beginPath()
      for (let u = -160; u <= 760; u += 4) ctx.lineTo(...at(u, v))
      ctx.lineWidth = .85
      ctx.globalAlpha = .8 * (1 - .66 * v)
      ctx.stroke()
      if (row === 40) break
      for (let u = 760; u >= -160; u -= 4) ctx.lineTo(...at(u, v + .025))
      ctx.globalAlpha = .09
      ctx.fill()
    }
    ctx.lineWidth = .75
    for (let u = -160; u < 720; u += 12) {
      ctx.beginPath()
      for (let v = 0; v <= 1.002; v += .01) ctx.lineTo(...at(u, v))
      ctx.globalAlpha = .55
      ctx.stroke()
    }
    const points = side ? [[-4, .45], [116, .4], [236, .575], [344, .8]] : [[-16, .3], [116, .375], [212, .75], [308, .525]]
    for (const [u, v] of points) {
      const [x, y] = at(u, v)
      ctx.globalAlpha = .9
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, 2 * Math.PI)
      ctx.fill()
      ctx.lineWidth = 1.5
      ctx.strokeStyle = '#fff'
      ctx.stroke()
      ctx.strokeStyle = fade
    }
    ctx.restore()
  }
}
let size
new ResizeObserver(() => {
  const next = canvas.clientWidth + 'x' + canvas.clientHeight
  if (next !== size) { size = next; paint() }
}).observe(canvas)

// The hero's layers, and the map preview below it, stop moving once they
// scroll out of view.
const hero = document.querySelector('.hero')
const band = document.querySelector('.directory')
const watch = new IntersectionObserver(entries => {
  for (const entry of entries) entry.target.classList.toggle('still', !entry.isIntersecting)
})
watch.observe(hero)
if (band) watch.observe(band)

// The title's gloss: one sweep every nine seconds while the hero is in view.
const title = hero.querySelector('h1 em')
const calm = matchMedia('(prefers-reduced-motion: reduce)')
function gloss() {
  if (calm.matches || document.hidden || hero.classList.contains('still')) return
  title.classList.remove('gloss')
  void title.offsetWidth
  title.classList.add('gloss')
}
title.addEventListener('animationend', () => title.classList.remove('gloss'))
if (!calm.matches) {
  setTimeout(gloss, 2200)
  setInterval(gloss, 9000)
}
