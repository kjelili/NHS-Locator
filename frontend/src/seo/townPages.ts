/**
 * Static, search-engine-friendly pages per town and service
 * (e.g. /pharmacies-open-late/newcastle-upon-tyne), built from the daily
 * health-data snapshot by scripts/town-pages.ts. Pure functions only, so
 * they're unit-tested and share the app's classifier and hours logic.
 */
import { TOWNS, type Town } from '../data/towns';
import { mapOSMTypeToFacilityType, splitDefibrillators } from '../services/realData';
import type { SnapshotElement } from '../services/healthSnapshot';
import type { FacilityType } from '../types/facility';
import { isOpenOnDayAt, opensOnDay, weeklyHours, type DayIndex } from '../utils/openingHours';

export const SITE = 'https://www.mycarelocator.com';
/** Fewer results than this and we don't publish a page (thin pages help nobody). */
export const MIN_RESULTS = 3;
export const MAX_RESULTS = 40;
const DEFAULT_RADIUS_KM = 5;

export interface Place {
  name: string;
  type: FacilityType;
  lat: number;
  lon: number;
  distanceKm: number;
  address?: string;
  phone?: string;
  website?: string;
  hoursRaw?: string;
  extra?: string;
}

export interface ServicePage {
  slug: string;
  /** Plural noun for titles, e.g. "Pharmacies" */
  title: string;
  /** Lower-case phrase used in sentences, e.g. "pharmacies" */
  phrase: string;
  intro: (town: string) => string;
  match: (p: Place) => boolean;
  sort?: (a: Place, b: Place) => number;
}

const ALL_DAYS: DayIndex[] = [0, 1, 2, 3, 4, 5, 6];
const LATE = 20 * 60 - 1; // open at 7:59pm = open until 8pm or later

/** Latest closing time (minutes) across the week; -1 when hours unknown. */
function latestClose(raw?: string): number {
  const week = weeklyHours(raw);
  if (!week) return -1;
  let latest = -1;
  for (const d of Object.values(week)) {
    if (!d || d.is_closed) continue;
    if (d.is_24_hours) return 24 * 60;
    const [h, m] = (d.close_time ?? '00:00').split(':').map(Number);
    let mins = h * 60 + m;
    if (mins < 6 * 60) mins += 24 * 60; // closes after midnight
    latest = Math.max(latest, mins);
  }
  return latest;
}

