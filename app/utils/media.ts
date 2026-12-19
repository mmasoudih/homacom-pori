/**
 * Resolve a backend media field for an `<img>` / link.
 *
 * Since the 2026-12-16 contract every media field is an absolute
 * `…/api/files/{uuid}` proxy URL. Legacy relative paths (`/storage/…`,
 * `uploads/…`) are no longer served and arrive as `null`; never prefix or
 * rewrite them — use the returned URL exactly as-is.
 */
export function resolveMediaUrl(path: string | null | undefined, _apiBase?: string): string {
  if (!path) return ''
  const value = path.trim()
  if (!value) return ''
  if (/^(https?:)?\/\//.test(value) || value.startsWith('data:')) return value
  return ''
}
