/**
 * Minimal isomorphic HTML sanitizer for backend rich-text fields (product
 * `content`). Strips executable elements, inline event handlers and
 * `javascript:` URLs so the result is safe to bind with `v-html`.
 */
export function sanitizeHtml(input?: string | null): string {
  if (!input) return ''

  return input
    // Drop dangerous container elements together with their contents.
    .replace(/<\s*(script|style|iframe|object|embed|template|noscript|svg|math)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    // Self-closing / unclosed dangerous tags.
    .replace(/<\s*(script|style|iframe|object|embed|link|meta|base|form)\b[^>]*\/?>/gi, '')
    // Inline event handlers (`onclick="..."`, `onerror='...'`, `onload=foo`).
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // `javascript:` / `data:text/html` URLs in href/src attributes.
    .replace(
      /\b(href|src|xlink:href)\s*=\s*(?:"\s*(?:javascript|data:text\/html)[^"]*"|'\s*(?:javascript|data:text\/html)[^']*')/gi,
      '$1="#"',
    )
    // Strip inline style expressions that can execute in legacy engines.
    .replace(/\s+style\s*=\s*("[^"]*expression\([^"]*"|'[^']*expression\([^']*')/gi, '')
}
