import { useEffect, useState } from 'react'
import { getJson, sendJson } from './api'
import { fmtDateTime } from './dates'

const MAX_LENGTH = 1000 // same limit the API enforces

// M1: a comment to the admin. It shows in the admin's review inbox until marked reviewed.
export default function MessagesPanel({ employeeId }) {
  const [messages, setMessages] = useState([])
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    try {
      setMessages(await getJson(`/api/employees/${employeeId}/messages`))
    } catch (e) {
      setError(e.message)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeId])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSaving(true)
    try {
      await sendJson(`/api/employees/${employeeId}/messages`, 'POST', { body: body.trim() })
      setBody('')
      setNotice('Comment sent to the admin.')
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  // Newest first. Copy the array before sorting, because sort() changes the array it's called on.
  const newestFirst = [...messages].sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt))

  return (
    <form id="comments" className="card" onSubmit={handleSubmit}>
      <h3>Comment to admin</h3>
      <label>
        Message
        <textarea
          rows={5}
          maxLength={MAX_LENGTH}
          placeholder="Write a message…"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      <p className="small muted right">
        {body.length} / {MAX_LENGTH}
      </p>
      <button type="submit" className="wide" disabled={saving || !body.trim()}>
        {saving ? 'Sending…' : 'Send comment'}
      </button>

      {notice && <p className="msg ok">{notice}</p>}
      {error && <p className="msg error">{error}</p>}

      <h4>Your comments</h4>
      {newestFirst.length === 0 ? (
        <p className="small muted">No messages sent.</p>
      ) : (
        newestFirst.map((m) => (
          <div key={m.id} className="line top">
            <span>
              {m.body}
              <span className="muted small"> · {fmtDateTime(m.sentAt)}</span>
            </span>
            <span className={`tag ${m.isSeen ? 'ok' : ''}`}>{m.isSeen ? 'Reviewed' : 'Waiting'}</span>
          </div>
        ))
      )}
    </form>
  )
}
