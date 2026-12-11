import { useEffect, useState } from 'react'
import { getJson } from './api'

// A4, A5: no login. Pick a role, then a person with that role.
export default function SessionPicker({ onSelect }) {
  const [roles, setRoles] = useState([])
  const [role, setRole] = useState('')
  const [people, setPeople] = useState([])
  const [personId, setPersonId] = useState('')
  const [error, setError] = useState('')

  // Load the roles once, when the component first appears
  useEffect(() => {
    getJson('/api/session/roles').then(setRoles).catch((e) => setError(e.message))
  }, [])

  // Reload the people whenever the chosen role changes, and select the first one
  useEffect(() => {
    setPersonId('')
    onSelect(null)
    if (!role) {
      setPeople([])
      return
    }
    getJson(`/api/session/people?role=${role}`)
      .then((list) => {
        setPeople(list)
        if (list.length > 0) {
          setPersonId(String(list[0].id))
          onSelect(list[0])
        }
      })
      .catch((e) => setError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role])

  function choosePerson(value) {
    setPersonId(value)
    onSelect(people.find((p) => p.id === Number(value)) ?? null)
  }

  return (
    <div className="session-picker">
      <label>
        View as
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">choose a role…</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {r === 'admin' ? 'Administrator' : 'Employee'}
            </option>
          ))}
        </select>
      </label>

      {role && (
        <label>
          Person
          <select value={personId} onChange={(e) => choosePerson(e.target.value)}>
            {people.length === 0 && <option value="">nobody with this role</option>}
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} (#{p.id})
              </option>
            ))}
          </select>
        </label>
      )}

      {error && <p className="msg error">{error}</p>}
    </div>
  )
}
