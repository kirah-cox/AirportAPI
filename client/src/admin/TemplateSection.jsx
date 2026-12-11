import { useState } from 'react'
import { getJson, sendJson } from '../api.js'
import { isMonday, nextMonday, today, weekLabel } from '../dates.js'
import { useAction, useLoad } from '../hooks.js'
import EmployeePicker from '../shared/EmployeePicker.jsx'
import Message from '../shared/Message.jsx'
import { sentenceCase, shortName } from '../shared/names.js'
import SlotGrid from '../shared/SlotGrid.jsx'

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// S1, S2, AD6: the regulars by weekday. Any slot can be edited at any time (C4 is checked by the API).
// Changes only affect weeks created afterwards (T1).
export default function TemplateSection({ reloadToken, onWeekCreated }) {
  const template = useLoad(() => getJson('/api/admin/template'), [reloadToken])
  const action = useAction()
  const [monday, setMonday] = useState(nextMonday())
  const [picking, setPicking] = useState(null)

  const slots = template.data ?? []
  const items = slots.map((t) => ({ ...t, day: t.dayOfWeekId - 1 }))

  async function createWeek() {
    const week = await action.run(
      () => sendJson('/api/admin/weeks', 'POST', { mondayDate: monday }),
      (w) =>
        `Week of ${weekLabel(w.mondayDate)} created: ${w.slots} slots, ${w.unfilled} unfilled (no regular, or the regular is not qualified that day). It is unpublished.`,
    )
    if (week) onWeekCreated(week.mondayDate)
  }

  // Employees qualified for the position today. Falls back to everyone if the lookup endpoint isn't there.
  async function loadOptions(slot) {
    let people
    try {
      people = await getJson(`/api/lookups/qualified-employees?positionId=${slot.positionId}&date=${today()}`)
    } catch (e) {
      if (e.status !== 404) throw e
      people = await getJson('/api/session/people?role=employee')
    }
    if (!Array.isArray(people)) throw new Error('Unexpected answer from the API (expected a list of employees).')
    return people.map((p) => {
      const other = slots.find(
        (t) => t.dayOfWeekId === slot.dayOfWeekId && t.regularEmployeeId === p.id && t.templateId !== slot.templateId,
      )
      return other
        ? { ...p, disabled: true, note: `regular for ${other.locationCode} ${other.positionTitle}` }
        : p
    })
  }

  async function setRegular(slot, employeeId) {
    const updated = await sendJson(`/api/admin/template/${slot.templateId}/regular`, 'PUT', { employeeId })
    template.setData(slots.map((t) => (t.templateId === updated.templateId ? updated : t)))
  }

  return (
    <section id="template" className="card page-section">
      <div className="row spread top">
        <div>
          <h2 className="card-title">Template</h2>
          <p className="muted small">
            Regulars by weekday. Click any slot to change its regular. Changes apply only to weeks created afterward.
          </p>
        </div>
        <div className="create-week">
          <label>
            Week starting (Monday)
            <input type="date" value={monday} onChange={(e) => setMonday(e.target.value)} />
          </label>
          <button disabled={action.busy || !isMonday(monday)} onClick={createWeek}>
            Create week from template
          </button>
        </div>
      </div>
      {!isMonday(monday) && <p className="small error-text">Pick a Monday.</p>}
      <Message value={action.message} error={template.error} />

      {template.data && (
        <SlotGrid
          items={items}
          dayHeaders={days}
          summary={(list) => {
            const empty = list.filter((s) => !s.regularEmployeeName).length
            return `${list.length} slots · ${empty ? `${empty} without a regular` : 'all have regulars'}`
          }}
          renderCell={(t) => (
            <button
              className={`cell ${t.regularEmployeeName ? '' : 'unfilled'}`}
              title={t.regularEmployeeName ?? 'No regular'}
              onClick={() => setPicking(t)}
            >
              {t.regularEmployeeName ? shortName(t.regularEmployeeName) : 'No regular'}
            </button>
          )}
        />
      )}

      {picking && (
        <EmployeePicker
          title={`${sentenceCase(picking.positionTitle)} · ${picking.locationCode} · seat ${picking.seatNumber}`}
          subtitle={`Every ${picking.dayName} · employees qualified today (C4); one regular slot per day`}
          current={picking.regularEmployeeId ? { id: picking.regularEmployeeId, name: picking.regularEmployeeName } : null}
          emptyLabel="No regular"
          loadOptions={() => loadOptions(picking)}
          onPick={(employeeId) => setRegular(picking, employeeId)}
          onClose={() => setPicking(null)}
        />
      )}
    </section>
  )
}
