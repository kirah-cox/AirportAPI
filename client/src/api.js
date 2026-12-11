

const useMock = import.meta.env.VITE_USE_MOCK === 'true'

async function request(path, options) {
if (useMock) return mockRequest(path, options)


  const response = await fetch(path, options)
  if (!response.ok) {
    const error = new Error((await response.text()) || `Request failed (${response.status})`)
    error.status = response.status   // so callers can tell a 404 from a 400
    throw error
  }
  return response.status === 204 ? null : response.json()
}

export const getJson = (path) => request(path)

export const sendJson = (path, method, body) =>
  request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  export const sendForm = (path, method, formData) =>
  request(path, { method, body: formData })

  