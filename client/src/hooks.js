import { useCallback, useEffect, useState } from 'react'

// Loads data on mount and whenever deps change. A 404 can be treated as "nothing yet".
export function useLoad(loader, deps, { notFoundAsNull = false } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true })

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }))
    try {
      const data = await loader()
      setState({ data, error: null, loading: false })
      return data
    } catch (e) {
      if (notFoundAsNull && e.status === 404) setState({ data: null, error: null, loading: false })
      else setState({ data: null, error: e.message, loading: false })
      return null
    }
  }, deps)

  useEffect(() => {
    reload()
  }, [reload])

  return { ...state, setData: (data) => setState((s) => ({ ...s, data })), reload }
}

// Runs a button action and keeps its success or error message.
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  async function run(action, success) {
    setBusy(true)
    setMessage(null)
    try {
      const result = await action()
      if (success) setMessage({ ok: true, text: typeof success === 'function' ? success(result) : success })
      return result ?? true
    } catch (e) {
      setMessage({ ok: false, text: e.message })
      return undefined
    } finally {
      setBusy(false)
    }
  }

  return { busy, message, run, clear: () => setMessage(null) }
}
