/**
 * Privacy-friendly usage statistics via Vercel Web Analytics: no cookies,
 * no personal data. Only runs in production builds deployed on Vercel.
 * Search events carry the service type only, never a postcode or location.
 * (Custom events are recorded on Vercel Pro; page views on every plan.)
 */
import { inject, track } from '@vercel/analytics';

const enabled = import.meta.env.PROD && import.meta.env.VITE_DISABLE_ANALYTICS !== 'true';

export function startAnalytics(): void {
  if (enabled) inject({ mode: 'production' });
}

/** Only these values are ever sent, so free text can't leak into analytics. */
const ALLOWED = /^[a-z_]{2,40}$/;

export function searchEventData(services: string[]): { services: string } | null {
  const clean = [...new Set(services.map((s) => s.toLowerCase()))].filter((s) => ALLOWED.test(s)).sort();
  return clean.length ? { services: clean.join(',').slice(0, 255) } : null;
}

export function trackSearch(services: string[]): void {
  if (!enabled) return;
  const data = searchEventData(services);
  if (data) track('Search', data);
}
