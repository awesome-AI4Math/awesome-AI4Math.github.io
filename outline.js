import { icon } from './icons.js'

// Figures may illustrate a later discussion as well as the section in which
// they first appear. Nested headings inherit their parent's illustration.
const related = {
  1: 3, '1.1': 6, '1.2': 1, '1.3': 4, '1.4': 5, '1.5.1': 9,
  2: 5, '2.1': 4,
  3: 7, '3.1': 6, '3.2': 5, '3.4': 8, '3.5': 11, '3.6': 6,
  4: 9, '4.2': 11, '4.2.2': 10, '4.3': 12, '4.3.2': 4, '4.4': 4,
  5: 1, '5.1': 5, '5.3': 4,
  6: 2, '6.2': 5, '6.4': 14, '6.5': 6, '6.6': 13,
  7: 13,
  8: 14, '8.1': 5, '8.2': 7, '8.3': 3, '8.6': 1, '8.8': 2,
  9: 4, '9.1': 6, '9.4': 6, '9.5': 9, '9.6': 5,
  10: 4, '10.1': 7, '10.3': 14, '10.5': 1, '10.6': 2, '10.9': 2, '10.10': 10, '10.12': 13,
  11: 13, '11.3': 14, '11.4': 10, '11.6': 5, '11.7': 12, '11.8': 4, '11.9': 2, '11.10': 14,
  12: 3, 13: 9
}

const pdf = page => `assets/ai4math.pdf#page=${page}`
const safe = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const picture = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9" r="1.5"/><path d="m4 17 4-4 3 3 5-6 5 6"/></svg>'

function row(item, inherited) {
  const { number, title, page, children } = item
  const figure = related[number] || inherited
  const id = 'parts-' + number.replaceAll('.', '-')
  const label = `<span class="toc-number">${number}</span><span>${safe(title)}</span>`
  const heading = children?.length
    ? `<button class="toc-heading" aria-expanded="false" aria-controls="${id}">${icon('next')}${label}</button>`
    : `<a class="toc-heading" href="${pdf(page)}" target="_blank" rel="noopener">${label}</a>`
  const nested = children?.length
    ? `<ol id="${id}" hidden>${children.map(c => row(c, figure)).join('')}</ol>` : ''
  return `<li>
    <div class="toc-row" data-figure="${figure}">
      ${heading}
      <button class="toc-image" aria-label="View related figure ${figure}" aria-haspopup="dialog">${picture}</button>
      <a class="toc-page" href="${pdf(page)}" target="_blank" rel="noopener" ${children?.length ? '' : 'tabindex="-1"'}
        aria-label="Open section ${number} on page ${page} of the PDF">p. ${page} ${icon('external')}</a>
    </div>${nested}
  </li>`
}

const controls = `
  <div class="fig-controls">
    <button class="circle" data-step="-1" aria-label="Previous figure" title="Previous figure (←)">${icon('prev')}</button>
    <span class="fig-number" aria-live="polite" aria-atomic="true"></span>
    <button class="circle" data-step="1" aria-label="Next figure" title="Next figure (→)">${icon('next')}</button>
  </div>`

