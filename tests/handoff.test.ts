import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetDraft, restoreDraft, saveDraft, updateDraft } from '../src/lib/handoff'

describe('checkout draft lifetime', () => {
  let storage: Map<string, string>
  const key = 'report.return.v1'
  const minute = 60_000
  const read = () => restoreDraft<string>(s => typeof s === 'string')
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('window', globalThis)
    storage = new Map()
    vi.stubGlobal('sessionStorage', {
      setItem: (k: string, v: string) => storage.set(k, v),
      getItem: (k: string) => storage.get(k) ?? null,
      removeItem: (k: string) => storage.delete(k),
    })
  })
  afterEach(() => {
    forgetDraft()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('keeps edits and reloads inside the original two hours', () => {
    saveDraft('first')
    vi.advanceTimersByTime(90 * minute)
    expect(updateDraft('edited')).toBe(true)
    expect(read()).toBe('edited')
    vi.advanceTimersByTime(30 * minute - 1)
    expect(read()).toBe('edited')
    vi.advanceTimersByTime(1)
    expect(storage.has(key)).toBe(false)
    expect(updateDraft('late refresh')).toBe(false)
    expect(read()).toBeNull()
  })

  it('does not recreate a manually cleared draft', () => {
    saveDraft('test')
    forgetDraft()
    expect(updateDraft('refresh')).toBe(false)
    expect(storage.has(key)).toBe(false)
  })

  it('discards expired data even when a sleeping browser delayed its timer', () => {
    saveDraft('test')
    vi.setSystemTime(Date.now() + 121 * minute)
    expect(updateDraft('refresh')).toBe(false)
    expect(storage.has(key)).toBe(false)
  })

  it('lets a new checkout replace the previous deadline', () => {
    saveDraft('first')
    vi.advanceTimersByTime(119 * minute)
    saveDraft('second')
    vi.advanceTimersByTime(2 * minute)
    expect(read()).toBe('second')
    vi.advanceTimersByTime(118 * minute)
    expect(read()).toBeNull()
  })

  it('discards unreadable records, invalid dates and incompatible profiles', () => {
    for (const raw of [
      '{', JSON.stringify({ value: 'x', expires: String(Date.now() + minute) }),
      JSON.stringify({ value: 'x', expires: Date.now() + 121 * minute }),
      JSON.stringify({ value: {}, expires: Date.now() + minute }),
    ]) {
      storage.set(key, raw)
      expect(read()).toBeNull()
      expect(storage.has(key)).toBe(false)
    }
  })
})
