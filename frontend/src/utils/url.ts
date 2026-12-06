/**
 * Normalise an external URL from third-party data (OSM, scraped pages) for use
 * in an href. Adds https:// to bare domains ("www.example.co.uk") and rejects
 * anything that isn't http(s) — e.g. `javascript:` URLs.
 */
export function safeExternalUrl(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/+/, '')}`;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch {
    return undefined;
  }
}
