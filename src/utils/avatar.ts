/**
 * Derives a deterministic two-tone gradient from an email, used as an avatar background.
 * Ported from the hash formula in the Vue2 client's Avatar component (fixed at full saturation).
 */
export function avatarColor(email: string): string {
  const hash = [...email].reduce((acc, c) => acc + 43 * c.charCodeAt(0), 0)
  const h1 = hash % 360
  const l1 = 85 + (hash % 11)
  const hash2 = hash + 60
  const h2 = hash2 % 360
  const l2 = 85 + (hash2 % 11)
  return `linear-gradient(45deg, hsl(${h1}, 100%, ${l1}%), hsl(${h2}, 100%, ${l2}%))`
}

/** Derives up to two initials from an email address for display in the avatar. */
export function userInitials(email: string | null): string {
  if (!email) return '?'
  const name = email.split('@')[0] ?? ''
  const parts = name.split(/[.\-_]/)
  const a = parts[0]?.[0] ?? ''
  const b = parts[1]?.[0] ?? ''
  if (a && b) return (a + b).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}
