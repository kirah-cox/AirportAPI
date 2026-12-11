import { useEffect, useState } from 'react'
import { getJson, sendForm } from './api'

const MAX_FILE_BYTES = 5 * 1024 * 1024 // same limit the API enforces

// Match these words to your Constants/Statuses.cs. Anything unrecognized shows as pending.
function statusText(c) {
  if (c.status === 'approved')
    return c.expirationDate ? `Approved, expires ${c.expirationDate}` : 'Approved'
  if (c.status === 'rejected') return 'Rejected'
  return 'Pending review'
}

export default function CertificationsPanel({ employeeId }) {
  const [types, setTypes] = useState([])
  const [certs, setCerts] = useState([])
  const [certificationId, setCertificationId] = useState('')
  const [issueDate, setIssueDate] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, in local time

  async function load() {
    try {
      setCerts(await getJson(`/api/employees/${employeeId}/certifications`))
    } catch (e) {
      setError(e.message)
    }
  }

  // The dropdown options only need loading once
  useEffect(() => {
    getJson('/api/certifications').then(setTypes).catch((e) => setError(e.message))
  }, [])

  useEffect(() => {
    load()
  }, [employeeId])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (file.size > MAX_FILE_BYTES) {
      setError('File must be 5 MB or smaller.')
      return
    }

    const form = event.currentTarget // grab it now; it isn't available after an await
    const formData = new FormData()
    formData.append('certificationId', certificationId)
    formData.append('issueDate', issueDate)
    formData.append('file', file)

    setSaving(true)
    try {
      await sendForm(`/api/employees/${employeeId}/certifications`, 'POST', formData)
      form.reset() // clears the file box, which React can't control
      setCertificationId('')
      setIssueDate('')
      setFile(null)
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section>
      <h2>Certifications</h2>

      {certs.length === 0 ? (
        <p>No certifications submitted.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Certification</th>
              <th>Issued</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {certs.map((c) => (
              <tr key={c.id}>
                <td>{c.certificationName}</td>
                <td>{c.issueDate}</td>
                <td>{statusText(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h3>Submit a certification</h3>
      <form onSubmit={handleSubmit}>
        <label>
          Type{' '}
          <select value={certificationId} onChange={(e) => setCertificationId(e.target.value)} required>
            <option value="">choose…</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </label>{' '}
        <label>
          Issued{' '}
          <input type="date" max={today} value={issueDate} onChange={(e) => setIssueDate(e.target.value)} required />
        </label>{' '}
        <label>
          Document{' '}
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            onChange={(e) => setFile(e.target.files[0] ?? null)}
            required
          />
        </label>{' '}
        <button type="submit" disabled={saving || !certificationId || !issueDate || !file}>
          {saving ? 'Uploading…' : 'Submit certification'}
        </button>
      </form>

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
    </section>
  )
}