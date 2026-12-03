import { describe, it, expect } from 'vitest'
import { userInitials } from '../../src/utils/avatar'

describe('userInitials', () => {
  it('returns "?" for null', () => {
    expect(userInitials(null)).toBe('?')
  })

  it('returns initials from dot-separated name parts', () => {
    expect(userInitials('albert.einstein@example.com')).toBe('AE')
  })

  it('returns initials from underscore-separated name parts', () => {
    expect(userInitials('nikola_tesla@example.com')).toBe('NT')
  })

  it('returns initials from hyphen-separated name parts', () => {
    expect(userInitials('nikola-tesla@example.com')).toBe('NT')
  })

  it('returns first two characters when name has no separator', () => {
    expect(userInitials('albert@example.com')).toBe('AL')
  })
})
