import { useEffect, useState } from 'react'
import { getJson, sendJson } from './api'
import { addDays, dayHeader, fmtDate, fmtDateTime, today, weekLabel } from './dates'
import { sentenceCase } from './shared/names'

// S10, S11, E1, E5-E7: published weeks only, changes marked, accept or reject with a comment
export default function MySchedulePanel({ employeeId }) {
  const base = `/api/employees/${employeeId}`
  const [weeks, setWeeks] = useState(null)
  const [monday, setMonday] = useState('')
  const [week, setWeek] = useState(null)
  const [comment, setComment] = useState('')
  const [since, setSince] = useState(addDays(today(), -14))
  const [changes, setChanges] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  async function loadWeeks() {
    try {
      const list = await getJson(`${base}/schedule/weeks`)
      setWeeks(list)
      // The upcoming week first, otherwise the latest one
      const pick = list.find((w) => w.upcoming) ?? list[list.length - 1]
      if (pick) setMonday(pick.mondayDate)
    } catch (e) {
      setError(e.message)
    }
  }

  async function loadWeek(date) {
    setWeek(null)
    setError('')
    try {
      const data = await getJson(`${base}/schedule/${date}`)
      setWeek(data)
      setComment(data.comments ?? '')
    } catch (e) {
      setError(e.message)
    }
  }

  async function loadChanges() {
    try {
      setChanges(await getJson(`${base}/schedule/changes?since=${since}`))
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    loadWeeks()
    loadChanges()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId])

  useEffect(() => {
    if (monday) loadWeek(monday)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monday])

  async function reply(response) {
    setError('')
    setNotice('')
    if (response === 'declined' && !comment.trim()) {
      setError('Add a comment so the admin knows why you reject this week.')
      return
    }
    setSaving(true)
    try {
      await sendJson(`${base}/week-replies/${monday}`, 'POST', { response, comments: comment.trim() || null })
      setNotice(response === 'accepted' ? 'You accepted this week.' : 'You rejected this week. The admin sees your comment.')
      await loadWeek(monday)
      await loadWeeks()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  const days = monday ? [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i)) : []

  return (
    <section id="my-schedule" className="card page-section">
      <div className="row spread top">
        <div>
          <h2 className="card-title">My schedule</h2>
          <p className="muted small">Only published weeks are shown. Shifts changed after publishing are marked.</p>
        </div>
      </div>

      {weeks?.length === 0 && <p className="muted">No week has been published yet.</p>}
      {weeks?.length > 0 && (
        <div className="week-chips">
          {weeks.map((w) => (
            <button
              key={w.mondayDate}
              className={`chip ${w.mondayDate === monday ? 'on' : ''}`}
              onClick={() => setMonday(w.mondayDate)}
            >
              {weekLabel(w.mondayDate)}
              {w.upcoming && <span className="chip-note">upcoming</span>}
              {w.response && <span className={`dot ${w.response}`} title={w.response} />}
            </button>
          ))}
        </div>
      )}

      {week && (
        <>
          <p className="small muted">
            Published {fmtDateTime(week.publishedAt)}
            {week.response && (
              <>
                {' · '}
                <span className={`tag ${week.response === 'accepted' ? 'ok' : 'bad'}`}>You {week.response === 'accepted' ? 'accepted' : 'rejected'}</span>
              </>
            )}
          </p>

          <div className="shift-strip">
            {days.map((d) => {
              const shift = week.shifts.find((s) => s.workDate === d)
              return (
                <div key={d} className={`shift-day ${shift ? 'working' : 'off'} ${shift?.changed ? 'changed' : ''}`}>
                  <span className="muted small">{dayHeader(d)}</span>
                  {shift ? (
                    <>
                      <strong>{shift.locationCode}</strong>
                      <span>{sentenceCase(shift.positionTitle)}</span>
                      {shift.seatNumber > 1 && <span className="muted small">seat {shift.seatNumber}</span>}
                      {shift.changed && <span className="tag warn">Changed</span>}
                    </>
                  ) : (
                    <span className="muted">Off</span>
                  )}
                </div>
              )
            })}
          </div>

          <div className="reply">
            <label>
              Comment (required to reject)
              <textarea rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
            </label>
            <div className="row">
              <button className="secondary" disabled={saving} onClick={() => reply('declined')}>
                Reject week
              </button>
              <button disabled={saving} onClick={() => reply('accepted')}>
                Accept week
              </button>
            </div>
          </div>
        </>
      )}

      {notice && <p className="msg ok">{notice}</p>}
      {error && <p className="msg error">{error}</p>}

      <h4 className="spaced">Changes to my shifts</h4>
      <div className="row">
        <label className="inline small">
          Published since
          <input type="date" value={since} onChange={(e) => setSince(e.target.value)} />
        </label>
        <button className="secondary" onClick={loadChanges}>
          Show changes
        </button>
      </div>
      {changes?.length === 0 && <p className="small muted">No changes published since {fmtDate(since)}.</p>}
      {changes?.map((c, i) => (
        <div key={i} className="line">
          <span>
            <span className={`tag ${c.changeType === 'added' ? 'ok' : 'bad'}`}>{c.changeType === 'added' ? 'Added' : 'Removed'}</span>{' '}
            {c.shift.dayOfWeek} {fmtDate(c.shift.workDate)} · {c.shift.locationCode} · {sentenceCase(c.shift.positionTitle)}
          </span>
          <span className="muted small">published {fmtDateTime(c.publishedAt)}</span>
        </div>
      ))}
    </section>
  )
}
