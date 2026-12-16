import { icon } from './icons.js'

// Figure 4 as an interactive ladder: what six checkers certify on the running
// examples, in the stage colours of Table 1. The wording follows the figure's
// caption; the step scores of (d) are illustrative, as in the figure.
// Each derivation runs givens (comprehension), two steps (generation) and a
// result (verification). States: sure (certified), agree (agreement only),
// score (a learned score), open (not checked).
const rungs = [
  {
    key:'a', name:'Answer match', setting:'Word problem',
    cells:['Givens', '350 + 12 × 25', '− 80', '570'], states:['open', 'open', 'open', 'sure'],
    certifies:'That the final number equals the gold answer.',
    open:'The derivation. Any derivation that ends in the gold number is accepted, so the equation that counts reading rooms passes whenever there are as many rooms as boxes.'
  },
  {
    key:'b', name:'Interpreter', setting:'Word problem',
    cells:['Givens', 'boxes × 25', 'total − 80', '570'], states:['open', 'sure', 'sure', 'sure'],
    certifies:'That the program runs and computes its output exactly.',
    open:'Which quantities the program binds. The interpreter runs a program that binds the four rooms as readily as one that binds the twelve boxes.'
  },
  {
    key:'c', name:'Vote', setting:'Word problem',
    cells:['Givens', 'Sample 1', 'Sample 2', '570 ×3'], states:['open', 'open', 'open', 'agree'],
    certifies:'Agreement among the sampled answers.',
    open:'A misreading that most samples share, which then wins the vote.'
  },
  {
    key:'d', name:'Process reward model', setting:'Word problem',
    cells:['Givens', 'Step 1', 'Step 2', 'Answer'], states:['open', 'score', 'score', 'score'], scores:[null, '0.94', '0.91', '0.96'],
    certifies:'No step outright. A learned judge scores every step.',
    open:'The judge itself, which a policy can learn to exploit. The scores here are illustrative.'
  },
  {
    key:'e', name:'Symbolic engine', setting:'Geometry',
    cells:['Parsed premises', 'Deduction', 'Deduction', 'Result'], states:['open', 'sure', 'sure', 'sure'],
    certifies:'A deduction from the premises parsed from the problem’s text and diagram.',
    open:'Whether those parsed premises are right. The engine is only as faithful as the predicates it receives.'
  },
  {
    key:'f', name:'Lean kernel', setting:'Formal proof',
    cells:['𝑠<sub>NL</sub> → 𝑠<sub>F</sub>', 'Tactics', 'Proof term', '∎'], states:['open', 'sure', 'sure', 'sure'],
    certifies:'The proof of the formal statement 𝑠<sub>F</sub>.',
    open:'The fidelity of 𝑠<sub>F</sub> to the informal statement 𝑠<sub>NL</sub>: a proof can be accepted for a theorem that mistranslates the question.'
  }
]
const marks = { sure:'✓', agree:'≈', score:'', open:'?' }
const names = { sure:'certified', agree:'agreement only', score:'learned score', open:'open' }
const stages = ['comprehension', 'generation', 'generation', 'verification']

export function initLadder({ figure, page }) {
  const root = document.getElementById('ladder')
  if (!root) return
  const list = root.querySelector('.rungs')
  const view = root.querySelector('.rung-view')
  list.innerHTML = rungs.map((r, i) => `<button role="tab" id="rung-${r.key}" aria-controls="rung-view" aria-selected="false" tabindex="-1" style="--i:${i}">
      <span class="rung-key">(${r.key})</span><span class="rung-name">${r.name}</span></button>`).join('')
  const tabs = [...list.children]
  let current = 0

  function show(i, focus = false) {
    current = (i + rungs.length) % rungs.length
    const r = rungs[current]
    tabs.forEach((tab, n) => {
      tab.setAttribute('aria-selected', n === current)
      tab.tabIndex = n === current ? 0 : -1
      tab.classList.toggle('below', n < current)
    })
    if (focus) tabs[current].focus()
    view.setAttribute('aria-labelledby', 'rung-' + r.key)
    view.style.setProperty('--sure', current / (rungs.length - 1))
    view.innerHTML = `
      <div class="strip" role="img" aria-label="${r.cells.map((c, n) => c.replace(/<[^>]+>/g, '') + ': ' + names[r.states[n]]).join(', ')}">
        ${r.cells.map((cell, n) => `<div class="cell ${r.states[n]}" style="--stage:var(--${stages[n]})">
          <span class="cell-text">${cell}</span><b class="mark">${r.scores?.[n] || marks[r.states[n]]}</b></div>`).join('<i class="join" aria-hidden="true"></i>')}
      </div>
      <div class="rung-copy">
        <div><span class="eyebrow">Certifies</span><p>${r.certifies}</p></div>
        <div><span class="eyebrow">Leaves open</span><p>${r.open}</p></div>
      </div>
      <div class="rung-foot">
        <span class="legend">${Object.keys(names).map(k => `<span><i class="swatch ${k}"></i>${names[k]}</span>`).join('')}</span>
        <span class="grow"></span>
        <span class="rung-setting">${r.setting}</span>
        <button class="circle" data-step="-1" aria-label="Weaker checker" ${current === 0 ? 'disabled' : ''}>${icon('prev')}</button>
        <button class="circle" data-step="1" aria-label="Stronger checker" ${current === rungs.length - 1 ? 'disabled' : ''}>${icon('next')}</button>
      </div>`
  }
  list.addEventListener('click', event => {
    const tab = event.target.closest('[role=tab]')
    if (tab) show(tabs.indexOf(tab))
  })
  list.addEventListener('keydown', event => {
    const moves = { ArrowDown:1, ArrowRight:1, ArrowUp:-1, ArrowLeft:-1 }
    if (event.key in moves) { event.preventDefault(); show(current + moves[event.key], true) }
    else if (event.key === 'Home') { event.preventDefault(); show(0, true) }
    else if (event.key === 'End') { event.preventDefault(); show(rungs.length - 1, true) }
  })
  view.addEventListener('click', event => {
    const step = event.target.closest('[data-step]')
    if (step) show(current + Number(step.dataset.step))
  })
  root.querySelector('.ladder-figure')?.addEventListener('click', () => figure(4))
  const pdf = root.querySelector('.ladder-pdf')
  if (pdf && page) pdf.href = 'assets/ai4math.pdf#page=' + page
  show(0)
  return { show }
}
