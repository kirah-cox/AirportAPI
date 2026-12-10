import { useEffect, useState } from 'react'
import { getJson, sendJson } from './api'

const MAX_LENGTH = 1000 // same limit the API enforces

export default function MessagesPanel({ employeeId }) {
  const [messages, setMessages] = useState([])
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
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
  }, [employeeId])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await sendJson(`/api/employees/${employeeId}/messages`, 'POST', { body: body.trim() })
      setBody('')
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
    <section>
      <h2>Message to admin</h2>

      <form onSubmit={handleSubmit}>
        <textarea
          rows={4}
          cols={50}
          maxLength={MAX_LENGTH}
          placeholder="Write a message…"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div>{body.length} / {MAX_LENGTH}</div>
        <button type="submit" disabled={saving || !body.trim()}>
          {saving ? 'Sending…' : 'Send message'}
        </button>
      </form>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}

      <h3>Sent messages</h3>
      {newestFirst.length === 0 ? (
        <p>No messages sent.</p>
      ) : (
        <ul>
          {newestFirst.map((m) => (
            <li key={m.id}>
              {new Date(m.sentAt).toLocaleString()} — {m.body}
              {m.isSeen && ' (seen by admin)'}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}