import { useState } from 'react'
import { getJson, sendJson } from '../api.js'
import { fmtDate, neverExpires } from '../dates.js'
import { useAction, useLoad } from '../hooks.js'
import Message from '../shared/Message.jsx'
import MatchDialog from './MatchDialog.jsx'

const base = '/api/admin/review'

// AD1-AD3, M2: everything waiting for the admin, in three columns
export default function ReviewInbox({ onTemplateChanged }) {
  const certs = useLoad(() => getJson(`${base}/certifications`), [])
  const requests = useLoad(() => getJson(`${base}/week-requests`), [])
  const comments = useLoad(() => getJson(`${base}/comments`), [])
  const action = useAction()
  const [openRequest, setOpenRequest] = useState(null)

  const total = (certs.data?.length ?? 0) + (requests.data?.length ?? 0) + (comments.data?.length ?? 0)

  async function review(c, approve) {
    const result = await action.run(
      () => sendJson(`${base}/certifications/${c.id}/${approve ? 'approve' : 'reject'}`, 'POST'),
      (r) =>
        `${c.employeeName} · ${r.certificationName}: ${r.status}` +
        (r.status === 'approved'
          ? neverExpires(r.expirationDate) || !r.expirationDate
            ? ', never expires.'
            : `, expires ${fmtDate(r.expirationDate)}.`
          : '.'),
    )
    if (result) certs.reload()
  }

  async function markReviewed(c) {
    const result = await action.run(
      () => sendJson(`${base}/comments/${c.kind}/${c.id}/reviewed`, 'POST'),
      `Marked ${c.employeeName}'s ${c.kind === 'message' ? 'comment' : 'rejection'} as reviewed.`,
    )
    if (result) comments.setData(result)
  }

  return (
    <section id="review" className="page-section">
      <h2 className="section-title">Waiting for review</h2>
      <p className="muted">{total} items. They stay here until you mark them reviewed.</p>
      <Message value={action.message} />

      <div className="columns-3">
        <div className="card">
          <div className="card-head">
            <h3>Training certifications</h3>
            <span className="badge">{certs.data?.length ?? 0}</span>
          </div>
          <Message error={certs.error} />
          {certs.data?.length === 0 && <p className="muted small">Nothing to review.</p>}
          {certs.data?.map((c) => (
            <div key={c.id} className="item">
              <strong>{c.employeeName}</strong>
              <p>
                {c.certificationName} · issued {fmtDate(c.issueDate)}
              </p>
              <p className="small muted">
                {c.expirationIfApproved ? `Expires ${fmtDate(c.expirationIfApproved)} if approved` : 'Never expires'}
              </p>
              <p className="small muted doc">{c.documentReference}</p>
              <div className="row two">
                <button className="secondary" disabled={action.busy} onClick={() => review(c, false)}>
                  Reject
                </button>
                <button disabled={action.busy} onClick={() => review(c, true)}>
                  Approve
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Week requests</h3>
            <span className="badge">{requests.data?.length ?? 0}</span>
          </div>
          <Message error={requests.error} />
          {requests.data?.length === 0 && <p className="muted small">No pending requests.</p>}
          {requests.data?.map((r) => (
            <div key={r.id} className="item">
              <strong>{r.employeeName}</strong>
              <p>
                Submitted {fmtDate(r.requestDate)} · {r.daysSubmitted} day{r.daysSubmitted === 1 ? '' : 's'}
              </p>
              <button className="wide" onClick={() => setOpenRequest(r)}>
                Review and match
              </button>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="card-head">
            <h3>Comments and rejections</h3>
            <span className="badge">{comments.data?.length ?? 0}</span>
          </div>
          <Message error={comments.error} />
          {comments.data?.length === 0 && <p className="muted small">No new comments.</p>}
          {comments.data?.map((c) => (
            <div key={`${c.kind}-${c.id}`} className="item">
              <div className="row spread">
                <strong>{c.employeeName}</strong>
                <span className={`tag ${c.kind === 'message' ? 'blue' : 'warn'}`}>
                  {c.kind === 'message' ? 'Comment' : 'Rejected week'}
                </span>
              </div>
              <p>“{c.text || 'No comment given.'}”</p>
              <p className="small muted">{fmtDate(c.sentAt)}</p>
              <button className="secondary wide" disabled={action.busy} onClick={() => markReviewed(c)}>
                Mark reviewed
              </button>
            </div>
          ))}
        </div>
      </div>

      {openRequest && (
        <MatchDialog
          request={openRequest}
          onMatched={onTemplateChanged}
          onClose={() => {
            setOpenRequest(null)
            requests.reload()
          }}
        />
      )}
    </section>
  )
}