export const SERVICES: ServicePage[] = [
  {
    slug: 'pharmacies',
    title: 'Pharmacies',
    phrase: 'pharmacies',
    intro: (t) => `Pharmacies near ${t} centre, with opening hours and phone numbers where they're published. In England, many pharmacies can treat common conditions such as sore throats, earache and UTIs without a GP appointment through Pharmacy First.`,
    match: (p) => p.type === 'pharmacy',
  },
  {
    slug: 'pharmacies-open-late',
    title: 'Pharmacies open late',
    phrase: 'pharmacies open late',
    intro: (t) => `Pharmacies near ${t} centre that are open until 8pm or later on at least one day, latest closing first. Hours change, especially on bank holidays, so phone ahead.`,
    match: (p) => p.type === 'pharmacy' && ALL_DAYS.some((d) => isOpenOnDayAt(p.hoursRaw, d, LATE) === true),
    sort: (a, b) => latestClose(b.hoursRaw) - latestClose(a.hoursRaw) || a.distanceKm - b.distanceKm,
  },
  {
    slug: 'pharmacies-open-sunday',
    title: 'Pharmacies open on Sunday',
    phrase: 'pharmacies open on Sunday',
    intro: (t) => `Pharmacies near ${t} centre with published Sunday opening hours. Hours change, especially on bank holidays, so phone ahead.`,
    match: (p) => p.type === 'pharmacy' && opensOnDay(p.hoursRaw, 6) === true,
  },
  {
    slug: 'gp-surgeries',
    title: 'GP surgeries',
    phrase: 'GP surgeries',
    intro: (t) => `GP surgeries near ${t} centre. You can usually register with a GP whose practice area covers your address; the surgery can tell you if you're inside it.`,
    match: (p) => p.type === 'gp_surgery',
  },
  {
    slug: 'dentists',
    title: 'Dentists',
    phrase: 'dentists',
    intro: (t) => `Dental practices near ${t} centre. Not every practice is taking new NHS patients, so check with the practice or on nhs.uk. For urgent dental pain, call NHS 111.`,
    match: (p) => p.type === 'dental',
  },
  {
    slug: 'opticians',
    title: 'Opticians',
    phrase: 'opticians',
    intro: (t) => `Opticians near ${t} centre. NHS-funded sight tests are free for some people, including children, over-60s and people on certain benefits.`,
    match: (p) => p.type === 'optician',
  },
  {
    slug: 'hospitals',
    title: 'Hospitals',
    phrase: 'hospitals',
    intro: (t) => `Hospitals near ${t}. Not every hospital has an A&E department. In a life-threatening emergency call 999; for urgent problems that aren't life-threatening, call NHS 111.`,
    match: (p) => p.type === 'hospital' || p.type === 'a_and_e',
  },
  {
    slug: 'defibrillators',
    title: 'Public defibrillators',
    phrase: 'public defibrillators',
    intro: (t) => `Defibrillators (AEDs) near ${t} centre, mapped by OpenStreetMap volunteers. If someone has collapsed and isn't breathing normally, call 999 first: the call handler will direct you to the nearest defibrillator and give you any cabinet code.`,
    match: (p) => p.type === 'defibrillator',
  },
];

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** Snapshot elements within the town's radius, as places. Unnamed services are dropped. */
export function placesNear(elements: SnapshotElement[], town: Town): Place[] {
  const radius = town.radiusKm ?? DEFAULT_RADIUS_KM;
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const el of splitDefibrillators(elements)) {
    const tags = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat === undefined || lon === undefined) continue;
    const d = distanceKm(town.lat, town.lon, lat, lon);
    if (d > radius) continue;
    const type = mapOSMTypeToFacilityType(tags);
    const where = tags['defibrillator:location'];
    const name = type === 'defibrillator'
      ? (tags.name || (where && where.length <= 80 ? `Defibrillator: ${where}` : 'Public defibrillator'))
      : (tags.name || tags.brand);
    if (!name) continue;
    const key = `${type}|${name.toLowerCase()}|${lat.toFixed(4)}|${lon.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
    const address = [street, tags['addr:suburb'] || tags['addr:town'] || tags['addr:city'], tags['addr:postcode']]
      .filter(Boolean).join(', ') || undefined;
    out.push({
      name, type, lat, lon,
      distanceKm: Math.round(d * 10) / 10,
      address,
      phone: tags.phone || tags['contact:phone'],
      website: tags.website || tags['contact:website'],
      hoursRaw: tags.opening_hours,
      extra: type === 'defibrillator'
        ? [tags.access === 'yes' || tags.access === 'public' ? 'Public access' : tags.access ? 'Restricted access' : '',
           tags.indoor === 'yes' ? 'Indoors' : tags.indoor === 'no' ? 'Outdoors' : ''].filter(Boolean).join(' · ') || undefined
        : undefined,
    });
  }
  return out.sort((a, b) => a.distanceKm - b.distanceKm);
}

export function selectFor(places: Place[], service: ServicePage): Place[] {
  const matched = places.filter(service.match);
  if (service.sort) matched.sort(service.sort);
  return matched.slice(0, MAX_RESULTS);
}

const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** "Mon–Fri 08:00–20:00 · Sat 09:00–17:00 · Sun closed", or null when unknown. */
export function compactHours(raw?: string): string | null {
  const week = weeklyHours(raw);
  if (!week) return null;
  const days = Object.values(week).map((d) => (d ? (d.is_closed ? 'closed' : d.display) : 'closed'));
  if (days.every((d) => d === 'Open 24 hours')) return 'Open 24 hours, every day';
  const parts: string[] = [];
  let start = 0;
  for (let i = 1; i <= 7; i++) {
    if (i === 7 || days[i] !== days[start]) {
      const label = i - 1 === start ? SHORT_DAYS[start] : `${SHORT_DAYS[start]}–${SHORT_DAYS[i - 1]}`;
      parts.push(`${label} ${days[start]}`);
      start = i;
    }
  }
  return parts.join(' · ');
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const safeHttpUrl = (u?: string) => (u && /^https?:\/\//i.test(u) ? u : undefined);

const STYLE = `
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1e293b;background:#EFFAF7;line-height:1.5}
a{color:#0E7C6B}header,main,footer{max-width:820px;margin:0 auto;padding:16px}
header{display:flex;justify-content:space-between;align-items:center;gap:12px}
.brand{display:flex;align-items:center;gap:8px;font-weight:700;color:#0B4F46;text-decoration:none;font-size:18px}
.brand img{width:32px;height:32px;border-radius:8px}.brand span{font-weight:400}
.cta{display:inline-block;background:#0E7C6B;color:#fff;text-decoration:none;font-weight:600;padding:10px 16px;border-radius:12px}
h1{color:#0B4F46;font-size:28px;line-height:1.2;margin:8px 0}
.note{background:#fff;border:1px solid #cbd5e1;border-radius:12px;padding:12px 14px;font-size:14px}
.urgent{background:#fef2f2;border-color:#fecaca;color:#7f1d1d}
ol{list-style:none;padding:0;margin:16px 0}li{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:14px 16px;margin-bottom:10px}
li h2{font-size:17px;margin:0 0 4px;color:#0f172a}.meta{font-size:14px;color:#475569;margin:2px 0}
.links{margin-top:24px;font-size:14px}.links a{display:inline-block;margin:0 10px 6px 0}
footer{font-size:13px;color:#64748b;border-top:1px solid #cbd5e1;margin-top:24px}
`;

function layout(title: string, description: string, path: string, body: string): string {
  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${SITE}${path}">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<meta name="theme-color" content="#0E7C6B">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:type" content="website">
<style>${STYLE}</style>
<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};</script>
<script defer src="/_vercel/insights/script.js"></script>
</head>
<body>
<header>
<a class="brand" href="/"><img src="/logo.svg" alt="" width="32" height="32"><span>My</span>CareLocator</a>
<a class="cta" href="/welcome">Search by postcode</a>
</header>
<main>
${body}
</main>
<footer>
<p>MyCareLocator is an independent service, not affiliated with the NHS. It isn't medical advice: in an emergency call 999, and for urgent advice call NHS 111.</p>
<p>Data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL). <a href="/towns">All towns</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p>
</footer>
</body>
</html>
`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });
}

export function renderServicePage(
  town: Town, service: ServicePage, places: Place[], generatedAt: string, siblings: ServicePage[]
): string {
  const path = `/${service.slug}/${town.slug}`;
  const title = `${service.title} in ${town.name} | MyCareLocator`;
  const description = `${places.length} ${service.phrase} near ${town.name} centre, with addresses, opening hours and phone numbers. Updated ${formatDate(generatedAt)}.`;
  const items = places.map((p) => {
    const hours = compactHours(p.hoursRaw);
    const tel = p.phone ? `<a href="tel:${escapeHtml(p.phone.replace(/[^\d+]/g, ''))}">${escapeHtml(p.phone)}</a>` : '';
    const site = safeHttpUrl(p.website);
    const maps = `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`;
    return `<li>
<h2>${escapeHtml(p.name)}</h2>
${p.address ? `<p class="meta">${escapeHtml(p.address)}</p>` : ''}
<p class="meta">${p.distanceKm} km from the centre${p.extra ? ` · ${escapeHtml(p.extra)}` : ''}</p>
<p class="meta">${hours ? `Hours: ${escapeHtml(hours)}` : 'Hours not listed: phone ahead'}</p>
<p class="meta">${[tel, site ? `<a href="${escapeHtml(site)}" rel="nofollow noopener">Website</a>` : '', `<a href="${maps}" rel="nofollow noopener">Map</a>`].filter(Boolean).join(' · ')}</p>
</li>`;
  }).join('\n');
  const urgent = service.slug === 'defibrillators' || service.slug === 'hospitals'
    ? `<p class="note urgent"><strong>Emergency?</strong> Call <a href="tel:999">999</a> now.</p>` : '';
  const others = siblings.filter((s) => s.slug !== service.slug)
    .map((s) => `<a href="/${s.slug}/${town.slug}">${escapeHtml(s.title)} in ${escapeHtml(town.name)}</a>`).join('\n');
  const body = `<h1>${escapeHtml(service.title)} in ${escapeHtml(town.name)}</h1>
<p>${escapeHtml(service.intro(town.name))}</p>
${urgent}
<p class="note">Showing ${places.length} ${escapeHtml(service.phrase)}. Data updated ${escapeHtml(formatDate(generatedAt))}; details can change, so check with the provider before you go. <a href="/welcome">Search near your own postcode</a> for live results.</p>
<ol>
${items}
</ol>
<nav class="links" aria-label="More in ${escapeHtml(town.name)}">
<p><strong>More in ${escapeHtml(town.name)}</strong></p>
${others}
</nav>`;
  return layout(title, description, path, body);
}

export function renderTownsIndex(available: Map<string, ServicePage[]>): string {
  const nations: Town['nation'][] = ['England', 'Scotland', 'Wales', 'Northern Ireland'];
  const sections = nations.map((nation) => {
    const rows = TOWNS.filter((t) => t.nation === nation && available.get(t.slug)?.length)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((t) => `<li><h2>${escapeHtml(t.name)}</h2><p class="meta">${available.get(t.slug)!
        .map((s) => `<a href="/${s.slug}/${t.slug}">${escapeHtml(s.title)}</a>`).join(' · ')}</p></li>`)
      .join('\n');
    return rows ? `<section><h2>${nation}</h2><ol>${rows}</ol></section>` : '';
  }).join('\n');
  return layout(
    'Health services by town | MyCareLocator',
    'Find pharmacies, late-night and Sunday pharmacies, GP surgeries, dentists, opticians, hospitals and defibrillators in towns and cities across the UK.',
    '/towns',
    `<h1>Health services by town</h1>
<p>Pharmacies, GP surgeries, dentists and more in towns and cities across the UK. For results around your own address, <a href="/welcome">search by postcode</a>.</p>
${sections}`
  );
}

export interface GeneratedPage { path: string; html: string }

/** Every page to write, plus the URL list for the sitemap. */
export function generateTownPages(elements: SnapshotElement[], generatedAt: string): GeneratedPage[] {
  const pages: GeneratedPage[] = [];
  const available = new Map<string, ServicePage[]>();
  const perTown = TOWNS.map((town) => {
    const places = placesNear(elements, town);
    const lists = SERVICES.map((s) => ({ service: s, places: selectFor(places, s) }))
      .filter((x) => x.places.length >= MIN_RESULTS);
    available.set(town.slug, lists.map((x) => x.service));
    return { town, lists };
  });
  for (const { town, lists } of perTown) {
    const siblings = lists.map((x) => x.service);
    for (const { service, places } of lists) {
      pages.push({ path: `/${service.slug}/${town.slug}`, html: renderServicePage(town, service, places, generatedAt, siblings) });
    }
  }
  pages.push({ path: '/towns', html: renderTownsIndex(available) });
  return pages;
}

export function renderSitemap(paths: string[], lastmod: string): string {
  const day = lastmod.slice(0, 10);
  const urls = paths.map((p) => `  <url><loc>${SITE}${p}</loc><lastmod>${day}</lastmod></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}
