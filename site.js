import { icon } from './icons.js'
import './surface.js'
import './theme.js'
import { initTimeline } from './chronology.js'
import { initTaxonomy } from './taxonomy.js'
import { initOutline } from './outline.js'
import { highlightBib, copyText, notify } from './shared.js'

const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

// -- Navigation: the menu on small screens and the puck under the current section
const nav = $('#nav')
const menu = $('#menu')
function showMenu(open) {
  nav.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', open)
  // The links come before the button in the page, so lead focus into them.
  if (open) (nav.querySelector('a[aria-current]') || nav.querySelector('a'))?.focus()
}
menu.onclick = event => { event.stopPropagation(); showMenu(!nav.classList.contains('open')) }
document.addEventListener('click', event => { if (!nav.contains(event.target)) showMenu(false) })
nav.addEventListener('click', event => { if (event.target.closest('a')) showMenu(false) })
nav.addEventListener('focusout', event => {
  if (nav.classList.contains('open') && !nav.contains(event.relatedTarget) && event.relatedTarget !== menu) showMenu(false)
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) { showMenu(false); menu.focus() }
})

const puck = $('.puck')
const links = $$('#nav a[href^="#"]')
const sections = links.map(a => document.getElementById(a.hash.slice(1)))
let tops = [], current
function measure() {
  tops = sections.map(el => el.getBoundingClientRect().top + scrollY)
  track()
}
function place(link, instant) {
  if (!link || !link.offsetWidth) return
  puck.classList.toggle('instant', !!instant)
  puck.style.width = link.offsetWidth + 'px'
  puck.style.transform = `translateX(${link.offsetLeft}px)`
  puck.classList.add('on')
  if (instant) requestAnimationFrame(() => puck.classList.remove('instant'))
}
function track() {
  let index = tops.findLastIndex(top => top < scrollY + innerHeight * .3)
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) index = links.length - 1
  const active = links[Math.max(0, index)]
  if (active === current) return
  current?.removeAttribute('aria-current')
  const first = !current
  current = active
  current.setAttribute('aria-current', 'location')
  if (!hovering) place(current, first)
}
let hovering = false
links.forEach(a => {
  a.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { hovering = true; place(a) } })
  a.addEventListener('focus', () => place(a))
})
nav.addEventListener('pointerleave', () => { hovering = false; place(current) })
nav.addEventListener('focusout', () => place(current))
let ticking = false
addEventListener('scroll', () => {
  if (ticking) return
  ticking = true
  requestAnimationFrame(() => { ticking = false; track() })
}, { passive:true })
new ResizeObserver(measure).observe(document.body)
new ResizeObserver(() => place(current, true)).observe(nav)
document.fonts?.ready.then(() => { measure(); place(current, true) })
measure()

for (const a of $$('a[href^="http"]')) { a.target = '_blank'; a.rel = 'noopener' }

// -- Dialog
const modal = $('#modal')
const body = $('#dialog-body')
export function openModal(title, html, view = '') {
  modal.className = view
  $('#modal-title').textContent = title
  body.innerHTML = html
  if (!modal.open) modal.showModal()
  else $('#close').focus({ preventScroll:true })
  body.scrollTop = 0
}
$('#close').onclick = () => modal.close()
modal.addEventListener('click', event => {
  if (event.target !== modal) return
  const r = modal.getBoundingClientRect()
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) modal.close()
})

// -- Copying: every .copy button copies the BibTeX of its own citation block
document.addEventListener('click', async event => {
  const button = event.target.closest('.copy')
  if (!button) return
  const code = button.closest('.citation').querySelector('code')
  const ok = await copyText(code.textContent, code)
  if (!ok) return
  button.dataset.label ??= button.innerHTML
  button.classList.add('done')
  button.innerHTML = icon('check') + 'Copied'
  clearTimeout(button.reset)
  button.reset = setTimeout(() => { button.innerHTML = button.dataset.label; button.classList.remove('done') }, 1800)
})
const emails = $$('.emails a').map(a => a.href.replace('mailto:', ''))
$('#authors').onclick = async () => {
  if (await copyText(emails.join(', '))) notify('All five addresses copied')
}
const survey = $('#bibtex code')
survey.innerHTML = highlightBib(survey.textContent)

