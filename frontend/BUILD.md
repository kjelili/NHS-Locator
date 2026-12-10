# CareLocator UK - Frontend Build Documentation

This document provides a comprehensive guide to building, running, and deploying the CareLocator UK frontend application.

## Table of Contents

1. [Overview](#overview)
2. [Prerequisites](#prerequisites)
3. [Project Structure](#project-structure)
4. [Installation](#installation)
5. [Development](#development)
6. [Building for Production](#building-for-production)
7. [Deployment](#deployment)
8. [Configuration](#configuration)
9. [Design System](#design-system)
10. [Components](#components)
11. [Troubleshooting](#troubleshooting)

---

## Overview

CareLocator UK is a modern, responsive web application built with:

- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Utility-first CSS framework
- **Framer Motion** - Animations
- **Zustand** - State management
- **Lucide React** - Icons
- **React Router** - Client-side routing

### Key Features

- **Standalone Operation**: Works without a backend, using live public data (OpenStreetMap, postcodes.io, NHS ODS)
- **Progressive Enhancement**: Full functionality even without Google Maps API
- **Responsive Design**: Mobile-first approach, works on all devices
- **Accessibility**: WCAG compliant with proper focus management
- **Performance**: Optimized bundle splitting and lazy loading

---

## Prerequisites

Before you begin, ensure you have:

- **Node.js** 22
- **npm** 9.0.0 or higher (or yarn/pnpm)
- A modern web browser (Chrome, Firefox, Safari, Edge)

### Optional Requirements

- **Google Maps API Key** - For the interactive map and the Google phone-number lookup (enable Maps JavaScript API and Places API (New))
- **Backend API** - Optional; the live site doesn't use it

---

## Project Structure

```
frontend/
├── public/
│   └── logo.svg              # App icon
├── src/
│   ├── components/           # React components
│   │   ├── common/           # Shared components (Header, etc.)
│   │   ├── FacilityDetails/  # Facility detail page
│   │   ├── Favorites/        # Favorites page
│   │   ├── Filters/          # Filter panel
│   │   ├── Home/             # Home page
│   │   ├── Map/              # Map view
│   │   ├── Results/          # Results list/cards
│   │   ├── Search/           # Search bar and quick actions
│   │   └── Welcome/          # Landing page
│   ├── hooks/                # Custom React hooks
│   │   ├── index.ts
│   │   ├── useFavorites.ts
│   │   ├── useLocation.ts
│   │   └── useSearch.ts
│   ├── services/             # API and data services
│   │   ├── api.ts            # API client with fallback
│   │   └── mockData.ts       # Demo data, development only
│   ├── store/                # Zustand state management
│   │   └── appStore.ts
│   ├── styles/               # Global styles
│   │   └── index.css
│   ├── types/                # TypeScript types
│   │   ├── facility.ts
│   │   ├── index.ts
│   │   └── search.ts
│   ├── App.tsx               # Root component
│   └── main.tsx              # App entry point
├── index.html                # HTML template
├── package.json              # Dependencies
├── tailwind.config.js        # Tailwind configuration
├── tsconfig.json             # TypeScript config
├── tsconfig.node.json        # Node TypeScript config
├── vite.config.ts            # Vite configuration
└── BUILD.md                  # This file
```

---

## Installation

### Step 1: Navigate to Frontend Directory

```bash
cd frontend
```

### Step 2: Install Dependencies

```bash
npm install
```

This will install all required dependencies defined in `package.json`.

### Step 3: Create Environment File (Optional)

Create a `.env` file for environment variables:

```env
# Backend API URL (optional - app works without it)
VITE_API_BASE_URL=http://localhost:8000/api

# Google Maps API Key (optional - app has fallback)
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
```

**Note**: The app works fully without these environment variables, using live public data. Generated demo data is only used in `npm run dev` (or with `VITE_ENABLE_DEMO_DATA=true`).

---

## Development

### Start Development Server

```bash
npm run dev
```

This starts the Vite development server at `http://localhost:5173`.

Features:
- Hot Module Replacement (HMR)
- Fast refresh for React components
- TypeScript error checking
- API proxy to backend (if running)

### Development Server Options

```bash
# Start on custom port
npm run dev -- --port 3000

# Open in browser automatically
npm run dev -- --open

# Expose to network (for mobile testing)
npm run dev -- --host
```

---

## Building for Production

### Step 1: Run Production Build

```bash
npm run build
```

This creates an optimized production build in the `dist/` directory.

### Step 2: Preview Production Build

```bash
npm run preview
```

This starts a local server at `http://localhost:4173` to preview the production build.

### Build Output

The build process:
1. Compiles TypeScript
2. Bundles JavaScript with code splitting
3. Minifies CSS and JavaScript
4. Generates optimized assets
5. Creates manifest for caching

Build artifacts:
```
dist/
├── index.html
├── assets/
│   ├── index-[hash].js       # Main bundle
│   ├── react-vendor-[hash].js # React libraries
│   ├── ui-vendor-[hash].js    # UI libraries
│   └── index-[hash].css       # Compiled styles
└── logo.svg
```

---

## Deployment

### Option 1: Static Hosting (Vercel, Netlify, etc.)

The `dist/` folder can be deployed to any static hosting service.

**Vercel:** the live site deploys from the repo root using `vercel.json`. See "Deployment (Vercel)" in the main [README](../README.md).

**Netlify:**
```bash
npm i -g netlify-cli
netlify deploy --prod --dir=dist
```

### Option 2: Traditional Web Server

Copy the `dist/` folder contents to your web server's public directory.

**Nginx Configuration:**
```nginx
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/nhs-locator/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

### Option 3: Docker

Create a `Dockerfile` in the frontend directory:

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/nginx.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

---

## Configuration

### Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `VITE_API_BASE_URL` | Backend API URL | No |
| `VITE_GOOGLE_MAPS_API_KEY` | Google Maps API key | No |

### Tailwind Configuration

Customize the design system in `tailwind.config.js`:

- Colors (NHS brand colors)
- Typography scales
- Spacing system
- Animations
- Shadows

### Vite Configuration

Modify `vite.config.ts` for:

- Build optimization
- Dev server settings
- Path aliases
- Plugin configuration

---

## Design System

### Colors

Brand colours (teal-greens), defined in `tailwind.config.js`:
- `brand`: #0E7C6B (primary, logo tile)
- `brand-dark`: #0B4F46 (headings, pressed)
- `brand-bright`: #12A189 (hover, accents)
- `brand-light`: #5CCFB4 (on dark backgrounds)
- `brand-mint`: #EFFAF7 (page background)
- Status: `brand-green` #16A34A, `brand-yellow` #FFB81C, `brand-orange` #ED8B00, `brand-red` #DA291C

### Typography

Font: DM Sans (Google Fonts)

Scale:
- `text-xs`: 12px
- `text-sm`: 14px
- `text-base`: 16px
- `text-lg`: 18px
- `text-xl`: 20px
- `text-2xl`: 24px
- `text-3xl`: 30px
- `text-4xl`: 36px
- `text-5xl`: 48px

### Spacing

Base: 8px grid

- `space-1`: 4px
- `space-2`: 8px
- `space-3`: 12px
- `space-4`: 16px
- `space-6`: 24px
- `space-8`: 32px
- `space-12`: 48px
- `space-16`: 64px

### Components

Pre-built component classes in `index.css`:

- `.btn-primary` - Primary button
- `.btn-secondary` - Secondary button
- `.btn-ghost` - Ghost button
- `.card` - Card container
- `.input-field` - Form input
- `.badge` - Status badge
- `.chip` - Selectable chip

---

## Components

### Page Components

| Component | Path | Description |
|-----------|------|-------------|
| `Welcome` | `/welcome` | Landing page with onboarding |
| `Home` | `/` | Main search interface |
| `FacilityDetailsPage` | `/facility/:id` | Facility details |
| `FavoritesPage` | `/favorites` | Saved facilities |

### Shared Components

| Component | Description |
|-----------|-------------|
| `Header` | App navigation bar |
| `SearchBar` | Search input with autocomplete |
| `QuickActions` | Quick search buttons |
| `FilterPanel` | Filter drawer |
| `FacilityCard` | Facility list item |
| `ListView` | Results list view |
| `MapView` | Results map view |
| `ResultsView` | View toggle wrapper |

---

## Troubleshooting

### Common Issues

**1. "npm install" fails**
```bash
# Clear npm cache
npm cache clean --force

# Delete node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

**2. TypeScript errors**
```bash
# Check TypeScript configuration
npx tsc --noEmit
```

**3. Build fails**
```bash
# Check for errors
npm run build 2>&1 | tee build.log
```

**4. Map not showing**
- Ensure `VITE_GOOGLE_MAPS_API_KEY` is set correctly
- Check API key restrictions in Google Cloud Console
- The app will show a fallback list view if API is unavailable

**5. API not connecting**
- Check if backend is running on `localhost:8000`
- Verify `VITE_API_BASE_URL` is correct
- Without `VITE_API_BASE_URL` the app doesn't use a backend at all; it calls public data sources from the browser

### Performance Tips

1. **Use production build** for deployment
2. **Enable gzip compression** on your server
3. **Use CDN** for static assets
4. **Preload critical fonts**

### Browser Support

- Chrome 90+
- Firefox 90+
- Safari 14+
- Edge 90+

---

## Support

For issues and feature requests, please open an issue in the repository.

---

Built with care for the NHS 🏥
