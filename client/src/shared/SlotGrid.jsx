import { useEffect, useState } from 'react'
import { groupLocations, loadLocations, locationName } from './locations.js'
import { sentenceCase } from './names.js'

// The week as a table: one column per day, rows grouped by location.
// Every plane is its own group and all airports share one group, so all 5 locations are always listed.
// items: [{ day: 0-6, locationId, positionId, positionTitle, seatNumber, ... }]
export default function SlotGrid({ items, dayHeaders, renderCell, summary }) {
  const [locations, setLocations] = useState([])
  const [open, setOpen] = useState(null) // group key -> bool; null until the first render with data
  const [error, setError] = useState('')

  useEffect(() => {
    loadLocations().then(setLocations).catch((e) => setError(e.message))
  }, [])

  const groups = groupLocations(locations, new Set(items.map((i) => i.locationId)))

  // First plane and the airports start open (like the mockup); the other planes start collapsed
  const isOpen = (g, index) => open?.[g.key] ?? (index === 0 || g.kind !== 'plane')
  const setAll = (value) => setOpen(Object.fromEntries(groups.map((g) => [g.key, value])))
  const toggle = (g, index) => setOpen({ ...open, [g.key]: !isOpen(g, index) })

  if (error) return <p className="msg error">{error}</p>
  if (items.length === 0) return <p className="muted">No slots.</p>

  const planes = groups.filter((g) => g.kind === 'plane').length
  const airports = groups.filter((g) => g.kind !== 'plane').reduce((n, g) => n + g.locationIds.length, 0)

  return (
    <div className="grid-wrap">
      <div className="grid-toolbar">
        <span className="muted small">
          {planes} planes · {airports} airports · go to
        </span>
        {groups.map((g, i) => (
          <button
            key={g.key}
            className={`chip ${isOpen(g, i) ? 'on' : ''}`}
            onClick={() => {
              setOpen({ ...open, [g.key]: true })
              setTimeout(() => document.getElementById(g.key)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0)
            }}
          >
            {g.title}
          </button>
        ))}
        <span className="spacer" />
        <button className="link" onClick={() => setAll(true)}>
          Expand all
        </button>
        <button className="link" onClick={() => setAll(false)}>
          Collapse all
        </button>
      </div>

      <div className="table-scroll">
        <table className="slot-grid">
          <thead>
            <tr>
              <th className="slot-col">Slot</th>
              {dayHeaders.map((d) => (
                <th key={d}>{d}</th>
              ))}
            </tr>
          </thead>
          {groups.map((g, index) => {
            const ofGroup = items.filter((i) => g.locationIds.includes(i.locationId))
            const expanded = isOpen(g, index)

            if (!expanded)
              return (
                <tbody key={g.key} id={g.key}>
                  <tr>
                    <td colSpan={8}>
                      <div className="group-bar">
                        <span>
                          <strong>{g.title}</strong> <span className="muted">· {summary(ofGroup)}</span>
                        </span>
                        <button className="secondary small-btn" onClick={() => toggle(g, index)}>
                          Expand
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              )

            // One row per location + position + seat
            const rows = [
              ...new Map(
                [...ofGroup]
                  .sort(
                    (a, b) =>
                      a.locationId - b.locationId || a.positionId - b.positionId || a.seatNumber - b.seatNumber,
                  )
                  .map((i) => [`${i.locationId}-${i.positionId}-${i.seatNumber}`, i]),
              ).values(),
            ]

            return (
              <tbody key={g.key} id={g.key}>
                <tr className="group-row">
                  <td colSpan={8}>
                    <div className="group-head">
                      <span>
                        <strong>{g.title}</strong>{' '}
                        <span className="muted small">
                          {g.code} · {summary(ofGroup)}
                        </span>
                      </span>
                      <button className="link" onClick={() => toggle(g, index)}>
                        Collapse
                      </button>
                    </div>
                  </td>
                </tr>
                {rows.map((row) => (
                  <tr key={`${row.locationId}-${row.positionId}-${row.seatNumber}`}>
                    <th className="slot-col">
                      {g.kind === 'plane' ? (
                        <>
                          {sentenceCase(row.positionTitle)}
                          {row.seatNumber > 1 && <span className="muted"> · seat {row.seatNumber}</span>}
                        </>
                      ) : (
                        <>
                          {locationName(locations, row.locationId)}
                          <span className="muted sub">
                            {sentenceCase(row.positionTitle)}
                            {row.seatNumber > 1 ? ` · seat ${row.seatNumber}` : ''}
                          </span>
                        </>
                      )}
                    </th>
                    {dayHeaders.map((_, day) => {
                      const item = ofGroup.find(
                        (i) =>
                          i.day === day &&
                          i.locationId === row.locationId &&
                          i.positionId === row.positionId &&
                          i.seatNumber === row.seatNumber,
                      )
                      return <td key={day}>{item ? renderCell(item) : <span className="cell empty">–</span>}</td>
                    })}
                  </tr>
                ))}
              </tbody>
            )
          })}
        </table>
      </div>
    </div>
  )
}
