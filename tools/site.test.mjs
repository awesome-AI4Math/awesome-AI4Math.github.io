// Exercise the static modules without a server or external network.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {JSDOM} from 'jsdom'
import {Path2D,createCanvas} from '@napi-rs/canvas'

const page=process.argv.includes('map')?'map/':''
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8')
const json=async path=>JSON.parse(await read('data/'+path+'.json'))
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))

test('Bibliography, figures and visualization links resolve',async()=>{
  const [ps,m,notes,timeline,results,contents]=await Promise.all(['papers','map','notes','timeline','results','contents'].map(json))
  assert.equal(Object.keys(m.nodes).length,ps.length)
  assert.equal(new Set(ps.map(p=>p.id)).size,305)
  assert.equal(timeline.length,44)
  assert.equal(results.length,62)
  const all=new Set(ps.map(p=>p.id))
  for (const r of results) assert(all.has(r.citation_key))
  for (const key of timeline.map(t=>t.reference)) assert(all.has(key))
  for (const [a,b,c] of m.edges) assert(a<b && a>0 && c>0 && b<=ps.length)
  for (const [i,p] of ps.entries()){
    assert.equal(p.number,i+1)
    assert(p.bibtex.includes('{'+p.id+','))
    const meta=m.nodes[p.id]
    assert(meta.pages.length && meta.pages.every(n=>n>=1&&n<=43))
    assert(meta.excerpt||notes[p.id]||timeline.some(t=>t.reference===p.id),p.id)
  }
  assert.equal(contents.length,13)
  const bib=(await read('assets/ai4math.bib')).trim().replaceAll('\r','')
  for(const path of ['index.html','map/index.html'])assert((await read(path)).replaceAll('\r','').includes(bib))
})

