// Dates travel as "YYYY-MM-DD" strings (DateOnly in the API). Parse them as local dates.

export const toIso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const today = () => toIso(new Date())

export function parse(iso) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(iso, days) {
  const d = parse(iso)
  d.setDate(d.getDate() + days)
  return toIso(d)
}

export function mondayOf(iso) {
  const d = parse(iso)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return toIso(d)
}

export const nextMonday = () => addDays(mondayOf(today()), 7)

export const isMonday = (iso) => Boolean(iso) && parse(iso).getDay() === 1

export const daysBetween = (from, to) => Math.round((parse(to) - parse(from)) / 86400000)

export function fmtDate(value) {
  if (!value) return ''
  return parse(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function fmtShort(value) {
  if (!value) return ''
  return parse(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function fmtDateTime(value) {
  if (!value) return ''
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// "Week of Nov 16 – 22" (or "Nov 30 – Dec 6" across months)
export function weekLabel(monday) {
  const start = parse(monday)
  const end = parse(addDays(monday, 6))
  const month = (d) => d.toLocaleDateString(undefined, { month: 'short' })
  return start.getMonth() === end.getMonth()
    ? `${month(start)} ${start.getDate()} – ${end.getDate()}`
    : `${month(start)} ${start.getDate()} – ${month(end)} ${end.getDate()}`
}

// "Mon 16"
export const dayHeader = (iso) =>
  parse(iso).toLocaleDateString(undefined, { weekday: 'short' }) + ' ' + parse(iso).getDate()

// The API returns 9999-12-31 for certifications that never expire ("infinity" in the database)
export const neverExpires = (date) => typeof date === 'string' && date.startsWith('9999')