// -- The map card plays a short tour of the map, in the current theme. It
// loads when it first comes into view, plays only while visible, and stays
// on its poster for readers who prefer less motion.
const tour = $('.map-poster video')
if (tour) {
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const theme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  let showing = false
  function setSource() {
    const at = tour.currentTime || 0
    tour.poster = `assets/previews/map-${theme()}.webp`
    if (!showing || still.matches) return
    const src = tour.dataset[theme()]
    if (tour.getAttribute('src') === src) return
    tour.src = src
    // Pick up where the other theme's tour was, once the new one knows its length.
    tour.addEventListener('loadedmetadata', () => { tour.currentTime = Math.min(at, tour.duration || 0) }, { once:true })
    tour.play().catch(() => {})
  }
  new IntersectionObserver(([entry]) => {
    showing = entry.isIntersecting
    if (showing && !still.matches) { setSource(); tour.play().catch(() => {}) }
    else tour.pause()
  }).observe(tour)
  new MutationObserver(setSource).observe(document.documentElement, { attributeFilter:['data-theme'] })
  setSource()
}

// -- The page's ending: the zeta curve plays once in view and replays on a click
const zeta = $('#zeta')
if (zeta) {
  const play = () => { zeta.classList.remove('play'); void zeta.offsetWidth; zeta.classList.add('play') }
  new IntersectionObserver((entries, watcher) => {
    if (entries.some(entry => entry.isIntersecting)) { play(); watcher.disconnect() }
  }, { threshold:.45 }).observe(zeta)
  zeta.querySelector('.zeta-play').addEventListener('click', play)
}

// -- The visitor map from mapmyvisitors.com, in the colours of the homepage's
// widget. Like the homepage's, it loads after the page, so it never holds the
// page up. It replaces the link only once it has drawn something, so a
// blocked widget leaves the link in place. Paste the widget's d= token into
// data-token on .visitors in index.html. w=a sizes the map to .map-frame.
const visitors = $('.visitors')
const token = visitors?.dataset.token?.trim()
if (token && location.protocol.startsWith('http')) {
  const load = () => {
    const frame = document.createElement('div')
    frame.className = 'map-frame'
    new MutationObserver((changes, watcher) => {
      if (frame.querySelector('img,canvas,svg,iframe,div')) { visitors.classList.add('live'); watcher.disconnect() }
    }).observe(frame, { childList:true, subtree:true })
    const map = document.createElement('script')
    map.id = 'mapmyvisitors'
    map.type = 'text/javascript'
    map.src = 'https://mapmyvisitors.com/map.js?cl=ffffff&w=a&t=tt&d=' + encodeURIComponent(token) + '&co=71addc&cmo=deac7c&cmn=b4d27c'
    frame.append(map)
    visitors.append(frame)
  }
  if (document.readyState === 'complete') load()
  else addEventListener('load', load, { once:true })
}

console.log('%c\u{1D701}(\u{1D460}) = \u2211 \u{1D45B}\u207B\u02E2', 'font:20px "Latin Modern Math",serif;color:#6656ee',
  '\nHello, fellow mathematician. The final boss waits at the foot of the page.')

