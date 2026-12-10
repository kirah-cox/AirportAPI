import { useEffect, useState } from 'react'
import { getJson } from './api'

export default function SessionPicker({ onSelect }) {
  const [roles, setRoles] = useState([])
  const [role, setRole] = useState('')
  const [people, setPeople] = useState([])
  const [error, setError] = useState('')

  // Load the roles once, when the component first appears
  useEffect(() => {
    getJson('/api/session/roles').then(setRoles).catch((e) => setError(e.message))
  }, [])

  // Reload the people whenever the chosen role changes
  useEffect(() => {
    if (!role) {
      setPeople([])
      return
    }
    getJson(`/api/session/people?role=${role}`).then(setPeople).catch((e) => setError(e.message))
  }, [role])

  return (
    <div>
      <label>
        I am a{' '}
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">choose a role…</option>
          {roles.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
      </label>

      {role && (
        <label key={role}>
          {' '}named{' '}
          <select
            defaultValue=""
            onChange={(e) => onSelect(people.find((p) => p.id === Number(e.target.value)))}
          >
            <option value="" disabled>choose a person…</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
      )}

      {error && <p style={{ color: 'crimson' }}>{error}</p>}
    </div>
  )
}