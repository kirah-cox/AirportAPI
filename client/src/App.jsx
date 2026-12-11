import { useState } from 'react'
import { setSession } from './api'
import SessionPicker from './SessionPicker'
import AdminPage from './admin/AdminPage'
import MySchedulePanel from './MySchedulePanel'
import WeekRequestPanel from './WeekRequestPanel'
import CertificationsPanel from './CertificationsPanel'
import MyCertificationsPanel from './MyCertificationsPanel'
import AbsencesPanel from './AbsencesPanel'
import MessagesPanel from './MessagesPanel'
import CallLog from './shared/CallLog'
import './App.css'

export default function App() {
  const [person, setPerson] = useState(null)
  const [certToken, setCertToken] = useState(0) // bumps after a submission so the table reloads

  function select(p) {
    setSession(p) // every request now carries X-Role / X-Employee-Id
    setPerson(p)
  }

  return (
    <div className="layout">
      <div className="main-col">
        <header className="top-bar">
          <div className="brand">
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"
              />
            </svg>
            <span>Crew Scheduler</span>
          </div>
          <SessionPicker onSelect={select} />
        </header>

        <main>
          {!person && (
            <div className="card empty-state">
              <h2>Choose who you are</h2>
              <p className="muted">Pick a role and a person at the top right. There is no login (A4, A5).</p>
            </div>
          )}

          {person?.role === 'admin' && <AdminPage key={person.id} />}

          {person?.role === 'employee' && (
            <div key={person.id}>
              <nav className="page-nav">
                <a href="#my-schedule">My schedule</a>
                <a href="#week-request">Week request</a>
                <a href="#certifications">Certifications</a>
                <a href="#absences">Absences</a>
                <a href="#comments">Comments</a>
              </nav>
              <h1 className="greeting">Hello, {person.name.split(' ')[0]}</h1>
              <MySchedulePanel employeeId={person.id} />
              <MyCertificationsPanel employeeId={person.id} reloadToken={certToken} />
              <WeekRequestPanel employeeId={person.id} />
              <section className="columns-3 page-section">
                <CertificationsPanel employeeId={person.id} onSubmitted={() => setCertToken((t) => t + 1)} />
                <AbsencesPanel employeeId={person.id} />
                <MessagesPanel employeeId={person.id} />
              </section>
            </div>
          )}
        </main>
      </div>
      <CallLog />
    </div>
  )
}
