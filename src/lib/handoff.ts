// Only retain a draft in the tab that starts checkout. The provider gets the
// product code only. This data is never used to decide whether to grant access.
const key = 'report.return.v1'
const ttl = 2 * 60 * 60 * 1000
let expiry: number | undefined

export function forgetDraft() {
  window.clearTimeout(expiry)
  try { sessionStorage.removeItem(key) } catch { /* Storage is disabled. */ }
}

function scheduleExpiry(expires: number) {
  window.clearTimeout(expiry)
  expiry = window.setTimeout(checkExpiry, Math.max(0, expires - Date.now()))
}

function readDraft(): { value: unknown; expires: number } | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const { value, expires } = JSON.parse(raw)
    const now = Date.now()
    if (Number.isFinite(expires) && expires > now && expires <= now + ttl && value) {
      return { value, expires }
    }
  } catch { /* Corrupt or unavailable tab storage should not break the calculator. */ }
  forgetDraft()
  return null
}

// A page parked in the back/forward cache can wake up after its timer, or
// after another page in this tab has started a new checkout.
function checkExpiry() {
  const draft = readDraft()
  if (draft) scheduleExpiry(draft.expires)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pageshow', checkExpiry)
  window.addEventListener('focus', checkExpiry)
}

// Only an explicit checkout starts a new two-hour window.
export function saveDraft(value: unknown) {
  const expires = Date.now() + ttl
  sessionStorage.setItem(key, JSON.stringify({ value, expires }))
  scheduleExpiry(expires)
}

export function updateDraft(value: unknown) {
  const draft = readDraft()
  if (!draft) return false
  sessionStorage.setItem(key, JSON.stringify({ value, expires: draft.expires }))
  return true
}

export function restoreDraft<T>(valid: (value: T) => boolean): T | null {
  if (typeof window === 'undefined') return null
  const draft = readDraft()
  if (!draft) return null
  const value = draft.value as T
  try {
    if (valid(value)) {
      scheduleExpiry(draft.expires)
      return value
    }
  } catch { /* An old draft may have a different shape. */ }
  forgetDraft()
  return null
}
