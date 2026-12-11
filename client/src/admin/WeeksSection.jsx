import { useEffect, useState } from 'react'
import { addDays, mondayOf, today } from '../dates.js'
import Message from '../shared/Message.jsx'
import WeekCard from './WeekCard.jsx'

// AD4, AD5: every week created from the template, published or not.
export default function WeeksSection({ weeks, error, openMonday, setOpenMonday, onChanged }) {
  const [showPast, setShowPast] = useState(false)
  const lastWeek = addDays(mondayOf(today()), -7)

  const past = (weeks ?? []).filter((w) => w.mondayDate < lastWeek)
  const shown = (weeks ?? []).filter((w) => showPast || w.mondayDate >= lastWeek)

  // Open this week by default, otherwise the first one listed
  useEffect(() => {
    if (openMonday !== undefined || !weeks?.length) return
    const current = weeks.find((w) => w.mondayDate === mondayOf(today()))
    setOpenMonday((current ?? shown[0])?.mondayDate ?? null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weeks])

  return (
    <div id="weeks">
      <Message error={error} />
      {weeks?.length === 0 && (
        <div className="card muted">No weeks yet. Create one from the template below.</div>
      )}
      {past.length > 0 && (
        <button className="link" onClick={() => setShowPast(!showPast)}>
          {showPast ? 'Hide earlier weeks' : `Show ${past.length} earlier week${past.length === 1 ? '' : 's'}`}
        </button>
      )}
      {shown.map((w) => (
        <WeekCard
          key={w.mondayDate}
          week={w}
          open={openMonday === w.mondayDate}
          onToggle={() => setOpenMonday(openMonday === w.mondayDate ? null : w.mondayDate)}
          onChanged={onChanged}
        />
      ))}
    </div>
  )
}
