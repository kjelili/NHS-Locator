# MyCareLocator

Find health services near a UK postcode: pharmacies, GP surgeries, dentists, hospitals, walk-in centres, urgent care, opticians and mental health services. Each result shows whether it is open now, its opening hours, phone number and directions.

**Live site:** [www.mycarelocator.com](https://www.mycarelocator.com)

> MyCareLocator is an independent service. It is not part of, run by or endorsed by the NHS; it helps people find NHS and other care services near them. In an emergency call **999**; for urgent advice call **111** or use [111.nhs.uk](https://111.nhs.uk).

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?logo=typescript)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)
![Tailwind](https://img.shields.io/badge/Tailwind-3.4-38B2AC?logo=tailwind-css)

## Features

- **Postcode-first search.** Enter a postcode (or use your current location), pick one or more of 8 service types, then **Find Services Near Me**.
- **Open now, in UK time.** Opening hours are read from the facility's listing; anything the app can't read is shown as unknown, never guessed.
- **Phone numbers** from the NHS register and, when a Google key is set, Google Places. Results with no known number get a **Find number** button.
- **List and map views** (the map needs a Google Maps key; without one, a simple list-style fallback is shown).
- **Facility details** with real opening hours, directions, website and sharing/printing.
- **Favourites, recent visits, notes and side-by-side compare**, stored in the browser.
- **Pharmacy First checker.** Pick a condition and age to see whether a pharmacy in England can treat it without a GP appointment (the 7 core conditions plus the 6 prescribing-pharmacy conditions added in October 2026). Rules live in `frontend/src/data/pharmacyFirst.ts`, with source and date; review them when NHS England changes the service.
- **A&E alternatives.** An A&E search shows a 999 card first, plus a one-tap switch to urgent treatment centres, minor injuries units and walk-in centres, with NHS 111 guidance.
- **NHS dentists.** Dentist searches link to the NHS website's availability check. Showing which practices are taking new NHS patients needs NHS England's Directory of Healthcare Services API (planned).
- **Symptom checker and health tips** that signpost to the right service. They are not medical advice.
- **Emergency banner** with 999 and NHS 111 on every page.
- **Installable** as a web app (service worker and manifest).

## Where the data comes from

The live site needs no backend.

**Facility search** uses a daily snapshot of UK health locations, built from the OpenStreetMap UK extract by `.github/workflows/health-data.yml` and served with the site from `frontend/public/health-data/` in ~20 km tiles. A search loads only the tiles around the postcode, so results arrive in seconds without depending on public servers. If the snapshot is missing, older than 21 days or the location is outside the UK, the app falls back to the live Overpass API.

- The workflow runs daily at 03:17 UTC and commits only when facilities changed, which triggers a Vercel deploy.
- To build the first snapshot (or refresh now): GitHub → **Actions → Health data snapshot → Run workflow**.

Other data is fetched from the browser as needed:

| Source | Used for | Key needed |
| --- | --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org) (daily snapshot; Overpass API as fallback) | Facilities, locations, opening hours, some phone numbers | No |
| [postcodes.io](https://postcodes.io) | Postcode to location | No |
| [Nominatim](https://nominatim.org) | Addresses for facilities missing one | No |
| [NHS Organisation Data Service (ODS)](https://digital.nhs.uk/services/organisation-data-service) | Names and phone numbers for pharmacies and GPs | No |
| [Google Places (New)](https://developers.google.com/maps/documentation/javascript/place) | Phone numbers still missing (dentists in particular), and the map | `VITE_GOOGLE_MAPS_API_KEY` |

**Known limits**
- OpenStreetMap is community-edited, so some listings are out of date or missing hours.
- No free source gives phone numbers for dental practices; without a Google key most dentists show **Find number**.
- Few urgent treatment centres are named as such in OpenStreetMap, so the A&E alternatives list is incomplete; the app points people to NHS 111.
- The app does not yet know which dentists or GPs are accepting new NHS patients. That needs NHS England's Directory of Healthcare Services API (see [Backend](#backend-optional-not-used-by-the-live-site)).

## Quick start

Requires **Node.js 22** and npm.

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

## Configuration

Copy `frontend/.env.example` to `frontend/.env`. Every variable is optional.

| Variable | What it does |
| --- | --- |
| `VITE_GOOGLE_MAPS_API_KEY` | Turns on the Google map and the Google phone lookup. In Google Cloud, enable **Maps JavaScript API** and **Places API (New)**, restrict the key to your site (`mycarelocator.com/*`, `www.mycarelocator.com/*`), and set a daily quota cap. |
| `VITE_API_BASE_URL` | Use a separately hosted FastAPI backend, e.g. `https://api.example.com/api`. Leave unset for the live site. |
| `VITE_ENABLE_DEMO_DATA` | `true` shows generated demo facilities when live data fails. Always on in `npm run dev`; keep off in production, where invented facilities would mislead people. |
| `VITE_ENABLE_WEB_SCRAPING` | `true` scrapes missing phone numbers through public CORS proxies. Not recommended: slow, sends search terms to third parties, and scraped numbers can be wrong. |

## Testing

```bash
cd frontend
npm run lint
npm run typecheck
npm test
```

CI runs these, the production build, the backend tests and the snapshot-builder tests on every push and pull request (`.github/workflows/ci.yml`).

## Deployment (Vercel)

`vercel.json` in the repo root sets the install, build and output commands, single-page-app routing, caching and security headers.

1. In Vercel: **Add New → Project → Import** `kjelili/NHS-Locator`.
2. **Root Directory:** leave empty (repo root) or set `frontend`; both work. Do not set it to `backend`.
3. **Framework Preset:** Other, with the command overrides off.
4. **Environment variables:** add `VITE_GOOGLE_MAPS_API_KEY` if you have one, then redeploy (Vite reads it at build time).
5. **Domain:** under **Settings → Domains**, add `mycarelocator.com` and `www.mycarelocator.com`, then add the DNS records Vercel shows at your registrar.

`.vercelignore` keeps `backend/`, `streamlit_app/` and the Word documents out of the upload.

## Project structure

```
NHS-Locator/   (repository name unchanged)
├── frontend/               React app (deployed to Vercel)
│   ├── src/
│   │   ├── components/     UI by feature (Welcome, Home, Results, Map, FacilityDetails, ...)
│   │   ├── hooks/          useSearch, useLocation, ...
│   │   ├── services/       realData.ts (live data), googlePhones.ts, api.ts, mockData.ts (dev only)
│   │   ├── store/          Zustand state
│   │   ├── utils/          openingHours.ts, url.ts (with tests)
│   │   └── types/
│   ├── public/             logo, manifest, service worker, robots.txt, sitemap.xml
│   │   └── health-data/    daily facility snapshot (generated; don't edit by hand)
│   └── BUILD.md            Detailed frontend build notes
├── scripts/                build_health_tiles.py (snapshot builder) + tests
├── backend/                Optional FastAPI API (not used by the live site)
├── streamlit_app/          Earlier Streamlit prototype (not deployed)
├── .github/workflows/      CI
├── vercel.json             Vercel build and routing
└── .vercelignore
```

## Tech stack

React 18, TypeScript, Vite 5, Tailwind CSS 3.4, Zustand, React Router 6, Framer Motion, Lucide icons, Vitest.

## Backend (optional, not used by the live site)

`backend/` is a FastAPI service with AI-ranked search. The live site doesn't use it. Before relying on it:
- It calls NHS Service Search API versions 1 and 2, which NHS England scheduled for retirement on 2 February 2026. It needs moving to the [Directory of Healthcare Services API v3](https://digital.nhs.uk/developer/api-catalogue/directory-of-healthcare-services).
- PostgreSQL and Redis appear in `docker-compose.yml` and `requirements.txt` but aren't wired in.

Run it locally (Python 3.11):

```powershell
cd backend
python -m venv venv
venv\Scripts\activate        # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env       # macOS/Linux: cp .env.example .env
uvicorn app.main:app --reload
```

Then run the frontend with `VITE_API_BASE_URL=http://localhost:8000/api`. API docs: [localhost:8000/docs](http://localhost:8000/docs). `/health` reports which integrations are configured.

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/search` | POST, GET | Search facilities |
| `/api/search/autocomplete` | GET | Search suggestions |
| `/api/search/quick/{search_type}` | GET | Quick search by type |
| `/api/facilities/nearby` | GET | Nearby facilities |
| `/api/facilities/{facility_id}` | GET | Facility details |
| `/api/location/geocode` | GET | Address or postcode to location |
| `/api/location/validate-postcode` | GET | Check a UK postcode |

Backend tests: `pip install -r requirements-dev.txt` then `python -m pytest`.

## Design

- Brand colours (teal-greens): `#0E7C6B` primary, `#0B4F46` dark, `#12A189` bright, `#5CCFB4` light, `#EFFAF7` mint background (see `frontend/tailwind.config.js`).
- Logo: monogram pin (a lowercase "m" inside a map pin) on a teal tile. Source: `frontend/src/components/common/Logo.tsx` and `frontend/public/logo.svg`; PNG app icons in `frontend/public/` (regenerate them if the SVG changes).
- Font: DM Sans.
- Touch targets at least 44 px.

## Attribution

- Map and facility data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence.
- Postcode data from [postcodes.io](https://postcodes.io/about), which uses Ordnance Survey, Royal Mail and ONS data under their licences.
- NHS organisation data from the NHS Organisation Data Service, under the Open Government Licence.

## Licence

No licence file has been added yet, so all rights are reserved by default. Add a `LICENSE` file (for example MIT) before accepting outside contributions.
