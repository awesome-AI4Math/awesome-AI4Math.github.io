// Figure 6, projected from the paper's piecewise time axis onto a 942-unit plot.
// Each entry is [milestone, x, label side, label offset, short label].
// Three pairs sharing a release date are separated so both papers are selectable.
const lanes = [
  ['sym','Symbolic & statistical MWP',[
    ['STUDENT',32,'up',3], ['WordPro',80,'down'], ['ROBUST',130,'up'],
    ['ARIS',160,'down',-8], ['Equation templates',176,'up',28,'Templates'], ['ALGES',192,'down',11]
  ]],
  ['neu','Neural MWP',[
    ['DNS and Math23K',227,'up',-22,'DNS, Math23K'], ['GTS',263,'down'], ['Graph2Tree',280,'up',20],
    ['MWP-BERT',351,'down',-28], ['Generate & Rank',367,'up',35]
  ]],
  ['llm','Prompted & tool-augmented LLMs',[
    ['GSM8K verifiers',378,'down',-10], ['Chain-of-thought prompting',406,'up',0,'CoT'],
    ['Minerva',456,'down'], ['PAL',490,'up'], ['Program of Thoughts',508,'down',0,'PoT'],
    ['PRM800K',557,'up'], ['ToRA',592,'down'], ['DeepSeekMath',635,'up',14]
  ]],
  ['rea','Reasoning models & agents',[
    ['Multi-agent debate',557,'up'], ['Mixture-of-Agents',674,'down',-11,'MoA'],
    ['OpenAI o1',702,'down',-2,'o1'], ['DeepSeek-R1',741,'down',21],
    ['Gemini Deep Think',796,'up',12], ['SU-01',888,'down']
  ]],
  ['formal','Formal provers',[
    ['GPT-f',284,'up'], ['MiniF2F',364,'down'], ['LeanDojo',564,'up'],
    ['DeepSeek-Prover',666,'down',-48], ['AlphaProof',685,'up'], ['DeepSeek-Prover-V2',772,'down',-15],
    ['Hilbert',810,'up',-18], ['Aristotle',828,'up',26]
  ]],
  ['geo','Geometry & multimodal',[
    ['GEOS',190,'up'], ['InterGPS',328,'down'], ['PGPSNet',525,'up'],
    ['MathVista',598,'down'], ['AlphaGeometry',629,'up',-6], ['AlphaGeometry2',685,'down',7],
    ['MINT-CoT',783,'up'], ['MARS-GPS',876,'down',15]
  ]],
  ['disc','Discovery systems',[
    ['FunSearch',618,'up'], ['AlphaEvolve',776,'down',-12], ['Erdős #728',850,'down',12]
  ]]
]
const years = [[1964,32],[1985,80],[2007,130,-7],[2014,158,8],[2017,214],[2019,252],[2021,289],
  [2022,401],[2023,512],[2024,624],[2025,735],[2026,846]]
const eras = [
  ['sym','Symbolic',0,145], ['bench','Statistical',145,226], ['neu','Neural',226,369],
  ['llm','Prompted and tool-augmented LLMs',369,702], ['rea','Reasoning, proving, discovery',702,942]
]
const medals = {
  'AlphaProof':'IMO 2024 · Silver level with AlphaGeometry2',
  'AlphaGeometry2':'IMO 2024 · Silver level with AlphaProof',
  'Gemini Deep Think':'IMO 2025 · Gold level'
}
const star = `<svg class="ct-star" viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 1.5 15 8.4 22.5 9.1 16.8 14.1 18.5 21.6 12 17.6 5.5 21.6 7.2 14.1 1.5 9.1 9 8.4Z"/>
</svg>`
const pct = x => (x / 942 * 100) + '%'
const tone = key => `--ct-tone:var(--${key})`

