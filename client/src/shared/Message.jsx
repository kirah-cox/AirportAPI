// Green for success, red for an error. Pass either a { ok, text } value or a plain error string.
export default function Message({ value, error }) {
  if (error) return <p className="msg error">{error}</p>
  if (!value) return null
  return <p className={`msg ${value.ok ? 'ok' : 'error'}`}>{value.text}</p>
}
