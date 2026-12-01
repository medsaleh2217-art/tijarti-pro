const FORMULA_PREFIX_RE = /^[=@\t\r]/
const PLAIN_SIGNED_NUM_RE = /^[+-]\d+(?:[.,]\d+)?(?:\s*[A-Za-z]{2,5})?$/

export function sanitizeSpreadsheetCell(value: string | number): string | number {
  if (typeof value !== 'string') return value
  if (!value) return value
  const trimmedStart = value.replace(/^[\s\u200e\u200f]+/, '')
  if (FORMULA_PREFIX_RE.test(value) || FORMULA_PREFIX_RE.test(trimmedStart)) {
    return `'${value}`
  }
  if (/^[+-]/.test(trimmedStart) && !PLAIN_SIGNED_NUM_RE.test(trimmedStart)) {
    return `'${value}`
  }
  return value
}

export function sanitizeExportFilename(name: string, fallback = 'export'): string {
  const cleaned = name
    .replace(/[/\\:*?"<>|\x00-\x1f]/g, '-')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .slice(0, 100)
  return cleaned || fallback
}

export async function exportXlsx(filename: string, rows: (string | number)[][]) {
  const XLSX = await import('xlsx')
  const safeRows = rows.map((row) => row.map((cell) => sanitizeSpreadsheetCell(cell)))
  const ws = XLSX.utils.aoa_to_sheet(safeRows)
  ws['!cols'] = safeRows[0]?.map(() => ({ wch: 20 }))
  const wb = XLSX.utils.book_new()
  wb.Workbook = { Views: [{ RTL: true }] }
  XLSX.utils.book_append_sheet(wb, ws, 'تقرير')
  XLSX.writeFile(wb, `${sanitizeExportFilename(filename, 'report')}.xlsx`)
}

const COLOR_PROPS = [
  'color',
  'background-color',
  'background-image',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'text-shadow',
  'box-shadow',
  'list-style-image',
  '-webkit-text-stroke-color',
  'column-rule-color',
  'caret-color',
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
] as const

const UNSUPPORTED_COLOR_FN_RE = /(oklch|oklab|lch|lab|color-mix|color)\s*\(/gi

export function replaceUnsupportedColorFunctions(
  value: string,
  resolveColor: (expr: string) => string,
): string {
  if (!value) return value
  let out = ''
  let cursor = 0
  UNSUPPORTED_COLOR_FN_RE.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = UNSUPPORTED_COLOR_FN_RE.exec(value)) !== null) {
    const start = match.index
    if (start > 0 && /[a-zA-Z0-9_-]/.test(value[start - 1])) {
      continue
    }
    const openParenIdx = start + match[0].length - 1
    let depth = 1
    let i = openParenIdx + 1
    while (i < value.length && depth > 0) {
      if (value[i] === '(') depth++
      else if (value[i] === ')') depth--
      i++
    }
    if (depth !== 0) {
      continue
    }
    const expr = value.slice(start, i)
    out += value.slice(cursor, start) + resolveColor(expr)
    cursor = i
    UNSUPPORTED_COLOR_FN_RE.lastIndex = i
  }
  out += value.slice(cursor)
  return out
}

function createCanvasColorResolver(doc: Document): (expr: string) => string {
  const cache = new Map<string, string>()
  const canvas = doc.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  return (expr: string) => {
    const cached = cache.get(expr)
    if (cached) return cached
    if (!ctx) return expr
    try {
      ctx.fillStyle = '#010203'
      ctx.fillStyle = expr
      const first = ctx.fillStyle
      ctx.fillStyle = '#040506'
      ctx.fillStyle = expr
      if (ctx.fillStyle !== first) {
        return expr
      }
      ctx.clearRect(0, 0, 1, 1)
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
      const out = a === 0
        ? 'rgba(0, 0, 0, 0)'
        : a === 255
          ? `rgb(${r}, ${g}, ${b})`
          : `rgba(${r}, ${g}, ${b}, ${Number((a / 255).toFixed(3))})`
      cache.set(expr, out)
      return out
    } catch {
      return expr
    }
  }
}

function normalizeClonedColors(clonedDoc: Document, clonedEl: HTMLElement) {
  const view = clonedDoc.defaultView
  if (!view) return
  const resolveColor = createCanvasColorResolver(clonedDoc)

  const seen = new Set<Element>()
  const targets: Element[] = []
  const push = (el: Element | null) => {
    if (el && !seen.has(el)) {
      seen.add(el)
      targets.push(el)
    }
  }

  push(clonedDoc.documentElement)
  push(clonedDoc.body)
  for (let p: Element | null = clonedEl.parentElement; p; p = p.parentElement) push(p)
  push(clonedEl)
  clonedEl.querySelectorAll('*').forEach((child) => push(child))

  const updates: Array<{ el: HTMLElement | SVGElement; prop: string; value: string }> = []
  for (const el of targets) {
    if (!('style' in el)) continue
    const cs = view.getComputedStyle(el)
    for (const prop of COLOR_PROPS) {
      const raw = cs.getPropertyValue(prop)
      if (!raw || !/(oklch|oklab|lch|lab|color-mix|color)\s*\(/i.test(raw)) continue
      let next = replaceUnsupportedColorFunctions(raw, resolveColor)
      if (prop === 'background-image' && /-gradient\(/i.test(next)) {
        next = next.replace(
          /\s+in\s+(?:oklch|oklab|lch|lab|srgb(?:-linear)?|display-p3|hsl|hwb)(?:\s+(?:shorter|longer|increasing|decreasing)\s+hue)?\s*,/gi,
          ',',
        )
      }
      if (next !== raw) {
        updates.push({ el: el as HTMLElement | SVGElement, prop, value: next })
      }
    }
  }

  for (const { el, prop, value } of updates) {
    el.style.setProperty(prop, value, 'important')
  }
}

export async function downloadPdf(elementId: string, filename: string) {
  const el = document.getElementById(elementId)
  if (!el) return
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  const canvas = await html2canvas(el, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    onclone: (clonedDoc, clonedEl) => normalizeClonedColors(clonedDoc, clonedEl),
  })
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const w = 210, h = 297
  const imgH = (canvas.height * w) / canvas.width
  const img = canvas.toDataURL('image/jpeg', 0.92)
  let left = imgH, pos = 0
  pdf.addImage(img, 'JPEG', 0, pos, w, imgH)
  left -= h
  while (left > 0) {
    pos -= h
    pdf.addPage()
    pdf.addImage(img, 'JPEG', 0, pos, w, imgH)
    left -= h
  }
  pdf.save(`${sanitizeExportFilename(filename, 'document')}.pdf`)
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = sanitizeExportFilename(filename, 'backup.json')
  a.click()
  URL.revokeObjectURL(a.href)
}
