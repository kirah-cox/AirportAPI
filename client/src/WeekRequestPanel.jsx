import { useEffect, useState } from 'react'
import { getJson, sendJson } from './api'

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

// Returns a message describing the first problem, or '' if the draft is fine to save.
function findProblem(days, draft) {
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
    }
  }

  return total === 0 ? 'Add at least one choice before saving.' : ''
}

export default function WeekRequestPanel({ employeeId }) {
  const [days, setDays] = useState([])
  const [locations, setLocations] = useState([])
  const [positions, setPositions] = useState([])
  const [request, setRequest] = useState(null) // what the server has
  const [draft, setDraft] = useState({})       // what's on screen
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  function applyRequest(saved) {
    setRequest(saved)
    setDraft(toDraft(saved))
  }

  useEffect(() => {
    async function loadAll() {
      try {
        // Run the three lookups at the same time, like Task.WhenAll
        const [d, l, p] = await Promise.all([
          getJson('/api/lookups/days'),
          getJson('/api/lookups/locations'),
          getJson(`/api/lookups/eligible-positions/${employeeId}`),
        ])
        setDays(d)
        setLocations(l)
        setPositions(p)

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

  // Every edit goes through here: copy the draft, replace one day's list, set it back.
  function updateDay(dayId, change) {
    setDraft((current) => ({ ...current, [dayId]: change(current[dayId] ?? []) }))
  }

  const addChoice = (dayId) =>
    updateDay(dayId, (list) => [...list, { locationId: '', positionId: '' }])

  const removeChoice = (dayId, index) =>
    updateDay(dayId, (list) => list.filter((_, i) => i !== index))

  const changeChoice = (dayId, index, field, value) =>
    updateDay(dayId, (list) =>
      list.map((choice, i) => (i === index ? { ...choice, [field]: value } : choice)),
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

    const problem = findProblem(days, draft)
    if (problem) {
      setError(problem)
      return
    }

    // Flatten the draft into the shape the API expects. List order becomes rank order on the server.
    const choices = days.flatMap((day) =>
      (draft[day.id] ?? []).map((row) => ({
        dayOfWeekId: day.id,
        locationId: Number(row.locationId),
        positionId: Number(row.positionId),
      })),
    )

    setSaving(true)
    try {
      const saved = await sendJson(`/api/employees/${employeeId}/week-request`, 'PUT', { choices })
      applyRequest(saved) // the PUT answers with the saved request, so the page shows what the server has
      setNotice('Request saved.')
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <h2>Weekly request</h2>

      <p>
        Positions you're certified for:{' '}
        {positions.length === 0 ? 'none yet' : positions.map((p) => p.title).join(', ')}
      </p>

      {request ? (
        <p>
          Status: {request.status}. Last submitted {new Date(request.requestDate).toLocaleString()}.
        </p>
      ) : (
        <p>You haven't submitted a request yet.</p>
      )}
      <p>The first choice on each day is your top preference.</p>

      {days.map((day) => {
        const rows = draft[day.id] ?? []
        return (
          <div key={day.id}>
            <h3>{day.name}</h3>
            {rows.length === 0 && <p>No choices</p>}
            <ol>
              {rows.map((row, index) => (
                <li key={index}>
                  <select
                    value={row.locationId}
                    onChange={(e) => changeChoice(day.id, index, 'locationId', e.target.value)}
                  >
                    <option value="">location…</option>
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>{l.code} ({l.type})</option>
                    ))}
                  </select>{' '}
                  <select
                    value={row.positionId}
                    onChange={(e) => changeChoice(day.id, index, 'positionId', e.target.value)}
                  >
                    <option value="">position…</option>
                    {positions.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>{' '}
                  <button type="button" disabled={index === 0} onClick={() => moveChoice(day.id, index, -1)}>↑</button>
                  <button type="button" disabled={index === rows.length - 1} onClick={() => moveChoice(day.id, index, 1)}>↓</button>
                  <button type="button" onClick={() => removeChoice(day.id, index)}>Remove</button>
                </li>
              ))}
            </ol>
            <button type="button" onClick={() => addChoice(day.id)}>Add choice</button>
          </div>
        )
      })}

      <p>
        <button type="button" disabled={saving} onClick={handleSave}>
          {saving ? 'Saving…' : 'Save request'}
        </button>{' '}
        <button type="button" disabled={saving} onClick={() => setDraft(toDraft(request))}>
          Discard changes
        </button>
      </p>

      {notice && <p style={{ color: 'lightgreen' }}>{notice}</p>}
      {error && <p style={{ color: 'crimson' }}>{error}</p>}
    </section>
  )
}