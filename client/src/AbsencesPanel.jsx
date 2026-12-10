import { useEffect, useState } from 'react'
import { getJson, sendJson } from './api'

export default function AbsencesPanel({ employeeId }) {
  const [absences, setAbsences] = useState([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    try {
      setAbsences(await getJson(`/api/employees/${employeeId}/absences`))
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
  }, [employeeId])

  async function handleSubmit(event) {
    event.preventDefault() // don't let the browser reload the page
    setError('')
    setSaving(true)
    try {
      await sendJson(`/api/employees/${employeeId}/absences`, 'POST', {
        startDate,
        endDate,
        reason: reason.trim() || null,
      })
      setStartDate('')
      setEndDate('')
      setReason('')
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <h2>Absences</h2>

      <form onSubmit={handleSubmit}>
        <label>
          From{' '}
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </label>{' '}
        <label>
          To{' '}
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
        </label>{' '}
        <label>
          Reason{' '}
          <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>{' '}
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Submit absence'}
        </button>
      </form>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      {absences.length === 0 ? (
        <p>No absences submitted.</p>
      ) : (
        <ul>
          {absences.map((a) => (
            <li key={a.id}>
              {a.startDate} to {a.endDate}
              {a.reason ? ` — ${a.reason}` : ''}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}