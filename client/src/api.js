// Same helpers the panels already used (getJson, sendJson, sendForm), plus:
// - every call is recorded for the "Backend calls" sidebar
// - the chosen person is sent as X-Role / X-Employee-Id headers (P2, admin endpoints check them)

let session = null
let log = []
let nextId = 1
const listeners = new Set()

export function setSession(person) {
  session = person
}

export function subscribeToLog(listener) {
  listeners.add(listener)
  listener(log)
  return () => listeners.delete(listener)
}

export function clearLog() {
  log = []
  listeners.forEach((l) => l(log))
}

function record(entry) {
  log = [entry, ...log].slice(0, 50)
  listeners.forEach((l) => l(log))
}

// FormData can't be shown as JSON, so list its fields (files by name)
function describeBody(body) {
  if (!(body instanceof FormData)) return body ?? null
  return Object.fromEntries(
    [...body.entries()].map(([k, v]) => [k, v instanceof File ? `(file) ${v.name}` : v]),
  )
}

// ASP.NET answers with plain text (our services) or a ProblemDetails object (model binding)
function errorText(status, data) {
  if (typeof data === 'string' && data) return data
  if (data?.errors) return Object.values(data.errors).flat().join(' ')
  return data?.title ?? `Request failed (${status})`
}

async function request(method, path, body) {
  const isForm = body instanceof FormData
  const headers = {}
  if (session) {
    headers['X-Role'] = session.role
    headers['X-Employee-Id'] = String(session.id)
  }
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  const started = performance.now()
  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  })

  const isHtml = (response.headers.get('content-type') ?? '').includes('text/html')
  const text = await response.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }

  record({
    id: nextId++,
    method,
    path,
    status: response.status,
    ms: Math.round(performance.now() - started),
    request: describeBody(body),
    response: isHtml ? '(an HTML page, not data: this endpoint does not exist in the running API)' : data,
  })

  // The ASP.NET app answers unknown URLs with index.html (MapFallbackToFile), even under /api.
  // That page is not data: treat it as "endpoint not found" instead of handing HTML to the caller.
  if (response.ok && isHtml) {
    const error = new Error(`The API has no endpoint ${method} ${path.split('?')[0]}. Rebuild/restart the backend.`)
    error.status = 404
    throw error
  }

  if (!response.ok) {
    const error = new Error(errorText(response.status, data))
    error.status = response.status // so callers can tell a 404 from a 400
    throw error
  }
  return data
}

export const getJson = (path) => request('GET', path)

export const sendJson = (path, method, body) => request(method, path, body)

export const sendForm = (path, method, formData) => request(method, path, formData)
