const paths = {
  map: '<circle cx="12" cy="4.5" r="2.5"/><circle cx="4" cy="16" r="2.5"/><circle cx="19" cy="18.5" r="2.5"/><circle cx="13" cy="12" r="2"/><path d="m5 13.5 5.6-7M6 17l10.5 1M13 10l-.6-3M6.3 15l4.8-2.2m3.5.6 2.9 3.1"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
  plus: '<path d="M12 5v14m-7-7h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/>',
  moon: '<path d="M20.7 14.3A9.1 9.1 0 0 1 9.7 3.1a9.2 9.2 0 1 0 11 11.2Z"/>',
  sun: '<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  menu: '<path d="M3 8h18M3 16h18"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  search: '<circle cx="10.65" cy="10.65" r="7.2"/><path d="m16.1 16.1 5.1 5.1"/>',
  paper: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 12h8m-8 4h6"/>',
  arxiv: '<path d="M4 3.1 20.1 21M3.9 21 20 3" stroke-width="2.7"/><path d="M8.2 3.1 20 16.6M4 7.4l12 13.5" stroke-width=".9"/>',
  github: '<path fill="currentColor" stroke="none" d="M12 .8A11.46 11.46 0 0 0 8.38 23.13c.57.1.78-.25.78-.55l-.01-2.14c-3.2.69-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.72.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.02 1.75 2.68 1.24 3.34.95.1-.74.4-1.24.73-1.53-2.55-.29-5.22-1.27-5.22-5.66 0-1.25.44-2.27 1.18-3.07-.12-.29-.51-1.45.11-3.03 0 0 .96-.31 3.15 1.17a10.96 10.96 0 0 1 5.74 0c2.18-1.48 3.15-1.17 3.15-1.17.62 1.58.23 2.74.11 3.03.73.8 1.18 1.82 1.18 3.07 0 4.4-2.68 5.37-5.23 5.65.41.36.78 1.06.78 2.13l-.02 3.15c0 .31.21.67.79.55A11.46 11.46 0 0 0 12 .8Z"/>',
  quote: '<path fill="currentColor" stroke="none" d="M3 4h7v8c0 4.7-2.4 7.5-7 8.3v-3c2.2-.6 3.3-1.8 3.4-4.2H3zM14 4h7v8c0 4.7-2.4 7.5-7 8.3v-3c2.2-.6 3.3-1.8 3.4-4.2H14z"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  external: '<path d="M6 18 18 6M7 6h11v11"/>',
  up: '<path d="M12 20V4m-7 7 7-7 7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  prev: '<path d="m15 6-6 6 6 6"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  expand: '<path d="M14 4h6v6m0-6-7 7m-3 9H4v-6m0 6 7-7"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M15 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h1"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  timeline: '<path d="M3 6h2m4 0h12M3 12h10m4 0h4M3 18h5m4 0h9"/><circle cx="7" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  book: '<path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4Q16 3 12 6v15"/>',
  filter: '<path d="M3 5h18M6 12h12m-9 7h6"/>',
  reset: '<path d="M3.5 10a8.6 8.6 0 1 1 1.4 7M3 4v6h6"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
  chat: '<path d="M18.4 6.6c-1.2 6-3.3 11.4-7.6 11.4-3.5 0-5.3-2.6-5.3-5.6 0-3.4 2.4-6.3 5.5-6.3 4.6 0 5.4 11.9 8.8 11.9" stroke-width="2.1"/>',
  star: '<path d="m12 3.4 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9Z"/>',
  fork: '<circle cx="6" cy="5" r="2.2"/><circle cx="18" cy="5" r="2.2"/><circle cx="12" cy="19.2" r="2.2"/><path d="M6 7.2v1.3a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V7.2M12 11.5V17"/>',
  bookmark: '<path d="M6 3h12v18l-6-4.5L6 21Z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="9.5" r="1.6"/><path d="m4 17 4.5-4.5 3 3 4.5-5.5 4 5"/>',
  chart: '<path d="M4 20V10m6 10V4m6 16v-7m5 7H3"/>',
  bolt: '<path d="M13 2 5 13.5h6L10 22l9-12h-6.5Z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3.5 9h17M3.5 15h17M12 3c-3 3.2-3 14.8 0 18M12 3c3 3.2 3 14.8 0 18"/>'
}

export function icon(name) {
  return '<svg class="icon icon-' + name + '" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + paths[name] + '</svg>'
}
document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon))
