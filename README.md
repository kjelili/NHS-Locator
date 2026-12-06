# NHS Locator

A modern, AI-powered web application to find NHS healthcare facilities near you. Find pharmacies, GP surgeries, walk-in centres, hospitals, and more with intelligent search and real-time information.

![NHS Locator](https://img.shields.io/badge/NHS-Locator-005EB8?style=for-the-badge)
![React](https://img.shields.io/badge/React-18.2-61DAFB?style=for-the-badge&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?style=for-the-badge&logo=typescript)
![Tailwind](https://img.shields.io/badge/Tailwind-3.4-38B2AC?style=for-the-badge&logo=tailwind-css)

## Features

### Core Functionality
- 🔍 **Smart Search** - AI-powered natural language search with autocomplete
- 📍 **Location-Based** - Find facilities nearest to you with accurate distance
- 🗺️ **Interactive Map** - View facilities on a map with clustering (Google Maps integration)
- 🎯 **Quick Actions** - One-tap search for pharmacies, GPs, walk-in centres, urgent care
- ⭐ **Favorites** - Save preferred facilities for quick access
- 🔧 **Advanced Filters** - Filter by facility type, services, opening hours, accessibility

### User Experience
- 📱 **Fully Responsive** - Optimized for desktop, tablet, and mobile
- ⚡ **Fast & Smooth** - Instant search with elegant animations
- ♿ **Accessible** - WCAG compliant with keyboard navigation
- 🌙 **Modern Design** - Clean, professional NHS-branded interface
- 🔄 **Offline-Ready** - Works with mock data when backend is unavailable

## Quick Start

### Prerequisites
- Node.js 18+ and npm 9+
- (Optional) Python 3.11+ for backend

### Run Frontend Only (Standalone Mode)

The app works completely standalone with mock data:

```bash
# Navigate to frontend
cd frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Run with Backend (Full Mode)

For production data from NHS APIs:

```bash
# Terminal 1: Start backend
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload

# Terminal 2: Start frontend
cd frontend
npm install
npm run dev
```

## Tech Stack

### Frontend
| Technology | Purpose |
|------------|---------|
| React 18 | UI library |
| TypeScript | Type safety |
| Vite | Build tool |
| Tailwind CSS | Styling |
| Framer Motion | Animations |
| Zustand | State management |
| React Router | Routing |
| Lucide React | Icons |

### Backend (Optional)
| Technology | Purpose |
|------------|---------|
| Python 3.11 | Runtime |
| FastAPI | API framework |
| PostgreSQL + PostGIS | Database |
| Redis | Caching |
| Sentence Transformers | AI embeddings |

## Project Structure

```
nhs-locator/
├── frontend/                 # React frontend application
│   ├── src/
│   │   ├── components/       # React components
│   │   ├── hooks/            # Custom hooks
│   │   ├── services/         # API & mock data
│   │   ├── store/            # State management
│   │   ├── styles/           # Global styles
│   │   └── types/            # TypeScript types
│   ├── BUILD.md              # Detailed build docs
│   ├── package.json
│   └── vite.config.ts
├── backend/                  # FastAPI backend
│   ├── app/
│   │   ├── ai/               # AI/ML components
│   │   ├── models/           # Data models
│   │   ├── routers/          # API routes
│   │   ├── services/         # Business logic
│   │   └── main.py
│   └── requirements.txt
└── README.md
```

## Environment Variables

Copy the examples and fill in what you have. **Every key is optional**: features that need a missing key are switched off; the app still starts.

```bash
cp frontend/.env.example frontend/.env
cp backend/.env.example backend/.env
```

### Frontend (.env)
```env
VITE_API_BASE_URL=http://localhost:8000/api
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
VITE_ENABLE_WEB_SCRAPING=false   # see note below
```

> **Web scraping is off by default.** When enabled, missing phone numbers are scraped from search results through public CORS proxies. It's slow, it sends search terms to third parties, and the numbers it finds can be wrong. In a healthcare app, a wrong phone number is worse than none.

### Backend (.env)
```env
NHS_API_KEY=your_nhs_api_key
GOOGLE_PLACES_API_KEY=your_google_api_key
GOOGLE_MAPS_API_KEY=your_google_maps_api_key
CORS_ORIGINS=["http://localhost:5173"]
```

UK postcodes are geocoded with [postcodes.io](https://postcodes.io) (no key needed); other addresses use Google Geocoding when `GOOGLE_MAPS_API_KEY` is set. `/health` reports which integrations are configured.

> PostgreSQL and Redis appear in `docker-compose.yml` and `requirements.txt` but aren't wired into the API yet.

## Testing

```bash
# Frontend
cd frontend
npm run lint && npm run typecheck && npm test

# Backend (lightweight deps; ML models fall back gracefully)
cd backend
pip install -r requirements-dev.txt
python -m pytest
```

CI runs all of the above on every push and pull request (`.github/workflows/ci.yml`).

## Building for Production

### Frontend Build

```bash
cd frontend
npm run build
npm run preview  # Preview production build
```

The production build is output to `frontend/dist/`.

### Deployment (Vercel)

The repo root has a `vercel.json` that builds the frontend and serves it as a single-page app (deep links like `/favorites` work).

1. In Vercel: **Add New → Project → Import** `kjelili/NHS-Locator`.
2. Leave **Root Directory** as the repo root and **Framework Preset** as *Other*: `vercel.json` sets the install, build and output commands.
3. Environment variables (all optional):
   - `VITE_GOOGLE_MAPS_API_KEY`: enables the Google map view. Restrict the key to your Vercel domain in Google Cloud.
   - `VITE_API_BASE_URL`: only if you host the FastAPI backend separately (e.g. `https://your-api.example.com/api`). Add your Vercel domain to the backend's `CORS_ORIGINS`.
4. Deploy.

With no `VITE_API_BASE_URL`, the app calls public APIs directly from the browser (OpenStreetMap Overpass, postcodes.io, Nominatim, NHS ODS), so no backend is needed. `backend/` and `streamlit_app/` are excluded from the Vercel upload.

CLI alternative, from the repo root: `npx vercel --prod`.

## Design System

### NHS Brand Colors
- Primary: `#005EB8` (NHS Blue)
- Dark: `#003087`
- Bright: `#0072CE`
- Light: `#41B6E6`
- Green: `#007F3B`
- Orange: `#ED8B00`

### Typography
- Font: DM Sans (Google Fonts)
- Sizes: 12px - 48px scale

### Key UI Components
- Cards with subtle shadows
- Rounded corners (8-24px)
- Smooth animations (200-300ms)
- Touch-friendly targets (44px min)

## API Documentation

When backend is running:
- Swagger UI: [http://localhost:8000/docs](http://localhost:8000/docs)
- ReDoc: [http://localhost:8000/redoc](http://localhost:8000/redoc)

### Key Endpoints
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/search` | POST | AI-powered facility search |
| `/api/search/autocomplete` | GET | Search suggestions |
| `/api/search/quick/{type}` | GET | Quick search by type |
| `/api/facilities/nearby` | GET | Nearby facilities |
| `/api/facilities/{id}` | GET | Facility details |

## Screenshots

### Landing Page
Modern, catchy landing page with feature highlights and clear call-to-action.

### Search Interface
Clean search bar with autocomplete and quick action buttons.

### Results View
List and map view toggle with sorting and filtering options.

### Facility Details
Comprehensive facility information with directions and contact options.

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- NHS Digital for healthcare facility APIs
- Google for Maps and Places APIs
- The open-source community for amazing tools

---

Built with ❤️ for the NHS

For detailed frontend build instructions, see [frontend/BUILD.md](frontend/BUILD.md)