test(page?'Searchable co-citation map':'Interactive survey',async()=>{
  const {window:win}=new JSDOM(await read(page+'index.html'),{url:'http://localhost/'+page+(page?'?paper=lu2021inter':'')})
  for (const link of win.document.querySelectorAll('link[rel=stylesheet]')) {
    const style=win.document.createElement('style')
    style.textContent=await read(new URL(link.href).pathname.slice(1))
    link.replaceWith(style)
  }
  const $=s=>win.document.querySelector(s)
  const count=s=>win.document.querySelectorAll(s).length
  const send=(s,v,e='input')=>{ $(s).value=v; $(s).dispatchEvent(new win.Event(e)) }
  const click=s=>{assert($(s),s);$(s).click()}
  let copied
  const w=Number(process.env.MAP_WIDTH)||1100,h=540
  const canvas=createCanvas(w,h)
  Object.defineProperties(win.HTMLCanvasElement.prototype,{
    clientWidth:{get:()=>w}, clientHeight:{get:()=>h},
    getContext:{value:()=>canvas.getContext('2d')}
  })
  win.HTMLElement.prototype.scrollIntoView=()=>{}
  win.HTMLElement.prototype.scrollBy=()=>{}
  win.HTMLDialogElement.prototype.showModal=function(){this.open=true}
  win.HTMLDialogElement.prototype.close=function(){this.open=false}
  win.document.fonts={ready:Promise.resolve()}
  const errors=[]
  win.addEventListener('error',e=>errors.push(e.message))
  const oldError=console.error
  console.error=(...args)=>{errors.push(args.join(' '));oldError(...args)}
  for(const key of ['window','document','history','location','localStorage','sessionStorage','Option','MutationObserver','getSelection','scrollY','scrollX']){
    globalThis[key]=typeof win[key]==='function'?win[key].bind(win):win[key]
  }
  globalThis.addEventListener=win.addEventListener.bind(win)
  globalThis.dispatchEvent=win.dispatchEvent.bind(win)
  globalThis.CustomEvent=win.CustomEvent
  globalThis.removeEventListener=win.removeEventListener.bind(win)
  Object.defineProperty(globalThis.navigator,'clipboard',{value:{writeText:t=>{copied=t}}})
  class Observer { observe(){} }
  Object.assign(globalThis,{
    Path2D,matchMedia:()=>({matches:true}),devicePixelRatio:1,innerWidth:1440,innerHeight:900,
    IntersectionObserver:Observer,ResizeObserver:Observer,getComputedStyle:win.getComputedStyle.bind(win),
    requestAnimationFrame:fn=>setTimeout(fn,1),cancelAnimationFrame:clearTimeout,
    fetch:async url=>({ok:true,json:async()=>json(url.split('/').pop().split('.')[0])})
  })
  win.document.documentElement.dataset.theme='light'
  await import(page?'../map/map.js':'../site.js')
  await delay(350)
  assert.deepEqual(errors,[])
  click('#theme')
  assert.equal(document.documentElement.dataset.theme,'dark')
  click('#theme')
  click('#bibtex .copy')
  assert.equal(copied.trim(),(await read('assets/ai4math.bib')).trim().replaceAll('\r',''))
  if(page){
    assert.equal(count('#groups .item'),305)
    assert.equal(count('[data-k]'),9)
    assert($('#inspect').textContent.includes('Inter-GPS'))
    assert($('#inspect a[href*="github.com/lupantech/InterGPS"]'))
    click('#fit')
    await delay(30)
    if(process.env.MAP_PREVIEW) {
      const ctx=canvas.getContext('2d')
      ctx.save()
      ctx.globalCompositeOperation='destination-over'
      ctx.fillStyle='#fafbff'
      ctx.fillRect(0,0,w,h)
      ctx.restore()
      await writeFile(process.env.MAP_PREVIEW,canvas.toBuffer('image/png'))
    }
    click('#in');click('#out');click('#fit')
    click('[data-k="sym"]')
    assert.match($('.counter').textContent,/283 of/)
    click('[data-reset]')
    send('#year','1985')
    assert(!$('.counter').textContent.startsWith('305'))
    click('[data-reset]')
    send('#map-search','AlphaGeometry')
    await delay(140)
    assert(count('#groups .item')>0&&count('#groups .item')<30)
    assert.equal(count('#groups .button.pdf .icon-pdf'),count('#groups .item'),'Paper buttons wear the PDF mark')
    click('#groups .item button')
    assert.equal($('#inspect').hidden,false)
    assert.match(location.search,/paper=/)
    assert($('#inspect a[href*="ai4math.pdf"]'))
    click('#dismiss')
    send('#map-search','NoSuchExample83453')
    assert.equal($('#no-matches').hidden,false)
    click('[data-reset]')
    click('#large')
    assert($('#map').classList.contains('full'))
    click('#large')
  } else {
    assert.equal(count('.ct-point'),44)
    assert($('.button.doi svg path'),'DOI mark')
    assert.equal(count('#zeta .zero'),5)
    assert($('#zeta path.z').getAttribute('d').length>1000)
    click('.zeta-play')
    assert($('#zeta').classList.contains('play'))
    assert($('.visitors-link[href="https://mapmyvisitors.com/web/1ca3d"]'))
    assert($('.colophon a[href="https://continuous-lm.github.io/map/"]'))
    assert.match($('#updated').textContent,/^\w{3}, \d{2} \w{3} \d{4} \d{2}:\d{2}:\d{2} \+0600 \(Bangladesh\sStandard\sTime\)$/)
    assert.equal($('.colophon .updated').hidden,false)
    assert($('.map-poster video[data-light][data-dark]'))
    assert($('.repo-meta .awesome-mark path'))
    assert.equal(count('#ladder [role=tab]'),6)
    click('#rung-f')
    assert($('#rung-view').textContent.includes('fidelity'))
    assert.equal($('#rung-f').getAttribute('aria-selected'),'true')
    click('#paper-list .save')
    assert.equal($('#reading b').textContent,'1')
    send('#filter','saved','change')
    assert.equal(count('.paper'),1)
    click('#paper-list .save')
    assert.equal($('#reading b').textContent,'0')
    send('#filter','','change')
    assert.equal(count('.toc-row'),88)
    click('.ct-point')
    assert.equal($('#ct-pop').hidden,false)
    click('#expand')
    assert.equal(count('.ct-item'),44)
    click('.ct-item [data-ref]')
    assert($('#modal .citation code').textContent.includes('bobrow1964'))
    assert($('#modal .button.pdf .icon-pdf'),'Paper button wears the PDF mark')
    click('#close')
    assert.equal($('#full-abstract').open,false)
    $('#full-abstract').open=true
    assert($('#full-abstract').textContent.includes('six decades'))
    click('#authors')
    assert.equal(copied.split(', ').length,5)
    assert(copied.includes('mdmohsinul.kabir@manchester.ac.uk'))
    send('#boxes','13')
    assert.equal($('#correct').textContent,'595')
    click('#reset-demo')
    click('.stages [data-step="2"]')
    assert($('#stage-note').textContent.includes('calculator'))
    click('#topics [data-setting="proof"]')
    assert($('#topic').textContent.includes('PutnamBench'))
    click('#taxonomy .tabs button:last-child')
    assert(!$('.tx-view:last-child').hidden)
    click('#taxonomy .tabs button')
    click('.stats a[data-view]')
    assert(!$('.tx-view:last-child').hidden)
    click('#taxonomy .tabs button')
    click('.toc-heading')
    click('.fig-expand')
    assert($('.figure-viewer').open)
    click('.fig-scale');click('.fig-close')
    click('#panels [data-panel="b"]')
    assert($('#series').textContent.includes('PutnamBench'))
    send('#query','NoSuchExample83453')
    assert.equal(count('.paper'),0)
    send('#query','Graph2Tree')
    assert(count('.paper')>0)
    click('#reset-filters');click('[data-page="2"]')
    assert.match($('#result-count').textContent,/11–20/)
    assert.equal(count('.paper'),10)
    click('#search');send('#search-all','FunSearch')
    assert([...document.querySelectorAll('#hits .hit-group')].some(g=>g.textContent==='Milestones'))
    // The searches a review found wanting, each with the result it should lead with.
    const top=q=>{ send('#search-all',q); return $('#hits .quick-row strong')?.textContent||'' }
    assert.match(top('BibTeX'),/BibTeX|Cite the survey/)
    assert.match(top('[75]'),/Mechanization of Theorem-Proving/)
    assert.match(top('OmegaPRM'),/Process Supervision/i)
    assert.match(top('HTPS'),/HyperTree/i)
    assert.match(top('Figure 3'),/^Figure 3:/)
    assert.match(top('AIME 2024'),/AIME 2024/)
    assert.match(top('dark mode'),/Switch to (dark|light) mode/)
    $('#search-all').dispatchEvent(new win.KeyboardEvent('keydown',{key:'Escape',bubbles:true}))
    assert.equal($('#modal').open,false)
  }
  assert.deepEqual(errors,[])
  win.close()
})
