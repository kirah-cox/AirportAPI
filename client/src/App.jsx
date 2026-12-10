import { useState } from 'react'
import SessionPicker from './SessionPicker'
import AbsencesPanel from './AbsencesPanel'
import CertificationsPanel from './CertificationsPanel'
import WeekRequestPanel from './WeekRequestPanel'
import MessagesPanel from './MessagesPanel'

export default function App() {
  const [person, setPerson] = useState(null)

  return (
    <main>
      <h1>Airport Scheduling</h1>
      <SessionPicker onSelect={setPerson} />

      {person && (
        <p>Signed in as {person.name} ({person.role}), id {person.id}</p>
      )}

      {person && person.role === 'employee' && (
        <div key={person.id}>
          <AbsencesPanel employeeId={person.id} />
          <CertificationsPanel employeeId={person.id} />
          <WeekRequestPanel employeeId={person.id} />
          <MessagesPanel employeeId={person.id} />
        </div>
      )}
    </main>
  )
}