// -- The library problem
function demo() {
  const rooms = Number($('#rooms').value), boxes = Number($('#boxes').value)
  for (const id of ['rooms','boxes']) {
    const input = $('#' + id)
    input.nextElementSibling.value = input.value
    $('#' + id + '-value').textContent = input.value
    $('#n-' + id).textContent = input.value
  }
  const total = 350 + boxes * 25 - 80, other = 350 + rooms * 25 - 80
  $('#correct').textContent = total
  $('#incorrect').textContent = other
  $('#verdict').textContent = rooms === boxes
    ? `Both equations give ${total}. Change the number of boxes or rooms to see which one tracks the books.`
    : `Only the first equation counts books. Using rooms instead of boxes gives ${Math.abs(other - total)} ${other > total ? 'too many' : 'too few'} books.`
}
$('#boxes').oninput = $('#rooms').oninput = demo
$('#reset-demo').onclick = () => { $('#rooms').value = $('#boxes').value = 12; demo() }
const steps = $$('.stages button')
const stageNotes = [
  $('#stage-note').textContent,
  'A solver builds an equation from the quantities it chose. Both candidates use valid arithmetic, but only the first multiplies boxes by books per box.',
  'A calculator can check the arithmetic. To check the meaning, vary only the number of rooms: the total should stay the same.'
]
steps.forEach((button, index) => button.onclick = () => {
  steps.forEach((item, i) => item.setAttribute('aria-pressed', i === index))
  $('#stage-note').textContent = stageNotes[index]
  $('.example').dataset.stage = index
})

// -- The companion repository's live counts, when GitHub answers
async function repoCounts() {
  // GitHub allows 60 anonymous requests an hour per address, so ask at most
  // twice a day and keep the counts written in the page otherwise.
  let data
  try { data = JSON.parse(localStorage.getItem('ai4math-repo') || 'null') } catch {}
  if (!data || Date.now() - data.time > 12 * 36e5) {
    const r = await fetch('https://api.github.com/repos/Starscream-11813/awesome-AI4Math')
    if (!r.ok) return
    const j = await r.json()
    data = { stars:j.stargazers_count, forks:j.forks_count, time:Date.now() }
    try { localStorage.setItem('ai4math-repo', JSON.stringify(data)) } catch {}
  }
  if (Number.isFinite(data.stars)) $('#repo-stars b').textContent = data.stars
  if (Number.isFinite(data.forks)) $('#repo-forks b').textContent = data.forks
}
if (location.protocol.startsWith('http')) repoCounts().catch(() => {})

// -- Survey data
const labels = {
  word:'Word problems', language:'Language models', visual:'Geometry & vision',
  proof:'Formal proofs', discovery:'Discovery', evaluation:'Evaluation', foundations:'Foundations'
}
const topicColor = { word:'--sym', language:'--llm', visual:'--geo', proof:'--formal', discovery:'--disc', evaluation:'--bench', foundations:'--context' }
const pdfLink = (page, title = 'Survey p. ' + page) =>
  `<a class="text-link" href="assets/ai4math.pdf#page=${page}" rel="noopener" target="_blank">${escape(title)} ${icon('external')}</a>`
