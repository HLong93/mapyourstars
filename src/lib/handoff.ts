// Only retain a draft in the tab that starts checkout. The provider gets the
// product code only. This data is never used to decide whether to grant access.
const key = 'report.return.v1'
const ttl = 2 * 60 * 60 * 1000
let expiry: number | undefined

export function forgetDraft() {
  window.clearTimeout(expiry)
  try { sessionStorage.removeItem(key) } catch { /* Storage is disabled. */ }
}

export function saveDraft(value: unknown) {
  const expires = Date.now() + ttl
  sessionStorage.setItem(key, JSON.stringify({value, expires}))
  window.clearTimeout(expiry)
  expiry = window.setTimeout(forgetDraft, ttl)
}

export function restoreDraft<T>(valid: (value: T) => boolean): T | null {
  try {
    if (typeof window === 'undefined') return null
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const {value, expires} = JSON.parse(raw)
    if (expires > Date.now() && expires <= Date.now() + ttl && value && valid(value)) {
      window.clearTimeout(expiry)
      expiry = window.setTimeout(forgetDraft, expires - Date.now())
      return value
    }
  } catch { /* Corrupt or unavailable tab storage should not break the calculator. */ }
  forgetDraft()
  return null
}
