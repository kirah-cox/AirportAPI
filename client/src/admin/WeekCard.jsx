import { useEffect, useState } from 'react'
import { getJson, sendJson } from '../api.js'
import { addDays, daysBetween, dayHeader, fmtDateTime, fmtShort, weekLabel } from '../dates.js'
import { useAction } from '../hooks.js'
import EmployeePicker from '../shared/EmployeePicker.jsx'
import Message from '../shared/Message.jsx'
import { sentenceCase, shortName } from '../shared/names.js'
import SlotGrid from '../shared/SlotGrid.jsx'

// One week (S6-S9, AD4-AD7). Any slot can be changed, not only absences:
// a change is saved as an unpublished override, and "Publish changes" makes it visible (S9).
export default function WeekCard({ week, open, onToggle, onChanged }) {
  const monday = week.mondayDate
  const [schedule, setSchedule] = useState(null)
  const [publishedId, setPublishedId] = useState('') // '' = current state with unpublished edits
  const [picking, setPicking] = useState(null)
  const action = useAction() // publish
  const loader = useAction() // loading the grid, kept apart so the publish message stays

  async function load(version = publishedId) {
    const query = version ? `?publishedId=${version}` : ''
    const data = await loader.run(() => getJson(`/api/admin/weeks/${monday}/schedule${query}`))
    if (data) setSchedule(data)
  }

  useEffect(() => {
    if (open) load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, monday, week.lastPublishedAt, week.unpublishedChanges])

  function changeVersion(value) {
    setPublishedId(value)
    load(value)
  }

  async function publish() {
    const result = await action.run(
      () => sendJson(`/api/admin/weeks/${monday}/publish`, 'POST'),
      (p) =>
        p.kind === 'initial'
          ? `Week published (${p.changesPublished} slots). Employees can now see it.`
          : `Published ${p.changesPublished} change${p.changesPublished === 1 ? '' : 's'}. Affected employees see them marked as changed.`,
    )
    if (result) {
      setPublishedId('')
      onChanged()
    }
  }

  const s = schedule
  const published = week.status === 'published'
  const snapshot = Boolean(publishedId)

  let subtitle
  if (published) {
    subtitle = [
      s?.firstPublishedAt && `First published ${fmtShort(s.firstPublishedAt)}`,
      `last change published ${fmtShort(week.lastPublishedAt)}`,
      week.unpublishedChanges
        ? `${week.unpublishedChanges} edit${week.unpublishedChanges === 1 ? '' : 's'} not yet published`
        : 'no unpublished edits',
    ]
  } else {
    subtitle = [
      'Copied from the template',
      s && `${s.slots.length} slots`,
      s && `${s.unfilled} unfilled`,
      s?.absent ? `${s.absent} absent` : null,
      'employees cannot see this week yet',
    ]
  }

  const items = (s?.slots ?? []).map((slot) => ({ ...slot, day: daysBetween(monday, slot.workDate) }))
  const headers = [0, 1, 2, 3, 4, 5, 6].map((i) => dayHeader(addDays(monday, i)))

  function renderCell(slot) {
    const draft = published && slot.unpublished && !snapshot
    let cls = 'cell'
    let text = shortName(slot.employeeName)
    if (slot.unfilled) {
      cls += ' unfilled'
      text = snapshot ? 'Unfilled' : 'Unfilled · Assign'
    } else if (slot.employeeAbsent) {
      cls += ' absent'
      text = `${shortName(slot.employeeName)} absent${snapshot ? '' : ' · Replace'}`
    } else if (slot.source === 'override') cls += ' override'
    if (draft) cls += ' draft'

    const title =
      `${slot.employeeName ?? 'Unfilled'}` +
      (slot.replacedEmployeeName ? ` (replaced ${slot.replacedEmployeeName})` : '') +
      (draft ? ' · not yet published' : '')

    if (snapshot) return <span className={cls} title={title}>{text}</span>
    return (
      <button className={cls} title={title} onClick={() => setPicking(slot)}>
        {text}
      </button>
    )
  }

  function groupSummary(list) {
    const filled = list.filter((x) => !x.unfilled).length
    const overrides = list.filter((x) => x.source === 'override').length
    const absent = list.filter((x) => x.employeeAbsent).length
    return [
      `${filled} of ${list.length} filled`,
      overrides ? `${overrides} override${overrides === 1 ? '' : 's'}` : null,
      absent ? `${absent} absent` : null,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  return (
    <div className={`card week-card ${open ? 'open' : ''}`} id={`week-${monday}`}>
      <div className="row spread top">
        <div>
          <h3 className="week-title">
            Week of {weekLabel(monday)}{' '}
            <span className={`status-pill ${published ? 'published' : 'unpublished'}`}>
              {published ? 'Published' : 'Unpublished'}
            </span>
          </h3>
          <p className="muted small">{subtitle.filter(Boolean).join(' · ')}</p>
        </div>
        <div className="row">
          <button className="secondary" onClick={onToggle}>
            {open ? 'Close' : published ? 'Open' : 'Open and edit'}
          </button>
          {published ? (
            <button disabled={action.busy || week.unpublishedChanges === 0} onClick={publish}>
              Publish changes
            </button>
          ) : (
            <button disabled={action.busy} onClick={publish}>
              Publish week
            </button>
          )}
        </div>
      </div>
      <Message value={action.message ?? loader.message} />

      {open && s && (
        <>
          <div className="row spread week-tools">
            <div className="legend">
              <span className="legend-item">From template</span>
              <span className="legend-item override">Override</span>
              <span className="legend-item unfilled">Unfilled</span>
              <span className="legend-item absent">Absent</span>
              {published && <span className="legend-item draft">Not yet published</span>}
            </div>
            {s.publications.length > 0 && (
              <label className="inline small">
                Show
                <select value={publishedId} onChange={(e) => changeVersion(e.target.value)}>
                  <option value="">Current (with unpublished edits)</option>
                  {s.publications.map((p, i) => (
                    <option key={p.id} value={p.id}>
                      Version {i + 1} · {p.kind === 'initial' ? 'first publish' : 'changes'} · {fmtDateTime(p.publishedAt)}{' '}
                      · {p.adminName}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {snapshot && (
            <p className="msg info">
              Read-only: this is the week as employees saw it after that publish (T4). Choose “Current” to edit.
            </p>
          )}
          {!snapshot && (
            <p className="small muted">Click any slot to assign, replace or clear it. The template is not changed.</p>
          )}

          <SlotGrid items={items} dayHeaders={headers} renderCell={renderCell} summary={groupSummary} />
        </>
      )}

      {picking && (
        <EmployeePicker
          title={`${sentenceCase(picking.positionTitle)} · ${picking.locationCode} · seat ${picking.seatNumber}`}
          subtitle={`${picking.dayOfWeek} ${fmtShort(picking.workDate)} · only employees qualified that day, not absent and not already working are listed (C5)`}
          current={picking.employeeId ? { id: picking.employeeId, name: picking.employeeName } : null}
          emptyLabel="Unfilled"
          hint={picking.employeeAbsent ? `${picking.employeeName} is absent that day.` : null}
          loadOptions={() => getJson(`/api/admin/slots/${picking.datedSlotId}/replacements`)}
          onPick={async (employeeId) => {
            const updated = await sendJson(`/api/admin/slots/${picking.datedSlotId}/assignment`, 'PUT', { employeeId })
            setSchedule(updated)
            onChanged()
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  )
}
