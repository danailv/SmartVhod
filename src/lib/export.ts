function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const downloadText = (text: string, fileName: string, type = 'application/json') =>
  download(new Blob([text], { type: `${type};charset=utf-8` }), fileName)

export async function downloadDataUrl(dataUrl: string, fileName: string) {
  download(await (await fetch(dataUrl)).blob(), fileName)
}

function csvCell(value: string | number): string {
  if (typeof value === 'number') return value.toFixed(2).replace('.', ',')
  // A leading formula character would be run by Excel
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}

/** Semicolons, decimal commas and a BOM, so Excel with Bulgarian settings opens it directly. Numbers are euros. */
export function downloadCsv(fileName: string, header: string[], rows: (string | number)[][]) {
  const text = [header, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')
  download(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }), `${fileName}.csv`)
}

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function htmlTable(header: string[], rows: string[][]): string {
  const cells = (tag: string, row: string[]) => `<tr>${row.map((c) => `<${tag}>${escapeHtml(c)}</${tag}>`).join('')}</tr>`
  return `<table><thead>${cells('th', header)}</thead><tbody>${rows.map((r) => cells('td', r)).join('')}</tbody></table>`
}

/** Opens the print dialog, where the document can also be saved as PDF. The body must already be escaped. */
export function printDocument(title: string, bodyHtml: string) {
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  frame.title = title
  frame.srcdoc = `<!doctype html><html lang="bg"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
    body{font:13px/1.5 system-ui,sans-serif;color:#111;margin:24px}h1{font-size:20px}h2{font-size:15px;margin-top:20px}
    table{width:100%;border-collapse:collapse;margin:8px 0}th,td{border:1px solid #bbb;padding:5px 8px;text-align:left}th{background:#f1f1f1}
    .signatures{display:flex;gap:60px;margin-top:50px}.signatures div{flex:1;border-top:1px solid #111;padding-top:4px}
  </style></head><body><h1>${escapeHtml(title)}</h1>${bodyHtml}</body></html>`
  frame.onload = () => {
    const view = frame.contentWindow
    if (!view) return
    view.onafterprint = () => frame.remove()
    view.focus()
    view.print()
  }
  document.body.append(frame)
}
