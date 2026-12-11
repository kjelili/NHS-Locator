/**
 * Build step: write static town pages and the sitemap into dist/.
 * Run after `vite build` (see "build" in package.json):
 *   vite-node scripts/town-pages.ts
 * Reads the snapshot from public/health-data/. If there's no snapshot it
 * writes the sitemap for the app pages only, so a build never fails here.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWNS } from '../src/data/towns';
import { tilesForRadius, type SnapshotElement } from '../src/services/healthSnapshot';
import { generateTownPages, renderSitemap } from '../src/seo/townPages';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'public', 'health-data');
const dist = join(root, 'dist');
const APP_PATHS = ['/welcome', '/privacy', '/terms'];

if (!existsSync(dist)) {
  console.error('town-pages: dist/ not found; run vite build first');
  process.exit(1);
}

let generatedAt = new Date().toISOString();
let pagePaths: string[] = [];
const indexFile = join(dataDir, 'index.json');

if (existsSync(indexFile)) {
  const index = JSON.parse(readFileSync(indexFile, 'utf8')) as {
    generated_at: string; tile_lat: number; tile_lon: number; tiles: string[];
  };
  generatedAt = index.generated_at;
  const available = new Set(index.tiles);
  const keys = new Set<string>();
  for (const t of TOWNS) {
    for (const k of tilesForRadius(t.lat, t.lon, (t.radiusKm ?? 5) + 1, index.tile_lat, index.tile_lon)) {
      if (available.has(k)) keys.add(k);
    }
  }
  const elements: SnapshotElement[] = [];
  for (const k of keys) {
    elements.push(...(JSON.parse(readFileSync(join(dataDir, 'tiles', `${k}.json`), 'utf8')) as { elements: SnapshotElement[] }).elements);
  }
  const pages = generateTownPages(elements, generatedAt);
  for (const page of pages) {
    const file = join(dist, `${page.path.slice(1)}.html`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, page.html);
  }
  pagePaths = pages.map((p) => p.path);
  console.log(`town-pages: wrote ${pages.length} pages from ${keys.size} tiles (snapshot ${generatedAt})`);
} else {
  console.warn('town-pages: no health-data snapshot; skipping town pages');
}

writeFileSync(join(dist, 'sitemap.xml'), renderSitemap([...APP_PATHS, ...pagePaths], generatedAt));
console.log(`town-pages: sitemap has ${APP_PATHS.length + pagePaths.length} URLs`);
