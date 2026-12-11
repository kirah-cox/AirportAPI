import { useEffect, useState } from 'react'
import { getJson, sendForm } from './api'

const ALLOWED = ['.pdf', '.png', '.jpg', '.jpeg'] // same types the API accepts
const MAX_PATH = 500 // document_reference is varchar(500)

// E2: submit a training certification. No upload: the employee gives the document's file path.
// An admin approves it (AD1), which sets the expiration date.
export default function CertificationsPanel({ employeeId, onSubmitted }) {
  const [types, setTypes] = useState([])
  const [certificationId, setCertificationId] = useState('')
  const [issueDate, setIssueDate] = useState('')
  const [documentPath, setDocumentPath] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)

  const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD, in local time

  // The dropdown options only need loading once
  useEffect(() => {
    getJson('/api/certifications').then(setTypes).catch((e) => setError(e.message))
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')

    const path = documentPath.trim()
    if (!ALLOWED.some((ext) => path.toLowerCase().endsWith(ext))) {
      setError('The file path must end in .pdf, .png, .jpg or .jpeg.')
      return
    }

    // Still sent as a form, so the same endpoint can accept a real upload later
    const formData = new FormData()
    formData.append('certificationId', certificationId)
    formData.append('issueDate', issueDate)
    formData.append('documentPath', path)

    setSaving(true)
    try {
      await sendForm(`/api/employees/${employeeId}/certifications`, 'POST', formData)
      setCertificationId('')
      setIssueDate('')
      setDocumentPath('')
      setNotice('Submitted. It is pending until an admin reviews it.')
      onSubmitted?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h3>Submit a training certification</h3>
      <label>
        Certification
        <select value={certificationId} onChange={(e) => setCertificationId(e.target.value)} required>
          <option value="">choose…</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Issue date
        <input type="date" max={today} value={issueDate} onChange={(e) => setIssueDate(e.target.value)} required />
      </label>
      <label>
        Document file path
        <input
          type="text"
          maxLength={MAX_PATH}
          placeholder="C:\Certificates\evacuation_safety.pdf"
          value={documentPath}
          onChange={(e) => setDocumentPath(e.target.value)}
          required
        />
      </label>
      <p className="small muted">PDF, PNG or JPG. The expiration date is set when an admin approves.</p>
      <button type="submit" className="wide" disabled={saving || !certificationId || !issueDate || !documentPath.trim()}>
        {saving ? 'Submitting…' : 'Submit for review'}
      </button>

      {notice && <p className="msg ok">{notice}</p>}
      {error && <p className="msg error">{error}</p>}
    </form>
  )
}
