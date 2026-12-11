import { useState } from 'react'
import { useLoad } from '../hooks.js'
import ReviewInbox from './ReviewInbox.jsx'
import TemplateSection from './TemplateSection.jsx'
import WeeksSection from './WeeksSection.jsx'
import { getJson } from '../api.js'

// The admin's single page: review inbox, weeks, template (same order as the mockup)
export default function AdminPage() {
  const weeks = useLoad(() => getJson('/api/admin/weeks'), [])
  const [openMonday, setOpenMonday] = useState(undefined)
  const [templateToken, setTemplateToken] = useState(0)

  async function weekCreated(monday) {
    await weeks.reload()
    setOpenMonday(monday)
    setTimeout(() => document.getElementById(`week-${monday}`)?.scrollIntoView({ behavior: 'smooth' }), 100)
  }

  return (
    <>
      <nav className="page-nav">
        <a href="#review">Review</a>
        <a href="#scheduling">Weeks</a>
        <a href="#template">Template</a>
      </nav>

      <ReviewInbox onTemplateChanged={() => setTemplateToken((t) => t + 1)} />

      <section id="scheduling" className="page-section">
        <h2 className="section-title">Scheduling</h2>
        <WeeksSection
          weeks={weeks.data}
          error={weeks.error}
          openMonday={openMonday}
          setOpenMonday={setOpenMonday}
          onChanged={weeks.reload}
        />
        <TemplateSection reloadToken={templateToken} onWeekCreated={weekCreated} />
      </section>
    </>
  )
}