function connections() {
  return `<svg class="ct-joins" viewBox="0 0 942 434" preserveAspectRatio="none" aria-hidden="true">
    <defs><marker id="ct-arrow" viewBox="0 0 9 9" markerWidth="6" markerHeight="6" refX="8" refY="4.5" orient="auto">
      <path d="M0 0 9 4.5 0 9 2 4.5Z" fill="currentColor" />
    </marker></defs>
    <g fill="none" stroke="currentColor" stroke-width="1.3" stroke-dasharray="4 3" marker-end="url(#ct-arrow)">
      <path d="M367 101 C367 125 378 127 378 146"/>
      <path d="M642 159 C672 181 702 193 733 212"/>
      <path d="M831 286 C846 312 851 364 850 394"/>
    </g>
    <path class="ct-imo" d="M685 290V330" stroke-width="2" stroke-dasharray="2 3"/>
  </svg>
  <span class="ct-note" aria-hidden="true" style="left:${pct(321)};top:${124 / 4.34}%">Learned selector</span>
  <span class="ct-note" aria-hidden="true" style="left:${pct(715)};top:${186 / 4.34}%">GRPO</span>
  <span class="ct-note" aria-hidden="true" style="left:${pct(879)};top:${310 / 4.34}%">Lean proof</span>`
}

