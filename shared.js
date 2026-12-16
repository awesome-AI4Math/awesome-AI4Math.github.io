// Helpers shared by the survey page and the map.
const safe = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

// Colour a BibTeX entry in the manner of Prism's solarized-light theme: the
// entry type, the field names and the punctuation around them.
export function highlightBib(text) {
  return safe(text)
    .replace(/^(@\w+)(\{)([^,\n]*)(,)/m, '<span class="k">$1</span><span class="p">$2</span><span class="v">$3</span><span class="p">$4</span>')
    .replace(/^(\s+)([\w-]+)(\s*=\s*)/gm, '$1<span class="f">$2</span><span class="p">$3</span>')
    .replace(/\n\}\s*$/, '\n<span class="p">}</span>')
}

let timer
// A short confirmation at the foot of the screen. Inside an open dialog it
// joins the dialog, which would otherwise cover it.
export function notify(text) {
  const el = document.getElementById('status')
  if (!el) return
  const dialog = document.querySelector('dialog[open]')
  ;(dialog || document.body).append(el)
  el.textContent = text
  el.classList.add('shown')
  clearTimeout(timer)
  timer = setTimeout(() => el.classList.remove('shown'), 2200)
}

// Copy text to the clipboard. Where the browser refuses, select the text (or
// the given element) so the reader can copy it by hand.
export async function copyText(text, element, message = 'BibTeX copied') {
  try {
    await navigator.clipboard.writeText(text)
    if (element) notify(message)
    return true
  } catch {
    const selection = getSelection()
    if (element) {
      selection.selectAllChildren(element)
    } else {
      const area = Object.assign(document.createElement('textarea'), { value:text })
      area.style.cssText = 'position:fixed;left:-9999px'
      document.body.append(area)
      area.select()
      const copied = document.execCommand?.('copy')
      area.remove()
      if (copied) return true
    }
    notify('Selected. Press Ctrl+C or ⌘C to copy.')
    return false
  }
}

// The reader's reading list: saved papers, kept in this browser and shared by
// the survey page and the map. A change anywhere fires 'reading-change'.
const LIST = 'ai4math-reading'
export const reading = {
  ids() { try { return JSON.parse(localStorage.getItem(LIST) || '[]') } catch { return [] } },
  has(id) { return this.ids().includes(id) },
  toggle(id) {
    const ids = this.ids(), i = ids.indexOf(id)
    if (i < 0) ids.push(id)
    else ids.splice(i, 1)
    this.save(ids)
    return i < 0
  },
  save(ids) {
    try { localStorage.setItem(LIST, JSON.stringify(ids)) } catch {}
    dispatchEvent(new CustomEvent('reading-change'))
  }
}
addEventListener('storage', event => { if (event.key === LIST) dispatchEvent(new CustomEvent('reading-change')) })
// Mark every save button for a paper as pressed or not.
export function syncSaves(root = document) {
  const ids = new Set(reading.ids())
  for (const button of root.querySelectorAll('[data-save]')) {
    const on = ids.has(button.dataset.save)
    button.setAttribute('aria-pressed', on)
    button.title = on ? 'Remove from your reading list' : 'Save to your reading list'
    const label = button.querySelector('.save-label')
    if (label) label.textContent = on ? 'Saved' : 'Save'
  }
}
