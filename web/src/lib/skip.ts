import { useSyncExternalStore } from 'react'
import { toDay } from './dates'

/** Reminders someone put off, remembered in this browser. */
const keys = { photos: 'photos-skipped-until', weight: 'weight-skipped-until', steps: 'steps-skipped-until' }
type Reminder = keyof typeof keys

/** @param day the first day it shows again, or nothing to show it right away */
export function skipUntil(reminder: Reminder, day?: string) {
  if (day) localStorage.setItem(keys[reminder], day)
  else localStorage.removeItem(keys[reminder])
  // Browsers only tell the other tabs
  window.dispatchEvent(new StorageEvent('storage', { key: keys[reminder] }))
}

function onSkip(changed: () => void) {
  window.addEventListener('storage', changed)
  return () => window.removeEventListener('storage', changed)
}

export function useSkipped(reminder: Reminder) {
  const until = useSyncExternalStore(onSkip, () => localStorage.getItem(keys[reminder]) ?? '')
  return toDay(new Date()) < until
}