export function initTimeline({timeline, papers, openModal, icon, escape}) {
  const byId = new Map(papers.map(p => [p.id, p]))
  const byName = new Map(timeline.map(m => [m.name, m]))
  const family = new Map(lanes.flatMap(([key,,entries]) => entries.map(([name]) => [name,key])))
  const chart = document.getElementById('timeline-content')
  let selected = ''

  function controls(m) {
    const p = byId.get(m.reference)
    const arxiv = p.url.match(/^https?:\/\/(?:www\.)?arxiv\.org\/abs\/([^?#]+)/i)?.[1]
    const link = (url,label) => `<a class="text-link" href="${escape(url)}" target="_blank" rel="noopener">${label}</a>`
    return `<div class="ct-actions">
      ${link(p.url,(arxiv ? 'arXiv' : 'Source')+icon('external'))}
      ${arxiv ? link('https://www.alphaxiv.org/abs/'+arxiv, 'alphaXiv'+icon('external')) : ''}
      ${link('map/?paper='+encodeURIComponent(p.id),icon('map')+'Map')}
      <button class="text-link" data-ref="${escape(p.id)}" data-milestone>${icon('quote')}BibTeX</button>
    </div>`
  }
  function filter(key,label) {
    return `<button data-ct-filter="${key}" aria-pressed="${selected === key}" style="${tone(key || 'accent')}">
      ${key ? '<i></i>' : ''}<span>${escape(label)}</span></button>`
  }
  function lane([key,label,entries]) {
    const start = entries[0][1]
    const end = entries.at(-1)[1]
    const points = entries.map(([name,x,side,shift=0,short])=>{
      const m = byName.get(name)
      const medal = medals[name]
      const tool = name === 'PAL' || name === 'Program of Thoughts'
      return `<button class="ct-point ct-${side}${tool ? ' ct-tool' : ''}" data-event="${escape(name)}"
        aria-label="${escape(name)}, ${m.year}${medal ? ', '+medal : ''}" aria-haspopup="dialog"
        aria-expanded="false" aria-controls="ct-pop"
        style="left:${pct(x)};--ct-offset:${shift}px">
        ${medal ? star : '<i></i>'}<span>${escape(short || name)}</span>
      </button>`
    }).join('')
    return `<div class="ct-lane" role="group" aria-label="${escape(label)}" data-lane="${key}" style="${tone(key)}">
      <div class="ct-line" style="left:${pct(start)};width:${pct(end-start)}"></div>${points}</div>`
  }
  chart.innerHTML = `
    <div class="ct-window">
      <div class="ct-key" role="group" aria-label="Highlight a research family">
        ${filter('','All families')}${lanes.map(([key,label]) => filter(key,label)).join('')}
        <span>First release</span>
      </div>
      <div class="ct-scroll" role="region" aria-label="Research milestones from 1964 to 2026" tabindex="0">
        <div class="ct-plot">
          <div class="ct-eras">${eras.map(([key,label,start,end])=>
            `<span style="${tone(key)};width:${pct(end-start)}">${label}</span>`).join('')}</div>
          <div class="ct-grid">
            ${years.map(([year,x,shift=0]) => `<div class="ct-year" style="left:${pct(x)}"><span style="margin-left:${shift}px">${year}</span></div>`).join('')}
            ${lanes.map(lane).join('')}
            ${connections()}
          </div>
        </div>
      </div>
    </div>
    <div class="ct-paging">
      <button class="pill" aria-label="Scroll to earlier releases">${icon('prev')} Earlier</button>
      <button class="pill" aria-label="Scroll to later releases">Later ${icon('next')}</button>
    </div>
    <div class="rail-caption">
      <div class="ct-keyline">
        <span>${star} IMO medal level</span><span><i></i>Shared method</span>
        <span><i></i>Same IMO system</span>
        <span>Early decades compressed</span>
        <a class="text-link" href="assets/ai4math.pdf#page=10" target="_blank" rel="noopener">Figure 6 ${icon('external')}</a>
      </div>
    </div>
    <div class="ct-pop" id="ct-pop" role="dialog" aria-labelledby="ct-pop-name" hidden></div>`

  const scroll = chart.querySelector('.ct-scroll')
  const popup = chart.querySelector('.ct-pop')
  const expand = document.getElementById('expand')
  const paging = chart.querySelector('.ct-paging')
  const [prev,next] = paging.querySelectorAll('button')
  let anchor, pinned = false, timer, openedAt = 0
  function close(returnFocus=false) {
    clearTimeout(timer)
    const origin = anchor
    anchor = null
    pinned = false
    popup.hidden = true
    origin?.setAttribute('aria-expanded', false)
    if (returnFocus) origin?.focus({preventScroll:true})
  }
  function show(button, pin) {
    close()
    anchor = button
    pinned = pin
    openedAt = scroll.scrollLeft
    const m = byName.get(button.dataset.event)
    const p = byId.get(m.reference)
    button.setAttribute('aria-expanded', true)
    popup.innerHTML = `
      <div class="ct-pop-head">
        <strong id="ct-pop-name">${escape(m.name)}</strong><span>${m.year}</span>
        <button class="circle" aria-label="Close milestone">${icon('close')}</button>
      </div>
      ${medals[m.name] ? `<div class="ct-award">${star}${medals[m.name]}</div>` : ''}
      <p>${escape(m.summary)}</p>
      <a class="ct-title" href="${escape(p.url)}" target="_blank" rel="noopener">${escape(p.title)} ${icon('external')}</a>
      ${controls(m)}`
    popup.hidden = false
    const marker = button.getBoundingClientRect()
    const box = chart.getBoundingClientRect()
    const left = marker.left + marker.width / 2 - box.left - popup.offsetWidth / 2
    const above = marker.top - popup.offsetHeight - 18
    const below = marker.bottom + 18
    const top = above >= 95 ? above : Math.max(8,Math.min(below,innerHeight-popup.offsetHeight-8))
    popup.style.left = Math.max(0,Math.min(box.width-popup.offsetWidth,left))+'px'
    popup.style.top = top-box.top+'px'
    popup.querySelector('button').onclick = () => close(true)
  }
  function hideLater() {
    clearTimeout(timer)
    if (!pinned) timer = setTimeout(() => close(), 220)
  }
  scroll.addEventListener('pointerover', event => {
    const button = event.target.closest('.ct-point')
    if (!button || pinned || event.pointerType !== 'mouse') return
    clearTimeout(timer)
    if (button !== anchor) timer = setTimeout(() => show(button,false), 110)
  })
  scroll.addEventListener('pointerout', event => {
    if (event.target.closest('.ct-point')) hideLater()
  })
  popup.onpointerenter = () => clearTimeout(timer)
  popup.onpointerleave = hideLater
  popup.addEventListener('focusin', () => { pinned = true; clearTimeout(timer) })
  popup.addEventListener('focusout', event => { if (!popup.contains(event.relatedTarget)) close() })
  scroll.onclick = event => {
    const button = event.target.closest('.ct-point')
    if (!button) return
    if (anchor === button && pinned) return close()
    show(button, true)
    if (!event.detail) popup.querySelector('button').focus({preventScroll:true})
  }
  scroll.addEventListener('keydown', event => {
    const button = event.target.closest('.ct-point')
    if (!button) return
    const row = [...button.parentElement.querySelectorAll('.ct-point')]
    const i = row.indexOf(button)
    const target = { ArrowLeft:row[i-1], ArrowRight:row[i+1], Home:row[0], End:row.at(-1) }[event.key]
    if (!target) return
    event.preventDefault()
    close()
    target.focus()
  })
  document.addEventListener('pointerdown',event => {
    if (!popup.contains(event.target) && !event.target.closest('.ct-point')) close()
  })
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && anchor) close(pinned)
  })
  popup.addEventListener('click', event => {
    if (event.target.closest('[data-ref]')) close(true)
  })
  function updateScroll() {
    const max = scroll.scrollWidth - scroll.clientWidth
    paging.hidden = max <= 1
    prev.disabled = scroll.scrollLeft < 1
    next.disabled = scroll.scrollLeft >= max - 1
  }
  function pan(delta) {
    scroll.scrollBy({left:delta, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth'})
  }
  prev.onclick = () => pan(-scroll.clientWidth * .8)
  next.onclick = () => pan(scroll.clientWidth * .8)
  // Close the popup once the strip is really panned, not for the scroll that
  // brings a tapped milestone into view.
  scroll.onscroll = () => { if (anchor && Math.abs(scroll.scrollLeft - openedAt) > 24) close(); updateScroll() }
  scroll.scrollLeft = scroll.scrollWidth
  new ResizeObserver(() => { close(); updateScroll() }).observe(scroll)

  function refresh() {
    const items = timeline.filter(m => !selected || family.get(m.name) === selected)
    document.querySelectorAll('[data-ct-filter]').forEach(b => b.setAttribute('aria-pressed',b.dataset.ctFilter===selected))
    chart.querySelectorAll('[data-lane]').forEach(row=>row.classList.toggle('ct-muted',!!selected && selected!==row.dataset.lane))
    chart.querySelector('.ct-grid').classList.toggle('ct-filtered',!!selected)
    expand.innerHTML = `${icon('list')}${selected ? items.length + ' milestones' : 'All ' + items.length + ' milestones'}`
    const list = document.querySelector('#milestones')
    if (!list) return
    list.innerHTML = items.map(m => `
      <article class="ct-item" style="${tone(family.get(m.name))}">
        <div class="ct-date">${m.year}</div>
        <div><button class="ct-name" data-ref="${escape(m.reference)}" data-milestone>${escape(m.name)} ${medals[m.name] ? star : ''}</button>
          <p>${escape(m.summary)}</p>${controls(m)}
        </div>
      </article>`).join('')
  }
  document.addEventListener('click', event => {
    const key = event.target.closest('[data-ct-filter]')?.dataset.ctFilter
    if (key === undefined) return
    selected = key === selected ? '' : key
    refresh()
    if (selected) {
      const entry = chart.querySelector(`[data-lane="${selected}"] button`)
      const x = entry.offsetLeft
      if (x < scroll.scrollLeft+20 || x > scroll.scrollLeft+scroll.clientWidth-20) pan(x-scroll.scrollLeft-55)
    }
  })
  expand.onclick = () => {
    close()
    const filters = filter('','All families')+lanes.map(([key,label])=>filter(key,label)).join('')
    openModal('Research timeline',`<div class="ct-filters" role="group" aria-label="Filter by research family">${filters}</div><div id="milestones"></div>`,'expanded')
    refresh()
  }
  refresh()
}
