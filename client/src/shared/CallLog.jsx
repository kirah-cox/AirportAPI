import { useEffect, useState } from 'react'
import { clearLog, subscribeToLog } from '../api.js'

// Every request the app makes, one line each. Click a line for what was sent and what came back.
// The panel folds into a thin strip so it doesn't take space while using the app.
export default function CallLog() {
  const [entries, setEntries] = useState([])
  const [open, setOpen] = useState(true)
  useEffect(() => subscribeToLog(setEntries), [])

  if (!open)
    return (
      <aside className="call-log folded" onClick={() => setOpen(true)} title="Show backend calls">
        <span className="fold-label">Backend calls · {entries.length}</span>
      </aside>
    )

  return (
    <aside className="call-log">
      <div className="call-log-head">
        <h2>Backend calls</h2>
        <span className="spacer" />
        <button className="link light" onClick={clearLog}>
          Clear
        </button>
        <button className="link light" onClick={() => setOpen(false)} title="Hide">
          »
        </button>
      </div>
      {entries.length === 0 && <p className="muted">Calls appear here as you use the app.</p>}
      {entries.map((e) => (
        <details key={e.id} className="call">
          <summary title={`${e.method} ${e.path} · ${e.ms} ms`}>
            <span className={`method ${e.method}`}>{e.method}</span>
            <span className="path">{e.path.replace(/^\/api/, '')}</span>
            <span className={`status s${String(e.status)[0]}`}>{e.status}</span>
          </summary>
          <p className="muted">
            {e.path} · {e.ms} ms
          </p>
          {e.request && <pre>{JSON.stringify(e.request, null, 2)}</pre>}
          <pre>{typeof e.response === 'string' ? e.response : JSON.stringify(e.response, null, 2)}</pre>
        </details>
      ))}
    </aside>
  )
}
