// GET request of one block of an admin page, in the style of the other data pages:
// the request key holds the path, the params, a retry counter and the UI language
// (names come localized), and a stale answer is ignored.
//
// The last answer stays available while newer params load (`isRefreshing`), so a
// table does not flash a skeleton on every sort click. `isLoading` is true only
// before the first answer. `path = null` turns the request off.
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import api from '../api'
import { getErrorKey, isForbidden } from '../utils/apiErrors'
import { isLanguageReload, makeRequestKey } from '../utils/requestKey'

const EMPTY = { key: null, data: null, error: null, forbidden: false }

function useAdminRequest(path, params, fallbackErrorKey = 'errors.generic') {
  const { i18n } = useTranslation()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(EMPTY)
  const requestKey = path ? makeRequestKey([path, params ?? {}, attempt], i18n.language) : null

  useEffect(() => {
    if (!requestKey) return undefined
    const controller = new AbortController()
    let cancelled = false
    const [requestPath, requestParams] = JSON.parse(requestKey)

    api
      .get(requestPath, { params: requestParams, signal: controller.signal })
      .then((response) => {
        if (cancelled) return
        setResult({ key: requestKey, data: response.data, error: null, forbidden: false })
      })
      .catch((error) => {
        if (cancelled) return
        setResult((previous) => ({
          key: requestKey,
          data: previous.data,
          error: getErrorKey(error, fallbackErrorKey),
          forbidden: isForbidden(error),
        }))
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [requestKey, fallbackErrorKey])

  const isCurrent = requestKey !== null && result.key === requestKey
  return {
    data: requestKey ? result.data : null,
    // An error belongs to the current request only
    error: isCurrent ? result.error : null,
    forbidden: result.forbidden,
    isLoading: requestKey !== null && result.data === null && !isCurrent,
    // Older data on screen while the new params load (a language switch does not count)
    isRefreshing:
      requestKey !== null &&
      !isCurrent &&
      result.data !== null &&
      !isLanguageReload(result.key, requestKey),
    retry: () => setAttempt((count) => count + 1),
  }
}

export default useAdminRequest
