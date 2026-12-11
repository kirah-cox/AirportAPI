import { useState } from 'react'
import { getJson, sendJson } from '../api.js'
import { useAction, useLoad } from '../hooks.js'
import Message from '../shared/Message.jsx'
import Modal from '../shared/Modal.jsx'

const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n] ?? 'th'}`

// S4, C4: match ranked choices to template seats. The employee becomes the regular of that seat.
// Fix: only free seats are offered (a seat with another regular is never shown as an option),
// and only one match per day, because an employee works one slot a day.
export default function MatchDialog({ request, onMatched, onClose }) {
  const base = `/api/admin/review/week-requests/${request.id}`
  const choices = useLoad(() => getJson(base), [request.id])
  const action = useAction()
  const [selected, setSelected] = useState({})

  const freeSeats = (c) =>
    c.slots.filter((s) => !s.regularEmployeeName || s.regularEmployeeName === request.employeeName)

  const matchedDays = new Set((choices.data ?? []).filter((c) => c.matchedTemplateId).map((c) => c.dayName))

  async function match(choice) {
    const templateId = Number(selected[choice.choiceId] ?? freeSeats(choice)[0]?.templateId)
    const result = await action.run(
      () => sendJson(`${base}/match`, 'POST', { choiceId: choice.choiceId, templateId }),
      `${request.employeeName} is now the regular for ${choice.dayName} · ${choice.locationCode} · ${choice.positionTitle}. Weeks created from now on include it.`,
    )
    if (result) {
      choices.setData(result)
      onMatched?.()
    }
  }

  async function finish() {
    const result = await action.run(() => sendJson(`${base}/finish`, 'POST'))
    if (result) onClose()
  }

  const days = [...new Set((choices.data ?? []).map((c) => c.dayName))]

  return (
    <Modal
      wide
      title={`Review and match · ${request.employeeName}`}
      subtitle="Matching makes the employee the regular for a free template seat. It needs a valid qualification today (C4)."
      onClose={onClose}
    >
      <Message value={action.message} error={choices.error} />

      {days.map((day) => (
        <div key={day} className="match-day">
          <h4>
            {day}
            {matchedDays.has(day) && <span className="tag ok">matched</span>}
          </h4>
          {choices.data
            .filter((c) => c.dayName === day)
            .map((c) => {
              const free = freeSeats(c)
              let blocked = null
              if (c.matchedTemplateId) blocked = null
              else if (!c.qualified) blocked = 'Not qualified today'
              else if (free.length === 0) blocked = 'All seats taken'
              else if (matchedDays.has(day)) blocked = 'Already matched this day'

              return (
                <div key={c.choiceId} className={`match-row ${blocked ? 'blocked' : ''}`}>
                  <span className="rank">{ordinal(c.rank)}</span>
                  <span className="grow">
                    <strong>{c.locationCode}</strong> · {c.positionTitle}
                    <span className="muted small">
                      {' '}
                      · {free.length} of {c.slots.length} seat{c.slots.length === 1 ? '' : 's'} free
                    </span>
                  </span>

                  {c.matchedTemplateId ? (
                    <span className="tag ok">
                      Matched · seat {c.slots.find((s) => s.templateId === c.matchedTemplateId)?.seatNumber ?? '?'}
                    </span>
                  ) : blocked ? (
                    <span className="tag bad">{blocked}</span>
                  ) : (
                    <>
                      {free.length > 1 && (
                        <select
                          value={selected[c.choiceId] ?? free[0].templateId}
                          onChange={(e) => setSelected({ ...selected, [c.choiceId]: e.target.value })}
                        >
                          {free.map((s) => (
                            <option key={s.templateId} value={s.templateId}>
                              Seat {s.seatNumber}
                            </option>
                          ))}
                        </select>
                      )}
                      <button className="small-btn" disabled={action.busy} onClick={() => match(c)}>
                        Match{free.length === 1 ? ` seat ${free[0].seatNumber}` : ''}
                      </button>
                    </>
                  )}
                </div>
              )
            })}
        </div>
      ))}

      <div className="dialog-foot">
        <span className="muted small">Finishing removes the request from the inbox. Unmatched choices stay on record.</span>
        <span className="spacer" />
        <button disabled={action.busy} onClick={finish}>
          Finish review
        </button>
      </div>
    </Modal>
  )
}