const arxivId = url => url.match(/arxiv\.org\/(?:abs|pdf)\/([^?#\s]+?)(?:\.pdf)?$/i)?.[1]
function shortAuthors(authors) {
  const names = authors.split(/,\s*/)
  return names.length > 4 ? names.slice(0, 3).join(', ') + ' et al.' : authors
}
function sourceButtons(p, small = true) {
  const id = arxivId(p.url)
  const size = small ? ' small' : ''
  const out = id
    ? [`<a class="button arxiv${size}" href="https://arxiv.org/abs/${escape(id)}" target="_blank" rel="noopener">${icon('arxiv')}arXiv</a>`]
    : [`<a class="button pdf${size}" href="${escape(p.url)}" target="_blank" rel="noopener">${icon('paper')}Paper</a>`]
  if (!small && id) out.push(`<a class="button alphaxiv${size}" href="https://www.alphaxiv.org/abs/${escape(id)}" target="_blank" rel="noopener">${icon('chat')}alphaXiv</a>`)
  return out.join('')
}

async function loadData(name) {
  const response = await fetch('data/' + name + '.json')
  if (!response.ok) throw new Error('Could not load ' + name)
  return response.json()
}

async function start() {
  const [papers, timeline, topics, contents, results] = await Promise.all(
    ['papers','timeline','topics','contents','results'].map(loadData)
  )
  const byId = new Map(papers.map(p => [p.id, p]))
  const byRef = new Map(timeline.map(m => [m.reference, m]))
  const normalize = s => String(s).toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu, '').replace(/[^a-z0-9]+/g, '')
  const index = papers.map(p => ({ paper:p, text:normalize([p.title, p.id, p.authors, p.venue, p.year, byRef.get(p.id)?.name].join(' ')) }))
  const matches = query => {
    const words = query.trim().split(/\s+/).map(normalize).filter(Boolean)
    return index.filter(item => words.every(word => item.text.includes(word))).map(item => item.paper)
  }

  function showPaper(p, milestone) {
    const intro = milestone ? `<div class="milestone-details" data-topic="${milestone.topic}">
      <span class="eyebrow">${labels[milestone.topic]} · ${milestone.year}</span>
      <p>${escape(milestone.summary)}</p>${pdfLink(milestone.page)}</div>` : ''
    openModal(milestone ? milestone.name : 'Reference [' + p.number + ']', `${intro}
      <div class="paper-details">
        <h3>${escape(p.title)}</h3>
        <p class="meta">${escape(p.authors)}</p>
        <p class="meta">${escape(p.venue)} · ${p.year}</p>
        <div class="buttons">${sourceButtons(p, false)}
          <a class="button web" href="map/?paper=${encodeURIComponent(p.id)}">${icon('map')}On the map</a></div>
      </div>
      <div class="citation">
        <div class="cite-bar"><span class="eyebrow"><span class="bibtex-logo">B<span class="ib">ib</span>T<sub>e</sub>X</span></span><span class="grow"></span>
          <a class="text-link" download="${escape(p.id.replace(/[^\w.-]/g, '_'))}.bib" href="data:text/plain;charset=utf-8,${encodeURIComponent(p.bibtex)}">${icon('download')}.bib</a>
          <button class="copy-pill copy">${icon('copy')}Copy</button>
        </div><pre class="bib"><code>${highlightBib(p.bibtex)}</code></pre>
      </div>`)
  }
  document.addEventListener('click', event => {
    const ref = event.target.closest('[data-ref]')
    if (!ref || !byId.has(ref.dataset.ref)) return
    showPaper(byId.get(ref.dataset.ref), ref.hasAttribute('data-milestone') && byRef.get(ref.dataset.ref))
  })

  initOutline({ contents })
  const taxonomy = initTaxonomy({ papers, topics, contents })
  initTimeline({ timeline, papers, openModal, icon, escape })
  for (const stat of $$('.stats a[data-view]')) stat.addEventListener('click', () => taxonomy.show(Number(stat.dataset.view)))

  // Four settings
  $('#topics').innerHTML = topics.map(t => `<button data-setting="${t.id}" aria-pressed="false">${labels[t.id]}</button>`).join('')
  function showTopic(id) {
    const t = topics.find(t => t.id === id)
    $$('#topics button').forEach(b => b.setAttribute('aria-pressed', b.dataset.setting === id))
    const refs = t.references.map(ref => {
      const p = byId.get(ref)
      const name = byRef.get(ref)?.name || p.authors.split(',')[0].split(' ').at(-1) + ' et al.'
      return `<button class="pill" data-ref="${ref}" title="${escape(p.title)}">${escape(name)}</button>`
    })
    $('#topic').innerHTML = `<div class="topic-content" data-topic="${id}">
      <div><h3>${t.question}</h3><p>${t.body}</p></div>
      <div><span class="eyebrow">${t.title}</span><p>${t.example}</p>${pdfLink(t.page, 'Read in the survey')}</div>
      <div><div class="takeaway">${t.takeaway}</div><div class="reading">${refs.join('')}</div></div>
    </div>`
  }
  $$('#topics button').forEach(b => b.onclick = () => showTopic(b.dataset.setting))
  showTopic('word')

  // Benchmarks (Figure 14)
  const select = $('#series')
  const reportDate = new Intl.DateTimeFormat('en-US', { month:'short', year:'numeric', timeZone:'UTC' })
  // Figure 14 colours the benchmark in (a), the proof-search protocol in (b)
  // and the system in (c). The table keeps that distinction.
  let panelKey = 'c'
  function seriesColor(row) {
    const colors = ['#211cbf','#7a4dff','#1f94cc','#bc45d8']
    if (panelKey === 'a') return colors[select.selectedIndex]
    if (panelKey === 'c') return select.selectedIndex === 3 ? '#6e65ce' : colors[select.selectedIndex]
    if (/agentic|test-time RL/i.test(row.protocol)) return colors[3]
    if (/tree search|pass@\d+,/.test(row.protocol)) return colors[2]
    if (/^pass@1\b/.test(row.protocol)) return colors[0]
    return colors[1]
  }
  function drawResults() {
    const rows = results.filter(r => r.series === select.value)
    const chartTitle = panelKey === 'c' ? rows[0].system.replace('-671B', '') : select.value
    const info = rows.map(r => {
      const date = reportDate.format(new Date(r.report_date + '-01T00:00:00Z'))
      const name = panelKey === 'c' ? r.protocol : r.system
      const protocol = panelKey === 'c' ? '' : `<small>${escape(r.protocol)}</small>`
      const p = byId.get(r.citation_key)
      return `<div class="plot-row">
        <div class="system">${escape(name)}${protocol}</div>
        <div class="value"><div class="bar"><i style="width:${Number(r.value_pct)}%;background:${seriesColor(r)}"></i></div><strong>${r.value_pct}%</strong></div>
        <button class="source" data-ref="${p.id}" title="${escape(r.source)} · ${escape(r.locator)}">${date} [${p.number}]</button>
      </div>`
    })
    $('#chart').innerHTML = `<div class="chart-heading"><strong>${escape(chartTitle)}</strong><span>Reported score</span><span>Source</span></div>${info.join('')}`
    $('#chart-note').textContent = panelKey === 'c'
      ? 'The model stays fixed while the number of attempts or the selection method changes.'
      : panelKey === 'a'
        ? 'A single answer, a majority vote and a ranked selection use different amounts of computation.'
        : 'Pass@k counts problems solved in at most k attempts. Check the benchmark version and search budget.'
  }
  function selectPanel(key) {
    panelKey = key
    $$('#panels button').forEach(b => b.setAttribute('aria-pressed', b.dataset.panel === key))
    const names = [...new Set(results.filter(r => r.panel[1] === key).map(r => r.series))]
    select.replaceChildren(...names.map(name => new Option(name, name)))
    drawResults()
  }
  select.onchange = drawResults
  $$('#panels button').forEach(b => b.onclick = () => selectPanel(b.dataset.panel))
  selectPanel('c')

  // Paper library
  const query = $('#query'), filter = $('#filter'), order = $('#order')
  Object.entries(labels).forEach(([key, label]) => filter.add(new Option(label, key)))
  const size = 10
  let page = 1
  function renderPapers(to = 1) {
    page = to
    const found = matches(query.value).filter(p => !filter.value || p.topics.includes(filter.value))
    if (order.value === 'new') found.sort((a, b) => b.year - a.year)
    if (order.value === 'old') found.sort((a, b) => a.year - b.year)
    if (order.value === 'title') found.sort((a, b) => a.title.localeCompare(b.title))
    const last = Math.max(1, Math.ceil(found.length / size))
    page = Math.min(page, last)
    const from = (page - 1) * size
    $('#result-count').textContent = found.length ? `${from + 1}–${Math.min(found.length, from + size)} of ${found.length} references` : 'No matches'
    $('#reset-filters').hidden = !(query.value || filter.value || order.value !== 'cited')
    $('#paper-list').innerHTML = found.slice(from, from + size).map(p => `
      <div class="paper">
        <span class="ref-number">[${p.number}]</span>
        <div><button data-ref="${p.id}" class="paper-title">${escape(p.title)}</button>
          <div class="byline"><span class="topic-dots" title="${p.topics.map(t => labels[t]).join(', ')}">${p.topics.map(t => `<i style="--t:var(${topicColor[t]})"></i>`).join('')}</span>${escape(shortAuthors(p.authors))} · <span class="venue">${escape(p.venue)}</span> · ${p.year}</div>
        </div>
        <div class="paper-links">${sourceButtons(p)}
          <button data-ref="${p.id}" class="button bibtex small" aria-label="BibTeX for reference ${p.number}"><span class="bibtex-logo">B<span class="ib">ib</span>T<sub>e</sub>X</span></button>
        </div>
      </div>`).join('') || '<p class="empty">No references found. Try another author, system name or research topic.</p>'
    const pages = [...new Set([1, page - 1, page, page + 1, last])].filter(i => i > 0 && i <= last)
    const buttons = pages.map((n, i) => `${i && pages[i - 1] < n - 1 ? '<span>…</span>' : ''}<button class="circle" data-page="${n}" aria-label="Page ${n}" ${page === n ? 'aria-current="page"' : ''}>${n}</button>`)
    $('#pagination').innerHTML = last <= 1 ? '' : `
      <button class="circle" data-page="${page - 1}" aria-label="Previous page" ${page === 1 ? 'disabled' : ''}>${icon('prev')}</button>
      ${buttons.join('')}
      <button class="circle" data-page="${page + 1}" aria-label="Next page" ${page === last ? 'disabled' : ''}>${icon('next')}</button>`
  }
  $('#pagination').onclick = event => {
    const target = event.target.closest('button[data-page]')
    if (!target) return
    renderPapers(Number(target.dataset.page))
    const top = $('#library').getBoundingClientRect().top
    if (top < 70) $('#library').scrollIntoView({ block:'start' })
    $('#paper-list .paper-title')?.focus({ preventScroll:true })
  }
  query.oninput = filter.onchange = order.onchange = () => renderPapers()
  $('#reset-filters').onclick = () => {
    query.value = filter.value = ''
    order.value = 'cited'
    renderPapers()
    query.focus()
  }
  renderPapers()

  // Site search: sections, milestones, chapters and references
  const sectionIndex = links.map(link => ({ title:link.textContent.trim(), url:link.hash }))
    .concat([{ title:'Interactive paper map', url:'map/' }, { title:'Four research settings', url:'#settings' }, { title:'News and updates', url:'#news' }, { title:'Full abstract', url:'#full-abstract' }])
  const chapterIndex = contents.flatMap(s => [s, ...s.children.flatMap(c => [c, ...(c.children || [])])])
  function openSearch() {
    openModal('Search AI4Math', `<label class="search-field">${icon('search')}<input id="search-all" type="search" autocomplete="off" placeholder="Sections, milestones, chapters and papers" aria-label="Search the website" aria-controls="hits"></label><div id="hits" aria-live="polite"></div>`, 'search-modal')
    const input = $('#search-all'), hits = $('#hits')
    let active = -1
    const rows = () => [...hits.querySelectorAll('.quick-row')]
    function mark(i) {
      const all = rows()
      active = i >= 0 && i < all.length ? i : -1
      all.forEach((row, n) => row.classList.toggle('active', n === active))
      all[active]?.scrollIntoView({ block:'nearest' })
    }
    function step(delta) {
      const n = rows().length
      if (n) mark(active < 0 ? (delta > 0 ? 0 : n - 1) : (active + delta + n) % n)
    }
    function search() {
      const text = normalize(input.value)
      const group = (title, items) => items.length ? `<div class="hit-group">${title}</div>${items.join('')}` : ''
      const shortcuts = sectionIndex.filter(s => normalize(s.title).includes(text)).slice(0, text ? 4 : 12).map(s =>
        `<a class="quick-row" href="${s.url}">${icon('arrow')}<strong>${escape(s.title)}</strong><span>${s.url === 'map/' ? 'Map' : 'On this page'}</span></a>`)
      const milestones = text ? timeline.filter(m => normalize(m.name + ' ' + m.summary).includes(text)).slice(0, 4).map(m =>
        `<button class="quick-row" data-ref="${m.reference}" data-milestone>${icon('timeline')}<strong>${escape(m.name)}</strong><span>${m.year}</span></button>`) : []
      const chapters = text ? chapterIndex.filter(s => normalize(s.title).includes(text)).slice(0, 4).map(s =>
        `<a class="quick-row" href="assets/ai4math.pdf#page=${s.page}" target="_blank" rel="noopener">${icon('book')}<strong>§${s.number} ${escape(s.title)}</strong><span>p. ${s.page}</span></a>`) : []
      const refs = text ? matches(input.value) : []
      const articles = refs.slice(0, 8).map(p => `<button class="quick-row" data-ref="${p.id}">${icon('paper')}<strong>${escape(p.title)}</strong><span>${p.year}</span></button>`)
      hits.innerHTML = (group('Sections', shortcuts) + group('Milestones', milestones) + group('Survey chapters', chapters) + group('References', articles))
        || '<p class="empty"><span class="tex">∄</span> a match. Try a shorter phrase or another spelling.</p>'
      if (refs.length > 8) {
        const more = document.createElement('button')
        more.className = 'text-link'
        more.innerHTML = `See all ${refs.length} references in the library ${icon('arrow')}`
        more.onclick = () => {
          filter.value = ''
          query.value = input.value
          renderPapers()
          modal.close()
          $('#papers').scrollIntoView()
        }
        hits.append(more)
      }
      mark(text ? 0 : -1)
    }
    input.oninput = search
    input.onkeydown = event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); step(event.key === 'ArrowDown' ? 1 : -1) }
      else if (event.key === 'Enter') { event.preventDefault(); (rows()[active] || rows()[0])?.click() }
      else if (event.key === 'Escape') { event.preventDefault(); modal.close() }
    }
    hits.onclick = event => { if (event.target.closest('a[href^="#"]')) modal.close() }
    search()
    input.focus()
  }
  $('#search').onclick = openSearch
  document.addEventListener('keydown', e => {
    const typing = e.target.closest('input,select,textarea,[contenteditable]')
    if (((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) && !e.altKey && !document.querySelector('dialog[open]')) {
      e.preventDefault()
      openSearch()
    }
  })

  // Return to a linked section once the data has set the page height.
  const target = location.hash && document.getElementById(location.hash.slice(1))
  const navigation = performance.getEntriesByType?.('navigation')[0]?.type
  if (target && (navigation === 'navigate' || scrollY < 5)) target.scrollIntoView({ behavior:'instant' })
  if (location.hash === '#full-abstract') $('#full-abstract').open = true
  addEventListener('hashchange', () => { if (location.hash === '#full-abstract') $('#full-abstract').open = true })
  document.addEventListener('click', event => { if (event.target.closest('a[href="#full-abstract"]')) $('#full-abstract').open = true })
  measure()

  // Warm the small figure previews after the first paint, unless the reader
  // saves data. The zoomed figures and the PDF load on demand.
  if (!navigator.connection?.saveData && typeof Image === 'function') {
    const warm = () => {
      const pending = contents.flatMap(s => s.figures || []).map(f => f.number)
      const next = () => {
        if (!pending.length) return
        const image = new Image()
        image.fetchPriority = 'low'
        image.onload = image.onerror = next
        image.src = 'assets/figures/' + pending.shift() + '-preview.webp'
      }
      next()
    }
    if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout:3000 })
    else setTimeout(warm, 1300)
  }
}
start().catch(error => {
  console.error(error)
  notify('Survey data could not load. Please refresh the page.')
})
