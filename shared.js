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
