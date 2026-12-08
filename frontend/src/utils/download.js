// File downloads through the authenticated axios client (a plain link would not send the token)

// Saves a Blob under the given file name
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Revoke after the click has been handled
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

// With responseType "blob" an error body is a Blob too: turn it back into JSON, so
// getErrorKey() can read the error code. Returns the same error object.
export async function readBlobError(error) {
  const data = error?.response?.data
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    try {
      error.response.data = JSON.parse(await data.text())
    } catch {
      // Not JSON: the generic error text is used
    }
  }
  return error
}
