import { useEffect, useState } from 'react'
import { getJson, sendJson } from './api'
import { fmtDate } from './dates'

// E3: planned absences. The admin sees the absent employee's slots as gaps to fill.
export default function AbsencesPanel({ employeeId }) {
  const [absences, setAbsences] = useState([])
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId])

  async function handleSubmit(event) {
    event.preventDefault() // don't let the browser reload the page
    setError('')
    setNotice('')
    setSaving(true)
    try {
      await sendJson(`/api/employees/${employeeId}/absences`, 'POST', {
        startDate,
        endDate: endDate || startDate,
        reason: reason.trim() || null,
      })
      setStartDate('')
      setEndDate('')
      setReason('')
      setNotice('Absence recorded. The admin sees it as a gap to fill.')
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form id="absences" className="card" onSubmit={handleSubmit}>
      <h3>Record a planned absence</h3>
      <div className="row two">
        <label>
          From
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        </label>
        <label>
          To
          <input type="date" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
      </div>
      <label>
        Reason (optional)
        <input type="text" value={reason} placeholder="Medical appointment" onChange={(e) => setReason(e.target.value)} />
      </label>
      <p className="small muted">Leave “To” empty for a single day. Your template slot stays yours.</p>
      <button type="submit" className="wide" disabled={saving}>
        {saving ? 'Saving…' : 'Record absence'}
      </button>

      {notice && <p className="msg ok">{notice}</p>}
      {error && <p className="msg error">{error}</p>}

      <h4>Your absences</h4>
      {absences.length === 0 ? (
        <p className="small muted">No absences submitted.</p>
      ) : (
        absences.map((a) => (
          <div key={a.id} className="line">
            <span>
              {fmtDate(a.startDate)}
              {a.endDate !== a.startDate && ` – ${fmtDate(a.endDate)}`}
            </span>
            <span className="muted">{a.reason ?? '—'}</span>
          </div>
        ))
      )}
    </form>
  )
}
