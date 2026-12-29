import type {BirthInput, DeltaMinutes} from '../engine/types'
import type {BirthdayFocus} from '../engine/advancedAstro'
import type {CompanionProfile} from '../components/PlaceDossier'
import {localToUtc} from '../engine/timezone'
import {restoreDraft} from './handoff'

export type EditionDraft = {
  birthInput: BirthInput
  activePresetId: string | null
  companions: CompanionProfile[]
  preferEarlierDst: boolean
  birthdayYear: number
  birthdayFocus: BirthdayFocus
  deltaMinutes: DeltaMinutes
  profile: number
}

export function validBirth(input: BirthInput) {
  try {
    if (!input.city?.trim() || !input.tz || !Number.isFinite(input.lat) || !Number.isFinite(input.lon) ||
        Math.abs(input.lat!) > 90 || Math.abs(input.lon!) > 180) return false
    return Number.isFinite(localToUtc(input.birthDate, input.birthTime, input.tz).utcDate.getTime())
  } catch { return false }
}

export function loadEdition() {
  if (typeof window === 'undefined' || location.hash || location.pathname !== '/' ||
    (location.search && !new URLSearchParams(location.search).has('waffo'))) return null
  return restoreDraft<EditionDraft>(d =>
    validBirth(d.birthInput) && Array.isArray(d.companions) && d.companions.length <= 5 &&
    d.companions.every(c => typeof c.label === 'string' && typeof c.id === 'string' && validBirth(c.birthInput)) &&
    (d.activePresetId === null || typeof d.activePresetId === 'string') &&
    typeof d.preferEarlierDst === 'boolean' && Number.isInteger(d.birthdayYear) && d.birthdayYear > 1899 && d.birthdayYear < 2200 &&
    ['overall','love','career','abundance','peace'].includes(d.birthdayFocus) &&
    [0,5,15,30,'unknown'].includes(d.deltaMinutes) && Number.isInteger(d.profile) && d.profile >= 0 && d.profile <= d.companions.length)
}
