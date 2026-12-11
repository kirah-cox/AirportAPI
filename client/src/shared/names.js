// "Liam Huang" -> "L. Huang", so seven days fit in one row
export function shortName(name) {
  if (!name) return ''
  const parts = name.trim().split(/\s+/)
  return parts.length === 1 ? parts[0] : `${parts[0][0]}. ${parts.slice(1).join(' ')}`
}

// "Co-Pilot" -> "Co-pilot", "Flight Attendant" -> "Flight attendant"
export const sentenceCase = (text) => (text ? text[0] + text.slice(1).toLowerCase() : '')
