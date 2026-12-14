import { createContext, useContext, useEffect, useState } from 'react'
import { useAuth } from './AuthContext'

// How many products can be compared side by side
export const MAX_COMPARE = 10

const CompareContext = createContext(null)

// localStorage key of the comparison list; no key for a guest or while the session is checked
function getStorageKey(user, isLoading) {
  if (isLoading || !user) return null
  return `compare:${user.id}`
}

// Keeps only non-empty strings, without duplicates, at most MAX_COMPARE (in the order added)
function sanitizeIds(value) {
  if (!Array.isArray(value)) return []
  const unique = [...new Set(value.filter((id) => typeof id === 'string' && id !== ''))]
  return unique.slice(0, MAX_COMPARE)
}

// Reads the list from localStorage; returns an empty list if anything is wrong
function loadCompare(storageKey) {
  if (!storageKey) return []
  try {
    const saved = localStorage.getItem(storageKey)
    if (!saved) return []
    return sanitizeIds(JSON.parse(saved))
  } catch {
    return []
  }
}

export function CompareProvider({ children }) {
  const { user, isLoading } = useAuth()
  const storageKey = getStorageKey(user, isLoading)

  // The key and the ids live TOGETHER, so the list always knows whose it is
  const [compare, setCompare] = useState(() => ({
    key: storageKey,
    ids: loadCompare(storageKey),
  }))

  // The user changed (login, logout, another account): swap the list during render,
  // before any effect can save the old list under the new key
  if (compare.key !== storageKey) {
    setCompare({ key: storageKey, ids: loadCompare(storageKey) })
  }

  // Save the list under ITS owner's key; a guest list is never saved
  useEffect(() => {
    if (!compare.key) return
    try {
      localStorage.setItem(compare.key, JSON.stringify(compare.ids))
    } catch {
      // Storage is unavailable (e.g. private mode): the list just is not persisted
    }
  }, [compare])

  // Changes the ids only when the list has an owner; does nothing for a guest
  function updateIds(change) {
    setCompare((prev) => (prev.key ? { ...prev, ids: change(prev.ids) } : prev))
  }

  // Until the list is swapped to the current owner's list, show an empty one
  const ids = compare.key === storageKey ? compare.ids : []

  function isInCompare(id) {
    return ids.includes(id)
  }

  // Adds the id to the end or removes it if it is already there.
  // Returns false when the list is full and the product was not added.
  function toggle(id) {
    updateIds((prevIds) => {
      if (prevIds.includes(id)) return prevIds.filter((item) => item !== id)
      // sanitizeIds drops everything after MAX_COMPARE, so an extra id is never added
      return sanitizeIds([...prevIds, id])
    })
    return isInCompare(id) || ids.length < MAX_COMPARE
  }

  function remove(id) {
    updateIds((prevIds) => (prevIds.includes(id) ? prevIds.filter((item) => item !== id) : prevIds))
  }

  function clear() {
    updateIds(() => [])
  }

  const value = { ids, count: ids.length, isInCompare, toggle, remove, clear }

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
}

// The hook lives next to the provider so everything about the comparison is in one file
// eslint-disable-next-line react-refresh/only-export-components
export function useCompare() {
  const context = useContext(CompareContext)
  if (!context) {
    throw new Error('useCompare must be used inside <CompareProvider>')
  }
  return context
}
