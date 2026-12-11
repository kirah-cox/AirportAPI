import { useEffect, useState } from 'react'
import { getJson, sendJson } from './api'
import { fmtDate } from './dates'
import { sentenceCase } from './shared/names'

const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`
const comboKey = (locationId, positionId) => `${locationId}-${positionId}`

// Turn the saved request into editable form: { dayId: [ { locationId, positionId }, ... ] }
// The server's choices are sorted by rank, so the order of each list is the order of preference.
function toDraft(request) {
  const draft = {}
  const choices = [...(request?.choices ?? [])].sort((a, b) => a.rank - b.rank)
  for (const c of choices) {
    if (!draft[c.dayOfWeekId]) draft[c.dayOfWeekId] = []
    draft[c.dayOfWeekId].push({
      locationId: String(c.locationId),
      positionId: String(c.positionId),
    })
  }
  return draft
}

// Free seats per day + location + position. A seat is free when it has no regular, or the regular is me.
// seats is null when the API has no /api/lookups/seats endpoint: then nothing is known to be full.
function countOpenSeats(seats, employeeId) {
  if (!seats) return null
  const open = {}
  for (const s of seats) {
    const key = `${s.dayOfWeekId}:${comboKey(s.locationId, s.positionId)}`
    open[key] ??= { total: 0, free: 0, mine: false }
    open[key].total++
    if (s.regularEmployeeId == null || s.regularEmployeeId === employeeId) open[key].free++
    if (s.regularEmployeeId === employeeId) open[key].mine = true
  }
  return open
}

// Returns a message describing the first problem, or '' if the draft is fine to save.
function findProblem(days, draft, openSeats, label) {
  const seen = new Set()
  let total = 0

  for (const day of days) {
    for (const row of draft[day.id] ?? []) {
      total++
      if (!row.locationId || !row.positionId) {
        return `${day.name}: every choice needs a location and a position.`
      }
      const key = `${day.id}-${row.locationId}-${row.positionId}`
      if (seen.has(key)) {
        return `${day.name}: the same location and position is listed twice.`
      }
      seen.add(key)

      // Fix: a choice whose seats all have another regular can never be matched
      const seats = openSeats?.[`${day.id}:${comboKey(row.locationId, row.positionId)}`]
      if (openSeats && (!seats || seats.free === 0)) {
        return `${day.name}: ${label(row)} has no open seat. Remove it or pick another.`
      }
    }
  }

  return total === 0 ? 'Add at least one choice before saving.' : ''
}

// E4, S3, S5: the employee's preferred week, ranked per day. The admin matches it to the template.
export default function WeekRequestPanel({ employeeId }) {
  const [days, setDays] = useState([])
  const [locations, setLocations] = useState([])
  const [positions, setPositions] = useState([])
  const [seats, setSeats] = useState(null) // template seats and their regulars
  const [request, setRequest] = useState(null) // what the server has
  const [draft, setDraft] = useState({}) // what's on screen
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  function applyRequest(saved) {
    setRequest(saved)
    setDraft(toDraft(saved))
    setDirty(false)
  }

  useEffect(() => {
    async function loadAll() {
      try {
        // Run the lookups at the same time, like Task.WhenAll
        const [d, l, p] = await Promise.all([
          getJson('/api/lookups/days'),
          getJson('/api/lookups/locations'),
          getJson(`/api/lookups/eligible-positions/${employeeId}`),
        ])
        setDays(d)
        setLocations(l)
        setPositions(p)

        try {
          setSeats(await getJson('/api/lookups/seats'))
        } catch (e) {
          if (e.status === 404) setSeats(null) // older API without the endpoint: no availability shown
          else throw e
        }

        try {
          applyRequest(await getJson(`/api/employees/${employeeId}/week-request`))
        } catch (e) {
          if (e.status === 404) applyRequest(null) // no request yet is normal, not an error
          else throw e
        }
      } catch (e) {
        setError(e.message)
      }
    }
    loadAll()
  }, [employeeId])

  const openSeats = countOpenSeats(seats, employeeId)
  const locationCode = (id) => locations.find((l) => String(l.id) === String(id))?.code ?? `#${id}`
  const positionTitle = (id) => positions.find((p) => String(p.id) === String(id))?.title ?? `position ${id}`
  const label = (row) => `${locationCode(row.locationId)} · ${positionTitle(row.positionId)}`

  // The location + position pairs that exist in the template on that day (only positions I'm qualified for)
  function combosFor(dayId) {
    const all = []
    for (const l of locations)
      for (const p of positions) {
        const info = openSeats?.[`${dayId}:${comboKey(l.id, p.id)}`]
        if (openSeats && !info) continue // e.g. no pilot seat at an airport
        all.push({ locationId: String(l.id), positionId: String(p.id), info })
      }
    return all
  }

  // Every edit goes through here: copy the draft, replace one day's list, set it back.
  function updateDay(dayId, change) {
    setDraft((current) => ({ ...current, [dayId]: change(current[dayId] ?? []) }))
    setDirty(true)
    setNotice('')
  }

  const addChoice = (dayId) => updateDay(dayId, (list) => [...list, { locationId: '', positionId: '' }])

  const removeChoice = (dayId, index) => updateDay(dayId, (list) => list.filter((_, i) => i !== index))

  const changeChoice = (dayId, index, value) =>
    updateDay(dayId, (list) =>
      list.map((choice, i) => {
        if (i !== index) return choice
        const [locationId, positionId] = value ? value.split('-') : ['', '']
        return { locationId, positionId }
      }),
    )

  const moveChoice = (dayId, index, direction) =>
    updateDay(dayId, (list) => {
      const target = index + direction
      if (target < 0 || target >= list.length) return list
      const copy = [...list]
      ;[copy[index], copy[target]] = [copy[target], copy[index]]
      return copy
    })

  async function handleSave() {
    setError('')
    setNotice('')

    const problem = findProblem(days, draft, openSeats, label)
    if (problem) {
      setError(problem)
      return
    }

    // Flatten the draft into the shape the API expects. List order becomes rank order on the server.
    // Fix: the DTO field is spelled "PostitionId" (ChoiceInput); "positionId" alone arrived as 0.
    const choices = days.flatMap((day) =>
      (draft[day.id] ?? []).map((row) => ({
        dayOfWeekId: day.id,
        locationId: Number(row.locationId),
        postitionId: Number(row.positionId),
        positionId: Number(row.positionId), // ignored today; keeps working if the DTO typo is fixed
      })),
    )

    setSaving(true)
    try {
      const saved = await sendJson(`/api/employees/${employeeId}/week-request`, 'PUT', { choices })
      applyRequest(saved) // the PUT answers with the saved request, so the page shows what the server has
      setNotice('Request submitted. It replaced your previous request.')
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  // A saved choice that the admin matched to a template seat
  const matched = (dayId, row) =>
    !dirty &&
    request?.choices.some(
      (c) =>
        c.dayOfWeekId === dayId &&
        String(c.locationId) === row.locationId &&
        String(c.positionId) === row.positionId &&
        c.matchedTemplateId,
    )

  const status = dirty ? 'Draft · not submitted' : request ? `Status: ${request.status}` : 'No request yet'

  return (
    <section id="week-request" className="card page-section">
      <div className="row spread top">
        <div>
          <h2 className="card-title">Your requested assignments</h2>
          <p className="muted small">
            Your preferred week, ranked per day (1st is your top choice). The admin matches it to the template as
            well as possible; it does not guarantee an assignment. Only seats that are still open can be requested.
          </p>
        </div>
        <div className="right">
          <span className={`tag ${dirty ? 'warn' : request?.status === 'matched' ? 'ok' : 'blue'}`}>{status}</span>
          {request && <p className="small muted">Submitted {fmtDate(request.requestDate)}</p>}
          {request?.lastMatchedDate && <p className="small muted">Last matched {fmtDate(request.lastMatchedDate)}</p>}
        </div>
      </div>

      <p className="small">
        Positions you're qualified for today:{' '}
        <strong>{positions.length === 0 ? 'none yet' : positions.map((p) => p.title).join(', ')}</strong>
      </p>

      <div className="week-columns">
        {days.map((day) => {
          const rows = draft[day.id] ?? []
          const combos = combosFor(day.id)
          const taken = new Set(rows.map((r) => comboKey(r.locationId, r.positionId)))

          return (
            <div key={day.id} className="day-col">
              <h4>{day.name.slice(0, 3).toUpperCase()}</h4>
              {rows.length === 0 && <p className="small muted">Not available</p>}

              {rows.map((row, index) => {
                const value = row.locationId ? comboKey(row.locationId, row.positionId) : ''
                const info = openSeats?.[`${day.id}:${value}`]
                const full = Boolean(value && openSeats && (!info || info.free === 0))

                return (
                  <div key={index} className={`choice ${full ? 'full' : ''}`}>
                    <div className="row spread">
                      <span className="rank">{ordinal(index + 1)}</span>
                      <span className="choice-actions">
                        <button type="button" className="ghost" title="Move up" disabled={index === 0} onClick={() => moveChoice(day.id, index, -1)}>
                          ↑
                        </button>
                        <button type="button" className="ghost" title="Move down" disabled={index === rows.length - 1} onClick={() => moveChoice(day.id, index, 1)}>
                          ↓
                        </button>
                        <button type="button" className="ghost" title="Remove" onClick={() => removeChoice(day.id, index)}>
                          ×
                        </button>
                      </span>
                    </div>
                    {value && (
                      <div className="choice-label">
                        <strong>{locationCode(row.locationId)}</strong>
                        <span>{sentenceCase(positionTitle(row.positionId))}</span>
                        {info && (
                          <span className={`small ${full ? 'error-text' : 'muted'}`}>
                            {info.mine ? 'your seat' : `${info.free} of ${info.total} open`}
                          </span>
                        )}
                      </div>
                    )}
                    <select value={value} onChange={(e) => changeChoice(day.id, index, e.target.value)}>
                      <option value="">{value ? 'change…' : 'choose…'}</option>
                      {value && !combos.some((c) => comboKey(c.locationId, c.positionId) === value) && (
                        <option value={value}>{label(row)} · not available</option>
                      )}
                      {combos.map((c) => {
                        const key = comboKey(c.locationId, c.positionId)
                        const isFull = c.info && c.info.free === 0
                        return (
                          <option key={key} value={key} disabled={(isFull || taken.has(key)) && key !== value}>
                            {locationCode(c.locationId)} · {sentenceCase(positionTitle(c.positionId))}
                            {c.info ? (c.info.mine ? ' · your seat' : isFull ? ' · full' : ` · ${c.info.free} open`) : ''}
                          </option>
                        )
                      })}
                    </select>
                    {full && <p className="small error-text">No open seat · pick another</p>}
                    {matched(day.id, row) && <span className="tag ok">Matched</span>}
                  </div>
                )
              })}

              <button type="button" className="add" disabled={positions.length === 0} onClick={() => addChoice(day.id)}>
                + Add choice
              </button>
            </div>
          )
        })}
      </div>

      {notice && <p className="msg ok">{notice}</p>}
      {error && <p className="msg error">{error}</p>}

      <div className="row spread footer">
        <p className="small muted">
          {positions.length === 0
            ? 'You have no approved, valid certifications for any position yet (C3).'
            : seats
              ? 'Full seats are greyed out. The counts come from the template.'
              : 'Seat availability is not available from the API.'}
        </p>
        <div className="row">
          <button type="button" className="secondary" disabled={saving || !dirty} onClick={() => applyRequest(request)}>
            Discard changes
          </button>
          <button type="button" disabled={saving} onClick={handleSave}>
            {saving ? 'Saving…' : 'Submit this request'}
          </button>
        </div>
      </div>
    </section>
  )
}
