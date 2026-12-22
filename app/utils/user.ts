import type { AccountProfile } from '~/data/account'
import { toEnglishDigits } from '~/utils/format'

/** «نام نام‌خانوادگی» from the profile, or `''` when neither part is set. */
export function profileFullName(
  profile: Pick<AccountProfile, 'firstName' | 'lastName'>,
): string {
  return [profile.firstName, profile.lastName]
    .map(part => part.trim())
    .filter(Boolean)
    .join(' ')
}

/** Real display name of the signed-in user (full name, then nickname). */
export function profileDisplayName(
  profile: Pick<AccountProfile, 'firstName' | 'lastName' | 'nickname'>,
): string {
  return profileFullName(profile) || profile.nickname.trim()
}

/** Digits-only mobile number (Persian digits normalised to ASCII). */
export function normalizeMobileDigits(value?: string | null): string {
  return toEnglishDigits(String(value ?? '')).replace(/\D/g, '')
}
