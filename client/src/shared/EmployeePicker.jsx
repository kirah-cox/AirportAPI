import { useEffect, useState } from 'react'
import { useAction } from '../hooks.js'
import Message from './Message.jsx'
import Modal from './Modal.jsx'

// Pick who takes a slot. loadOptions returns [{ id, name, note?, disabled? }].
// onPick(employeeId or null) does the API call; an error stays in the dialog.
export default function EmployeePicker({ title, subtitle, current, emptyLabel, hint, loadOptions, onPick, onClose }) {
  const [options, setOptions] = useState(null)
  const [filter, setFilter] = useState('')
  const action = useAction()

  useEffect(() => {
    action.run(async () => {
      const list = await loadOptions()
      if (!Array.isArray(list)) throw new Error('Unexpected answer from the API (expected a list of employees).')
      setOptions(list)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function pick(id) {
    const ok = await action.run(() => onPick(id))
    if (ok) onClose()
  }

  const shown = (options ?? []).filter((o) => o.name.toLowerCase().includes(filter.toLowerCase()))

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      <p className="small">
        Currently: <strong>{current?.name ?? emptyLabel}</strong>
      </p>
      {hint && <p className="small muted">{hint}</p>}
      <Message value={action.message?.ok ? null : action.message} />

      {options && options.length > 6 && (
        <input className="search" placeholder="Filter by name…" value={filter} onChange={(e) => setFilter(e.target.value)} />
      )}
      {options === null && !action.message && <p className="muted small">Loading…</p>}
      {options?.length === 0 && <p className="muted small">Nobody is qualified and free for this slot.</p>}

      <div className="option-list">
        {shown.map((o) => (
          <button
            key={o.id}
            className="option"
            disabled={action.busy || o.disabled || o.id === current?.id}
            onClick={() => pick(o.id)}
          >
            <span>{o.name}</span>
            {(o.note || o.id === current?.id) && <span className="muted small">{o.id === current?.id ? 'current' : o.note}</span>}
          </button>
        ))}
      </div>

      <div className="dialog-foot">
        {current && (
          <button className="secondary danger" disabled={action.busy} onClick={() => pick(null)}>
            {emptyLabel === 'No regular' ? 'Remove regular' : 'Leave unfilled'}
          </button>
        )}
        <span className="spacer" />
        <button className="secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  )
}
