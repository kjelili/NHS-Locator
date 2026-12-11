import { describe, expect, it } from 'vitest';
import { compactHours, escapeHtml, generateTownPages, renderSitemap, SERVICES, selectFor, placesNear } from './townPages';
import { TOWNS } from '../data/towns';
import type { SnapshotElement } from '../services/healthSnapshot';

const newcastle = TOWNS.find((t) => t.slug === 'newcastle-upon-tyne')!;
const el = (id: number, dLat: number, tags: Record<string, string>): SnapshotElement =>
  ({ type: 'node', id, lat: newcastle.lat + dLat, lon: newcastle.lon, tags });

const pharmacies = [
  el(1, 0.001, { amenity: 'pharmacy', name: 'Late Chemist', opening_hours: 'Mo-Fr 09:00-22:00; Su 10:00-16:00' }),
  el(2, 0.002, { amenity: 'pharmacy', name: 'Early Chemist', opening_hours: 'Mo-Fr 09:00-17:30' }),
  el(3, 0.003, { amenity: 'pharmacy', name: 'Eight Chemist', opening_hours: 'Mo-Sa 08:00-20:00' }),
  el(4, 0.004, { amenity: 'pharmacy', name: 'No Hours <b>Chemist</b>' }),
  el(5, 0.005, { amenity: 'pharmacy', name: 'Sunday Chemist', opening_hours: 'Mo-Sa 09:00-18:00; Su 11:00-15:00' }),
  el(6, 0.006, { amenity: 'pharmacy' }), // unnamed: dropped
  el(7, 0.5, { amenity: 'pharmacy', name: 'Far Chemist', opening_hours: '24/7' }), // ~55 km away
];
const svc = (slug: string) => SERVICES.find((s) => s.slug === slug)!;

describe('town pages', () => {
  it('keeps named places within the radius', () => {
    const names = placesNear(pharmacies, newcastle).map((p) => p.name);
    expect(names).toEqual(['Late Chemist', 'Early Chemist', 'Eight Chemist', 'No Hours <b>Chemist</b>', 'Sunday Chemist']);
  });
  it('open late = until 8pm or later, latest first', () => {
    const late = selectFor(placesNear(pharmacies, newcastle), svc('pharmacies-open-late')).map((p) => p.name);
    expect(late).toEqual(['Late Chemist', 'Eight Chemist']);
  });
  it('open Sunday needs published Sunday hours', () => {
    const sun = selectFor(placesNear(pharmacies, newcastle), svc('pharmacies-open-sunday')).map((p) => p.name);
    expect(sun).toEqual(['Late Chemist', 'Sunday Chemist']);
  });
  it('compacts weekly hours', () => {
    expect(compactHours('Mo-Fr 08:00-20:00; Sa 09:00-17:00')).toBe('Mon–Fri 08:00–20:00 · Sat 09:00–17:00 · Sun closed');
    expect(compactHours('24/7')).toBe('Open 24 hours, every day');
    expect(compactHours(undefined)).toBeNull();
  });
  it('only publishes pages with enough results, and escapes names', () => {
    const pages = generateTownPages(pharmacies, '2026-12-11T20:06:09Z');
    const paths = pages.map((p) => p.path);
    expect(paths).toContain('/pharmacies/newcastle-upon-tyne');
    expect(paths).not.toContain('/pharmacies-open-late/newcastle-upon-tyne'); // only 2
    expect(paths).toContain('/towns');
    const html = pages.find((p) => p.path === '/pharmacies/newcastle-upon-tyne')!.html;
    expect(html).toContain('No Hours &lt;b&gt;Chemist&lt;/b&gt;');
    expect(html).not.toContain('<b>Chemist</b>');
    expect(html).toContain('<link rel="canonical" href="https://www.mycarelocator.com/pharmacies/newcastle-upon-tyne">');
  });
  it('writes a sitemap', () => {
    const xml = renderSitemap(['/welcome', '/towns'], '2026-12-11T20:06:09Z');
    expect(xml).toContain('<loc>https://www.mycarelocator.com/towns</loc><lastmod>2026-12-11</lastmod>');
  });
  it('escapes HTML', () => {
    expect(escapeHtml(`a<b>"&'`)).toBe('a&lt;b&gt;&quot;&amp;&#39;');
  });
});
