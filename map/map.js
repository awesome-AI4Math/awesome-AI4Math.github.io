import { icon } from '../icons.js'
import '../theme.js'
import { highlightBib, copyText, notify, reading, syncSaves } from '../shared.js'

const $=s=>document.querySelector(s)
const all=s=>Array.from(document.querySelectorAll(s))
const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const normalize=s=>s.toLowerCase().normalize('NFKD').replace(/\p{Mark}/gu,'').replace(/[^a-z0-9]+/g,'')
const families = {
  sym:['Symbolic & statistical','M0 -6A6 6 0 1 1 -.01 -6Z'],
  neu:['Neural solvers','M0 -7L7 0 0 7 -7 0Z'],
  llm:['Prompting & tools','M0 -7L7 5H-7Z'],
  rea:['Reasoning & agents','M-5.5 -5.5H5.5V5.5H-5.5Z'],
  formal:['Formal proofs','M0 -7L6 -3.5V3.5L0 7 -6 3.5V-3.5Z'],
  geo:['Visual mathematics','M-7 -5H7L0 7Z'],
  disc:['Discovery','M0 -8L2 -2.6 7.6 -2.4 3 .9 4.6 6.5 0 3 -4.6 6.5 -3 .9 -7.6 -2.4 -2 -2.6Z'],
  bench:['Benchmarks','M-2 -7H2V-2H7V2H2V7H-2V2H-7V-2H-2Z'],
  context:['Background','M0 -7L6.7 -2.1 4.1 5.7 -4.1 5.7 -6.7 -2.1Z']
}
const keys=Object.keys(families)
const paths=Object.fromEntries(keys.map(key=>[key,new Path2D(families[key][1])]))
const shape=k=>`<svg viewBox="-9 -9 18 18" class="legend-shape" aria-hidden="true"><path d="${families[k][1]}" fill="var(--${k})" stroke="currentColor" stroke-opacity=".3" /></svg>`
const stage=$('.stage'), canvas=$('#network'), panel=$('#inspect'), tip=$('#hover')
const query=$('#map-search'), year=$('#year'), groups=$('#groups')
const ctx=canvas.getContext('2d')
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const enabled=new Set(keys)
const getData=async key=>{
  const r=await fetch('../data/'+key+'.json')
  if(!r.ok) throw Error('Unable to load '+key)
  return r.json()
}
// Save buttons in the detail pane share the survey page's reading list.
document.addEventListener('click',e=>{
  const save=e.target.closest('[data-save]')
  if(save) notify(reading.toggle(save.dataset.save)?'Saved to your reading list':'Removed from your reading list')
})
addEventListener('reading-change',()=>syncSaves())
document.addEventListener('click',async e=>{
  const button=e.target.closest('.copy')
  if(!button) return
  const code=button.closest('.citation').querySelector('code')
  if(!await copyText(code.textContent,code)) return
  const label=button.innerHTML
  button.classList.add('done'); button.innerHTML=icon('check')+'Copied'
  setTimeout(()=>{ button.innerHTML=label; button.classList.remove('done') },1800)
})
const survey=$('#bibtex code')
survey.innerHTML=highlightBib(survey.textContent)
for(const a of all('a[href^="http"]')){ a.target='_blank'; a.rel='noopener' }
// The menu on small screens.
const nav=$('#nav'), menu=$('#menu')
const showMenu=open=>{
  nav.classList.toggle('open',open); menu.setAttribute('aria-expanded',open)
  if(open) nav.querySelector('a')?.focus()
}
menu.onclick=e=>{ e.stopPropagation(); showMenu(!nav.classList.contains('open')) }
document.addEventListener('click',e=>{ if(!nav.contains(e.target)) showMenu(false) })
nav.addEventListener('click',e=>{ if(e.target.closest('a')) showMenu(false) })
nav.addEventListener('focusout',e=>{ if(nav.classList.contains('open')&&!nav.contains(e.relatedTarget)&&e.relatedTarget!==menu) showMenu(false) })
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&nav.classList.contains('open')){ showMenu(false); menu.focus() } })

