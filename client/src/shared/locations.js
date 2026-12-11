import { getJson } from '../api.js'

// Locations rarely change: load them once and share the promise.
let cached = null
export function loadLocations() {
  cached ??= getJson('/api/lookups/locations').catch((e) => {
    cached = null
    throw e
  })
  return cached
}

// Planes are one group each; every other type (airport) is one group for the type.
// Returns [{ key, title, code, locationIds, kind }] in display order.
export function groupLocations(locations, usedIds) {
  const used = locations.filter((l) => usedIds.has(l.id))
  const byCode = (a, b) => a.code.localeCompare(b.code)
  const planes = used.filter((l) => l.type === 'plane').sort(byCode)
  const others = used.filter((l) => l.type !== 'plane').sort(byCode)

  const groups = planes.map((l, i) => ({
    key: `plane-${l.id}`,
    title: `Plane ${i + 1}`,
    code: l.code,
    locationIds: [l.id],
    kind: 'plane',
  }))

  for (const type of [...new Set(others.map((l) => l.type))]) {
    const ofType = others.filter((l) => l.type === type)
    groups.push({
      key: `type-${type}`,
      title: type[0].toUpperCase() + type.slice(1) + 's',
      code: ofType.map((l) => l.code).join(', '),
      locationIds: ofType.map((l) => l.id),
      kind: type,
    })
  }
  return groups
}

// "Airport 1" for the n-th location of a non-plane type, by code
export function locationName(locations, locationId) {
  const location = locations.find((l) => l.id === locationId)
  if (!location) return `Location ${locationId}`
  const same = locations.filter((l) => l.type === location.type).sort((a, b) => a.code.localeCompare(b.code))
  const label = location.type[0].toUpperCase() + location.type.slice(1)
  return `${label} ${same.indexOf(location) + 1}`
}
