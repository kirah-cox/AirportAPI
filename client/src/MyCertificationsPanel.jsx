import { useEffect, useState } from 'react'
import { getJson } from './api'
import { daysBetween, fmtDate, neverExpires, today } from './dates'

const SOON_DAYS = 30

// Status of one certification row, for the table and the summary counts
function statusOf(c) {
  if (c.status === 'pending') return { key: 'pending', label: 'Waiting for review', cls: 'blue' }
  if (c.status === 'rejected') return { key: 'rejected', label: 'Rejected', cls: 'bad' }
  if (!c.expirationDate || neverExpires(c.expirationDate)) return { key: 'valid', label: 'Never expires', cls: 'ok' }

  const left = daysBetween(today(), c.expirationDate)
  if (left < 0) return { key: 'expired', label: `Expired ${-left} day${left === -1 ? '' : 's'} ago`, cls: 'bad', left }
  if (left <= SOON_DAYS) return { key: 'soon', label: `Expires in ${left} day${left === 1 ? '' : 's'}`, cls: 'warn', left }
  return { key: 'valid', label: `Valid · ${left} days left`, cls: 'ok', left }
}

const order = { expired: 0, soon: 1, pending: 2, valid: 3, rejected: 4 }

// C1, C2, E2: every certification the employee has, with its expiration status
export default function MyCertificationsPanel({ employeeId, reloadToken }) {
  const [certs, setCerts] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getJson(`/api/employees/${employeeId}/certifications`)
      .then(setCerts)
      .catch((e) => setError(e.message))
  }, [employeeId, reloadToken])

  const rows = (certs ?? [])
    .map((c) => ({ ...c, s: statusOf(c) }))
    .sort((a, b) => order[a.s.key] - order[b.s.key] || (a.s.left ?? 1e9) - (b.s.left ?? 1e9))

  const count = (key) => rows.filter((r) => r.s.key === key).length

  return (
    <section id="certifications" className="card page-section">
      <div className="row spread top">
        <div>
          <h2 className="card-title">My certifications</h2>
          <p className="muted small">
            Positions need valid certifications on the day you work. “Expires soon” means within {SOON_DAYS} days.
          </p>
        </div>
        <div className="row wrap-tags">
          <span className="tag ok">{count('valid')} valid</span>
          <span className="tag warn">{count('soon')} expiring soon</span>
          <span className="tag bad">{count('expired')} expired</span>
          <span className="tag blue">{count('pending')} waiting for review</span>
        </div>
      </div>

      {error && <p className="msg error">{error}</p>}
      {certs?.length === 0 && <p className="muted">No certifications yet. Submit one below.</p>}

      {rows.length > 0 && (
        <table className="list">
          <thead>
            <tr>
              <th>Certification</th>
              <th>Issued</th>
              <th>Expires</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className={c.s.key}>
                <td>{c.certificationName}</td>
                <td>{fmtDate(c.issueDate)}</td>
                <td>
                  {c.status !== 'approved'
                    ? '—'
                    : !c.expirationDate || neverExpires(c.expirationDate)
                      ? 'Never'
                      : fmtDate(c.expirationDate)}
                </td>
                <td>
                  <span className={`tag ${c.s.cls}`}>{c.s.label}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