async function init() {
  const [map, papers, timeline, contents, notes] = await Promise.all(
    ['map','papers','timeline','contents','notes'].map(getData)
  )
  const milestones=new Map(timeline.map(m=>[m.reference,m]))
  const nodes=papers.map(p=>{
    const n=map.nodes[p.id], m=milestones.get(p.id)
    return {...p,...n, milestone:m,related:[], text:normalize([p.title,p.authors,p.year,p.id,n.label,m?.name,p.venue].join(' '))}
  })
  const edges=map.edges.map(([a,b,count])=>{
    const start=nodes[a-1],end=nodes[b-1]
    start.related.push(end)
    end.related.push(start)
    return {start,end,count}
  })
  const priority=[...nodes].sort((a,b)=>(Number(!!b.milestone)-Number(!!a.milestone))||b.count-a.count)
  let visible=[], selected=null, hover=null, visibleEdges=[]
  let w=0,h=0,base=1,view={x:0,y:0,z:1},animation,frame
  // Reflow the clusters in two columns on touch screens. Keep the relative
  // placement of papers within each family and reserve space for its label.
  const portrait={
    sym:[134,99,97,56],neu:[412,99,111,56],
    llm:[134,273,109,65],rea:[412,273,113,65],
    context:[273,431,208,43],
    geo:[134,592,110,66],bench:[412,592,113,66],
    formal:[134,762,105,62],disc:[412,762,94,57]
  }
  let centers=map.centers
  const palette={}
  const colors=()=>{
    const computed=getComputedStyle(document.documentElement)
    for(const key of [...keys,'ink','quiet','rule','glass-solid','accent','body']) palette[key]=computed.getPropertyValue('--'+key).trim()
    palette.opaque=palette['glass-solid']
    invalidate()
  }
  new MutationObserver(colors).observe(document.documentElement,{attributeFilter:['data-theme']})
  colors()
  const fit=()=>({x:w/2-(centers===portrait?275:580)*base, y:h/2-(centers===portrait?425:285)*base,z:base})
  const clamp=z=>Math.max(base*.65,Math.min(base*14,z))
  function resize() {
    const dpr=Math.min(2,devicePixelRatio||1)
    const cw=canvas.clientWidth,ch=canvas.clientHeight
    if(!cw||!ch) return
    w=cw;h=ch
    canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr)
    ctx.setTransform(dpr,0,0,dpr,0,0)
    centers=w/h<1.1?portrait:map.centers
    base=centers===portrait?Math.min(w/550,h/850):Math.min(w/1160,h/570)
    for(const n of nodes){
      const [cx,cy,rx,ry]=centers[n.family]
      const [ox,oy,r,s]=map.centers[n.family]
      const orig=map.nodes[n.id]
      n.x=cx+(orig.x-ox)*rx/r
      n.y=cy+(orig.y-oy)*ry/s
    }
    move(selected?focused(selected):fit(),true)
  }
  function invalidate() {
    if(frame==null) frame=requestAnimationFrame(draw)
  }
  function move(next,instant=false) {
    cancelAnimationFrame(animation)
    if(instant||reduced.matches) { view=next;invalidate();return }
    const start=performance.now(), before=view
    function tick(now){
      const t=1-(1-Math.min(1,(now-start)/310))**3
      view={x:before.x+(next.x-before.x)*t,y:before.y+(next.y-before.y)*t,z:before.z+(next.z-before.z)*t}
      invalidate()
      if(t<1) animation=requestAnimationFrame(tick)
    }
    animation=requestAnimationFrame(tick)
  }
  function zoom(factor,x=w/2,y=h/2,instant=false) {
    const z=clamp(view.z*factor), ratio=z/view.z
    move({x:x-(x-view.x)*ratio,y:y-(y-view.y)*ratio,z},instant)
    clearTip()
  }
  function focused(p){
    const small=matchMedia('(max-width:760px)').matches
    const z=Math.min(base*10,Math.max(view.z,1.85))
    return {x:(small?w/2:(w-375)/2)-p.x*z,y:(small?h*.24:h/2)-p.y*z,z}
  }

  // Draw only on an interaction or resize. No physics simulation runs at idle.
  const occupied=[], targets=[]
  function label(text,x,y,color,bold=false) {
    ctx.font=(bold?'700 12.5px':'600 11.5px')+' "Titillium Web", "Segoe UI", sans-serif'
    const width=ctx.measureText(text).width+10
    const box=[x-width/2,y-9,x+width/2,y+9]
    if(box[0]<0||box[2]>w||box[1]<0||box[3]>h) return
    if(occupied.some(([l,t,r,b])=>box[0]<r+1&&box[2]>l-1&&box[1]<b+1&&box[3]>t-1)) return
    occupied.push(box)
    ctx.globalAlpha=.89
    ctx.fillStyle=palette.opaque
    ctx.beginPath();ctx.roundRect(box[0],box[1],width,18,6);ctx.fill()
    ctx.globalAlpha=1;ctx.fillStyle=color
    ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(text,x,y+.4)
    return box
  }
  function draw(){
    frame=null
    if(!w||!h) return
    ctx.clearRect(0,0,w,h)
    const {x,y,z}=view
    const focus=hover||selected
    const found=new Set(visible.map(n=>n.family))
    for(const k of found){
      const [cx,cy,rx,ry]=centers[k]
      ctx.save()
      ctx.translate(cx*z+x,cy*z+y);ctx.scale(rx*z,ry*z)
      const shade=ctx.createRadialGradient(0,0,0,0,0,1.42)
      shade.addColorStop(0,palette[k]+'36');shade.addColorStop(1,palette[k]+'00')
      ctx.fillStyle=shade;ctx.fillRect(-1.5,-1.5,3,3);ctx.restore()
    }
    for(const node of visible){
      node.px=node.x*z+x; node.py=node.y*z+y
      node.scale=Math.min(1.5,Math.max(.44,Math.sqrt(z)))*(.72+Math.min(.68,node.count*.085))
    }
    for(const {start:a,end:b,count} of visibleEdges) {
      const active=focus===a||focus===b
      ctx.globalAlpha=active ? .88 : focus ? .07 : .23
      ctx.strokeStyle=active?palette[focus.family]:palette.quiet
      ctx.lineWidth=active?1.7:Math.min(1.6,.58+count*.13)
      ctx.beginPath();ctx.moveTo(a.px,a.py)
      ctx.quadraticCurveTo((a.px+b.px)/2+(b.py-a.py)*.065,(a.py+b.py)/2-(b.px-a.px)*.065,b.px,b.py)
      ctx.stroke()
    }
    ctx.globalAlpha=1
    occupied.length=targets.length=0
    for(const n of visible) {
      if(n.px< -14||n.px>w+14||n.py< -14||n.py>h+14) continue
      ctx.save();ctx.translate(n.px,n.py)
      const active=n===focus||n===selected, connected=focus?.related.includes(n)
      if(active||connected) {
        ctx.fillStyle=palette[n.family]+'44'
        ctx.beginPath();ctx.arc(0,0,n.scale*7+5,0,Math.PI*2);ctx.fill()
      }
      ctx.globalAlpha=active||connected||!focus?1:.43
      const scale=n.scale*(active?1.35:1)
      ctx.scale(scale,scale)
      const path=paths[n.family]
      ctx.strokeStyle=palette.opaque;ctx.lineWidth=2.8;ctx.stroke(path)
      ctx.fillStyle=palette[n.family];ctx.fill(path)
      ctx.lineWidth=active?1.5:.65;ctx.strokeStyle=palette.ink+(active?'d9':'60');ctx.stroke(path)
      ctx.restore()
      const radius=scale*4.1
      occupied.push([n.px-radius,n.py-radius,n.px+radius,n.py+radius])
    }
    if(z/base<1.45){
      for(const k of found){
        const [cx,cy,rx,ry]=centers[k]
        const left=centers===portrait?cx*z+x:k==='context' ? (cx-rx)*z+x-42 : cx*z+x
        const top=centers===portrait?(cy-ry)*z+y-13:k==='context' ? cy*z+y : k==='bench' ? (cy+ry)*z+y+12 : (cy-ry)*z+y-18
        label(families[k][0],left,top,palette.ink,true)
      }
    }
    for(const n of visible){
      if(n.px<0||n.py<0||n.px>w||n.py>h) continue
      if(focus && n!==focus && !focus.related.includes(n)) continue
      if(!focus && visible.length>28 && (z<.75||(!n.milestone && n.count<4 && z<1.23))) continue
      const dy=11+n.scale*6
      const dx=ctx.measureText(n.label).width/2+dy
      const box=label(n.label,n.px,n.py-dy,palette.body)||label(n.label,n.px,n.py+dy,palette.body)
        ||label(n.label,n.px+dx,n.py,palette.body)||label(n.label,n.px-dx,n.py,palette.body)
      if(box) targets.push({box,n})
    }
  }

  function pointAt(x,y) {
    let distance=Infinity, closest=null
    for(const p of visible){
      const d=(x-p.px)**2+(y-p.py)**2
      if(d<distance && d<Math.max(11,p.scale*7+3)**2) { closest=p; distance=d }
    }
    return closest||targets.find(({box:[a,b,c,d]})=>x>=a&&x<=c&&y>=b&&y<=d)?.n
  }
  function clearTip(){
    if(hover){ hover=null;invalidate() }
    tip.hidden=true;canvas.style.cursor='grab'
  }
  function preview(n,x,y){
    if(n===hover) return
    if(!n) return clearTip()
    hover=n;canvas.style.cursor='pointer'
    tip.innerHTML=`<strong>${safe(n.label)} · ${n.year}</strong>${safe(n.title)}`
    tip.hidden=false
    tip.style.left=Math.max(2,Math.min(w-tip.offsetWidth-4,x+14))+'px'
    tip.style.top=(y<tip.offsetHeight+22?y+16:y-tip.offsetHeight-16)+'px'
    invalidate()
  }
  const pointers=new Map()
  let moved=false, origin
  canvas.onpointerdown=e=>{
    if(e.button!==0) return
    canvas.setPointerCapture(e.pointerId)
    clearTip()
    canvas.style.cursor='grabbing'
    origin={x:e.clientX,y:e.clientY}
    moved=!!pointers.size
    pointers.set(e.pointerId,origin)
  }
  canvas.onpointermove=e=>{
    if(!pointers.has(e.pointerId)){
      if(e.pointerType==='mouse') preview(pointAt(e.offsetX,e.offsetY),e.offsetX,e.offsetY)
      return
    }
    const last=pointers.get(e.pointerId)
    const next={x:e.clientX,y:e.clientY}
    const other=[...pointers.values()].find(p=>p!==last)
    if(Math.hypot(next.x-origin.x,next.y-origin.y)>4) moved=true
    if(other){
      const rect=canvas.getBoundingClientRect()
      const distance=p=>Math.max(1,Math.hypot(p.x-other.x,p.y-other.y))
      zoom(distance(next)/distance(last),other.x-rect.left,other.y-rect.top,true)
    } else if(moved) move({x:view.x+next.x-last.x,y:view.y+next.y-last.y,z:view.z},true)
    pointers.set(e.pointerId,next)
  }
  canvas.onpointerup=e=>{
    if(!pointers.delete(e.pointerId)) return
    clearTip()
    if(!moved && !pointers.size) choose(pointAt(e.offsetX,e.offsetY))
  }
  canvas.onlostpointercapture=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
  canvas.onpointerleave=clearTip
  canvas.addEventListener('wheel',e=>{
    const dz=e.deltaY*(e.deltaMode?16:1)
    if(dz>0 && view.z<=base*.66 && !e.ctrlKey) return
    e.preventDefault()
    zoom(Math.exp(-Math.max(-.42,Math.min(.42,dz*(e.ctrlKey ? .01 : .002)))),e.offsetX,e.offsetY,true)
  },{passive:false})
  canvas.onkeydown=e=>{
    const dx={ArrowRight:-54,ArrowLeft:54},dy={ArrowUp:54,ArrowDown:-54}
    if(e.key in dx||e.key in dy) move({x:view.x+(dx[e.key]||0),y:view.y+(dy[e.key]||0),z:view.z},true)
    else if(e.key==='+'||e.key==='=') zoom(1.45)
    else if(e.key==='-') zoom(.69)
    else if(e.key==='0') resetView()
    else return
    e.preventDefault()
  }
  const external=(url,title)=>`<a class="text-link" target="_blank" rel="noopener" href="${safe(url)}">${title} ${icon('external')}</a>`
  function showPanel(p) {
    const arxiv=p.url.match(/arxiv\.org\/(?:pdf|abs)\/([0-9.]+(?:v\d+)?)/i)?.[1]
    const related=p.related.filter(n=>visible.includes(n)).sort((a,b)=>b.count-a.count)
    const links=[arxiv
      ? `<a class="button arxiv small" target="_blank" rel="noopener" href="https://arxiv.org/abs/${safe(arxiv)}">${icon('arxiv')}arXiv</a><a class="button alphaxiv small" target="_blank" rel="noopener" href="https://www.alphaxiv.org/abs/${safe(arxiv)}">${icon('alphaxiv')}alphaXiv</a>`
      : `<a class="button pdf small" target="_blank" rel="noopener" href="${safe(p.url)}">${icon('paper')}Paper</a>`]
    if(p.code) links.push(`<a class="button code small" target="_blank" rel="noopener" href="${safe(p.code)}">${icon('github')}Code &amp; data</a>`)
    links.push(`<button class="pill save-pill" data-save="${safe(p.id)}" aria-pressed="false">${icon('bookmark')}<span class="save-label">Save</span></button>`)
    const section=contents.find(s=>s.number===String(p.excerptSection||p.sections[0]))
    const ref=section?'\u00a7'+section.number+' · '+section.title:'Survey discussion'
    const note=p.milestone?.summary || notes[p.id]
    const text=p.excerpt
    panel.style.setProperty('--family',palette[p.family])
    panel.innerHTML=`
    <div class="inspect-top">
      <span class="eyebrow">${shape(p.family)} ${families[p.family][0]}</span>
      <button class="circle" id="dismiss" aria-label="Close details">${icon('close')}</button>
    </div>
    <h3>${safe(p.title)}</h3>
    <div class="meta">${safe(p.authors)}<br>${safe(p.venue)} · ${p.year} · [${p.number}]</div>
    <div class="source-links">${links.join('')}</div>
    ${note?'<p>'+safe(note)+'</p>':''}
    <h4>In the survey</h4>
    <div class="place">
      <span class="meta">${safe(ref)}</span>
      ${text?'<p>“'+safe(text)+'”</p>':''}
    </div>
    <div class="pages">${p.pages.map(i=>external('../assets/ai4math.pdf#page='+i,'p. '+i)).join('')}</div>
    ${related.length?`<h4>Cited together</h4><div class="related">${related.map(n=>`<button class="pill" data-n="${n.number}" title="${safe(n.title)}">${shape(n.family)} ${safe(n.label)}</button>`).join('')}</div>`:''}
    <details class="citation"><summary>${icon('quote')} BibTeX ${icon('down')}</summary>
      <div class="cite-bar"><button class="copy-pill copy">${icon('copy')}Copy</button>
      <a class="text-link" href="data:text/plain;charset=utf-8,${encodeURIComponent(p.bibtex)}" download="${safe(p.id.replace(/[^\w.-]/g,'_'))}.bib">${icon('download')}.bib</a></div>
      <pre class="bib"><code>${highlightBib(p.bibtex)}</code></pre>
    </details>`
    panel.hidden=false
    panel.scrollTop=0
    syncSaves(panel)
    $('#dismiss').onclick=()=>{ choose(null);canvas.focus({preventScroll:true}) }
  }
  function choose(p) {
    clearTip()
    selected=p||null
    const url=new URL(location.href)
    if(selected){
      showPanel(p)
      move(focused(p))
      url.searchParams.set('paper',p.id)
    } else {
      panel.hidden=true
      url.searchParams.delete('paper')
    }
    history.replaceState(null,'',url)
    invalidate()
  }
  function renderIndex() {
    const openKeys=new Set(all('#groups details[open]').map(d=>d.dataset.key))
    groups.innerHTML=keys.map(k=>{
      const items=visible.filter(p=>p.family===k).sort((a,b)=>b.year-a.year||a.number-b.number)
      if(!items.length) return ''
      return `<details data-key="${k}" ${openKeys.has(k)||visible.length<=20?'open':''}>
        <summary>${shape(k)}${families[k][0]} <span>${items.length}</span> ${icon('down')}</summary>
        ${items.map(p=>`<div class="item"><span>${p.year}</span><button data-n="${p.number}">${safe(p.title)}
          <small>${safe(p.authors)} · ${safe(p.venue)}</small></button><a class="button pdf small" target="_blank" rel="noopener" href="${safe(p.url)}">${icon('paper')}Paper</a></div>`).join('')}
      </details>`
    }).join('') || '<p class="empty">No papers match these filters.</p>'
  }
  let indexTimer
  function filter(){
    clearTip()
    const words=query.value.trim().split(/\s+/).map(normalize)
    visible=priority.filter(p=>enabled.has(p.family)&&p.year<=Number(year.value)&&words.every(q=>p.text.includes(q)))
    const set=new Set(visible)
    visibleEdges=edges.filter(e=>set.has(e.start)&&set.has(e.end))
    if(selected&&!set.has(selected)) choose(null)
    else if(selected) showPanel(selected)
    $('#date').value=year.value
    // Keep the address in step with the search, so a shared link reproduces it.
    const link=new URL(location.href)
    if(query.value.trim()) link.searchParams.set('q',query.value.trim()); else link.searchParams.delete('q')
    if(link.href!==location.href) history.replaceState(null,'',link)
    all('[data-k]').forEach(b=>b.setAttribute('aria-pressed',enabled.has(b.dataset.k)))
    all('.counter').forEach(el=>el.textContent=visible.length+' of '+nodes.length+' references')
    $('#no-matches').hidden=!!visible.length
    if(!selected) move(visible.length===1?focused(visible[0]):fit(),true)
    invalidate()
    clearTimeout(indexTimer)
    indexTimer=setTimeout(renderIndex,100)
  }
  $('#families').innerHTML=keys.map(k=>`<button data-k="${k}" aria-pressed="true">${shape(k)}${families[k][0]} <b>${nodes.filter(n=>n.family===k).length}</b></button>`).join('')
  $('#families').onclick=e=>{
    const key=e.target.closest('[data-k]')?.dataset.k
    if(!key) return
    if(enabled.has(key)) enabled.delete(key)
    else enabled.add(key)
    filter()
  }
  function resetView(){choose(null);move(fit())}
  $('#fit').onclick=resetView
  $('#in').onclick=()=>zoom(1.45)
  $('#out').onclick=()=>zoom(.69)
  const expand=$('#large')
  expand.onclick=()=>{
    const on=$('#map').classList.toggle('full')
    expand.title=on?'Leave the expanded map (Esc)':'Expand map'
    expand.setAttribute('aria-pressed',on)
    for(const el of all('header,footer,#index,#cite,.map-intro')) el.inert=on
  }
  all('[data-reset]').forEach(b=>b.onclick=()=>{
    query.value=''
    year.value=year.max
    keys.forEach(k=>enabled.add(k))
    resetView();filter()
  })
  document.addEventListener('click',e=>{
    const item=e.target.closest('[data-n]')
    if(!item) return
    if(groups.contains(item)) {
      $('#map').scrollIntoView({block:'center'})
    }
    choose(nodes[Number(item.dataset.n)-1])
    $('#dismiss').focus({preventScroll:true})
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(nav.classList.contains('open')) return
      if(selected){
        const inside=panel.contains(document.activeElement)
        choose(null)
        if(inside) canvas.focus({preventScroll:true})
      }
      else if($('#map').classList.contains('full')) expand.click()
    }
    if(e.key==='/'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&e.target!==query){
      e.preventDefault()
      query.focus()
    }
  })
  query.oninput=year.oninput=filter
  query.onkeydown=e=>{if(e.key==='Enter'&&visible.length)choose(visible[0])}
  const params=new URLSearchParams(location.search)
  query.value=params.get('q')||''
  resize()
  filter()
  const initial=nodes.find(p=>p.id===params.get('paper'))
  if(initial) {
    choose(initial)
    $('#map').scrollIntoView({behavior:'instant',block:'center'})
  }
  new ResizeObserver(resize).observe(canvas)
  document.fonts.ready.then(invalidate)
}
init().catch(e=>{
  console.error(e)
  $('#no-matches').hidden=false
  $('#no-matches').textContent='Map data could not load. Refresh to try again.'
})