export function initOutline({contents}) {
  const root = document.getElementById('contents')
  const figures = contents.flatMap(section => section.figures || [])
  root.setAttribute('aria-labelledby', 'contents-title')
  root.innerHTML = `
    <div class="section-bar">
      <div><span class="eyebrow"><b>5</b> Inside the paper</span><h2 id="contents-title">Survey contents</h2></div>
      <p class="description">Select a section to show its subsections. <span class="toc-desktop">Hover a heading to preview a related figure.</span><span class="toc-mobile">Tap the picture icon to view a related figure.</span> Page numbers open the PDF.</p>
    </div>
    <div class="toc-layout">
      <div class="toc-col">
        <ol class="toc-index">${contents.map(s => row(s, 9)).join('')}</ol>
        <button class="pill toc-all">${icon('down')} Expand all</button>
      </div>
      <figure class="glass toc-preview" aria-label="Survey figures">
        <div class="fig-toolbar">${controls}
          <button class="pill fig-expand" aria-haspopup="dialog">${icon('expand')} Enlarge</button>
        </div>
        <button class="fig-art" aria-haspopup="dialog" tabindex="-1">
          <img loading="lazy" decoding="async" alt="">
        </button>
        <figcaption>
          <h3></h3><p></p>
          <a class="text-link" target="_blank" rel="noopener"></a>
        </figcaption>
      </figure>
    </div>`

  const viewer = document.createElement('dialog')
  viewer.className = 'figure-viewer'
  viewer.setAttribute('aria-labelledby', 'viewer-title')
  viewer.setAttribute('aria-describedby', 'viewer-description')
  viewer.innerHTML = `
    <div class="dialog-head">
      <h2 id="viewer-title"></h2>
      <button class="circle fig-close" aria-label="Close figure" autofocus>${icon('close')}</button>
    </div>
    <p id="viewer-description" hidden></p>
    <div class="fig-scroll">
      <button class="fig-zoom" aria-pressed="false" aria-label="Zoom in"><img alt=""></button>
    </div>
    <div class="fig-toolbar">${controls}
      <button class="pill fig-scale">${icon('expand')} Zoom in</button>
      <a class="text-link" target="_blank" rel="noopener"></a>
    </div>`
  document.body.append(viewer)

  const list = root.querySelector('.toc-index')
  const preview = root.querySelector('.toc-preview')
  const all = root.querySelector('.toc-all')
  const headings = [...list.querySelectorAll('[aria-controls]')]
  const scroll = viewer.querySelector('.fig-scroll')
  const zoom = viewer.querySelector('.fig-zoom')
  const scale = viewer.querySelector('.fig-scale')
  let current, timer

  function toggle(button, open) {
    button.setAttribute('aria-expanded', open)
    document.getElementById(button.getAttribute('aria-controls')).hidden = !open
  }

  function updateAll() {
    const expanded = headings.every(button => button.getAttribute('aria-expanded') === 'true')
    all.dataset.expanded = expanded
    all.innerHTML = icon('down') + (expanded ? ' Collapse all' : ' Expand all')
  }
  all.onclick = () => {
    headings.forEach(button => toggle(button, all.dataset.expanded !== 'true'))
    updateAll()
  }

  function setZoom(enlarged, event) {
    let x = .5, y = .5
    const image = zoom.querySelector('img')
    if (enlarged && event?.detail && image.naturalWidth) {
      // Account for the space around a fitted image when zooming at a point.
      const rect = image.getBoundingClientRect()
      const ratio = Math.min(rect.width / image.naturalWidth, rect.height / image.naturalHeight)
      x += (event.clientX - rect.left - rect.width / 2) / (image.naturalWidth * ratio)
      y += (event.clientY - rect.top - rect.height / 2) / (image.naturalHeight * ratio)
    }
    const label = enlarged ? 'Fit to screen' : 'Zoom in'
    zoom.setAttribute('aria-pressed', enlarged)
    scale.innerHTML = icon('expand') + ' ' + label
    if (enlarged) {
      scroll.scrollLeft = x * zoom.offsetWidth - scroll.clientWidth / 2
      scroll.scrollTop = y * zoom.offsetHeight - scroll.clientHeight / 2
    }
  }

  function render(target, figure) {
    const full = target === viewer
    const { number, title, description, page } = figure
    target.querySelector('.fig-number').textContent = `Figure ${number} of ${figures.length}`
    target.querySelector(full ? 'h2' : 'h3').textContent = title
    const link = target.querySelector('.text-link')
    link.href = pdf(page)
    link.innerHTML = `PDF p. ${page} ${icon('external')}`
    const image = target.querySelector('img')
    image.src = `assets/figures/${number}${full ? '' : '-preview'}.webp`
    image.alt = full ? description : title
    if (full) {
      viewer.querySelector('#viewer-description').textContent = description
      setZoom(false)
    } else {
      preview.querySelector('.fig-art').setAttribute('aria-label', 'Enlarge ' + title)
      preview.querySelector('p').textContent = description
    }
  }

  function select(number) {
    clearTimeout(timer)
    if (current?.number === number) return
    current = figures[(number - 1 + figures.length) % figures.length]
    render(preview, current)
    if (viewer.open) render(viewer, current)
  }

  function enlarge() {
    render(viewer, current)
    viewer.showModal()
  }

  list.onclick = event => {
    const heading = event.target.closest('button.toc-heading')
    if (heading) {
      toggle(heading, heading.getAttribute('aria-expanded') !== 'true')
      updateAll()
    }
    if (heading || event.target.closest('.toc-image')) {
      select(Number(event.target.closest('.toc-row').dataset.figure))
      if (!heading) enlarge()
    }
  }
  list.querySelectorAll('.toc-row').forEach(item => {
    const show = () => select(Number(item.dataset.figure))
    item.onpointerenter = event => {
      if (event.pointerType !== 'touch') timer = setTimeout(show, 75)
    }
    item.onpointerleave = () => clearTimeout(timer)
    item.addEventListener('focusin', show)
  })

  for (const target of [preview, viewer]) {
    target.querySelectorAll('[data-step]').forEach(button => {
      button.onclick = () => select(current.number + Number(button.dataset.step))
    })
    target.onkeydown = event => {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (target === viewer && scroll.contains(event.target) && zoom.getAttribute('aria-pressed') === 'true') return
      event.preventDefault()
      select(current.number + (event.key === 'ArrowRight' ? 1 : -1))
    }
  }
  preview.querySelector('.fig-art').onclick = enlarge
  preview.querySelector('.fig-expand').onclick = enlarge
  viewer.querySelector('.fig-close').onclick = () => viewer.close()
  viewer.onclick = event => { if (event.target === viewer) viewer.close() }
  zoom.onclick = event => setZoom(zoom.getAttribute('aria-pressed') !== 'true', event)
  scale.onclick = () => setZoom(zoom.getAttribute('aria-pressed') !== 'true')
  select(9)
  // Open a figure in the viewer, as the site search does.
  return { open(number) { select(number); enlarge() } }
}
