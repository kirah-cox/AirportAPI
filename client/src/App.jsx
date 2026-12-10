import { useState } from 'react'
import SessionPicker from './SessionPicker'
import AbsencesPanel from './AbsencesPanel'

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
        <AbsencesPanel key={person.id} employeeId={person.id} />
      )}
    </main>
  )
}