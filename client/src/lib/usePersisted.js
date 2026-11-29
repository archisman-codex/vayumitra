import { useEffect, useState } from 'react'

/** State mirrored to localStorage; works without it when storage is blocked. */
export function usePersisted(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage can be unavailable (private mode); the choice then lasts one visit.
    }
  }, [key, value])
  return [value, setValue]
}
