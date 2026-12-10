/**
 * CareLocator UK - API Service
 * Unified API layer that uses real data from public APIs
 * Falls back to mock data if real APIs are unavailable
 */

import axios, { AxiosInstance, AxiosError } from 'axios';
import { Facility, FacilityDetails, FacilityListResponse } from '../types/facility';
import { SearchQuery, SearchResponse, AutocompleteResponse } from '../types/search';
import { realDataService } from './realData';
import { mockDataService as demoDataService } from './mockData';

// Generated demo facilities are for local development only. In production a
// failed lookup must surface as an error: invented pharmacies with realistic
// addresses would send people to places that don't exist.
const DEMO_DATA_ENABLED = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_DATA === 'true';

const liveDataUnavailable = (): never => {
  throw new Error('Live data is unavailable right now. Please try again shortly.');
};

const mockDataService: typeof demoDataService = DEMO_DATA_ENABLED
  ? demoDataService
  : ({
      searchFacilities: async () => liveDataUnavailable(),
      quickSearch: async () => liveDataUnavailable(),
      getFacilityDetails: async () => liveDataUnavailable(),
      geocode: async () => liveDataUnavailable(),
      getAutocomplete: async (query: string) => ({ suggestions: [], query }),
      getLocationName: async () => 'Your location',
    } as unknown as typeof demoDataService);

// Backend API base URL. In dev, defaults to the Vite proxy (/api -> localhost:8000).
// In production it's only used when VITE_API_BASE_URL is set; otherwise the app
// talks to public APIs directly (static hosting such as Vercel has no backend).
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '/api' : '');
const BACKEND_CONFIGURED = API_BASE_URL !== '';

// Flag to track if backend is available
let backendAvailable: boolean | null = null;
let checkingBackend = false;

// Create axios instance for backend API
const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Check if backend is available
async function checkBackend(): Promise<boolean> {
  if (!BACKEND_CONFIGURED) return false;
  if (backendAvailable !== null) return backendAvailable;
  if (checkingBackend) return false;
  
  checkingBackend = true;
  try {
    const healthUrl = `${API_BASE_URL.replace(/\/api\/?$/, '')}/health`;
    const response = await axios.get(healthUrl, { timeout: 3000 });
    // Require the backend's JSON health payload: SPA hosts (Vercel, Vite dev)
    // answer unknown paths with index.html and a 200, which isn't a backend.
    backendAvailable = response.status === 200 && response.data?.status === 'healthy';
  } catch {
    backendAvailable = false;
  }
  checkingBackend = false;
  
  if (backendAvailable) {
    console.log('✅ Backend available - using backend API');
  } else {
    console.log('🌐 Using real public APIs (OpenStreetMap, postcodes.io)');
  }
  
  return backendAvailable;
}

// Check backend on startup
if (BACKEND_CONFIGURED) checkBackend();

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    // Guard against HTML (e.g. an SPA fallback page) masquerading as API data
    const contentType = String(response.headers['content-type'] || '');
    if (!contentType.includes('application/json')) {
      backendAvailable = false;
      return Promise.reject(new Error(`Unexpected API response type: ${contentType || 'unknown'}`));
    }
    return response;
  },
  async (error: AxiosError) => {
    if (!error.response || error.code === 'ERR_NETWORK') {
      backendAvailable = false;
    }
    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

/**
 * Get data from the appropriate source
 * Priority: Backend API > Real Public APIs > Mock Data
 */
async function getDataSource(): Promise<'backend' | 'real' | 'mock'> {
  const isBackendUp = await checkBackend();
  if (isBackendUp) return 'backend';
  return 'real'; // Use real public APIs by default
}

// ============================================
// FACILITY ENDPOINTS
// ============================================

export const facilityApi = {
  getNearby: async (
    latitude: number,
    longitude: number,
    radiusKm: number = 10,
    facilityType?: string,
    page: number = 1,
    perPage: number = 20
  ): Promise<FacilityListResponse> => {
    const source = await getDataSource();
    
    if (source === 'backend') {
      try {
        const params = new URLSearchParams({
          latitude: latitude.toString(),
          longitude: longitude.toString(),
          radius_km: radiusKm.toString(),
          page: page.toString(),
          per_page: perPage.toString(),
        });
        
        if (facilityType) {
          params.append('facility_type', facilityType);
        }
        
        const response = await api.get<FacilityListResponse>(`/facilities/nearby?${params}`);
        return response.data;
      } catch {
        // Fall through to real data
      }
    }
    
    // Use real data from OpenStreetMap
    try {
      console.log('🔍 Fetching REAL healthcare facilities...');
      const response = await realDataService.searchFacilities(
        latitude, longitude, facilityType as any, radiusKm
      );
      console.log('✅ Got', response.facilities.length, 'REAL facilities');
      return {
        facilities: response.facilities,
        total: response.total,
        page: 1,
        per_page: perPage,
        has_more: response.has_more,
      };
    } catch (error) {
      console.warn('⚠️ Real data unavailable, falling back to mock data:', error);
      // Fall back to mock data
      const response = await mockDataService.searchFacilities(
        latitude, longitude, facilityType as any, radiusKm
      );
      return {
        facilities: response.facilities,
        total: response.total,
        page: 1,
        per_page: perPage,
        has_more: response.has_more,
      };
    }
  },
  
  getPharmacies: async (
    latitude: number,
    longitude: number,
    radiusKm: number = 10,
    limit: number = 20
  ): Promise<Facility[]> => {
    const source = await getDataSource();
    
    if (source === 'backend') {
      try {
        const response = await api.get<Facility[]>('/facilities/pharmacies', {
          params: { latitude, longitude, radius_km: radiusKm, limit },
        });
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      return await realDataService.quickSearch('pharmacy', latitude, longitude, radiusKm);
    } catch {
      return mockDataService.quickSearch('pharmacy', latitude, longitude, radiusKm);
    }
  },
  
  getGPSurgeries: async (
    latitude: number,
    longitude: number,
    radiusKm: number = 10,
    limit: number = 20
  ): Promise<Facility[]> => {
    const source = await getDataSource();
    
    if (source === 'backend') {
      try {
        const response = await api.get<Facility[]>('/facilities/gp-surgeries', {
          params: { latitude, longitude, radius_km: radiusKm, limit },
        });
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      return await realDataService.quickSearch('gp_surgery', latitude, longitude, radiusKm);
    } catch {
      return mockDataService.quickSearch('gp_surgery', latitude, longitude, radiusKm);
    }
  },
  
  getDetails: async (
    facilityId: string,
    latitude?: number,
    longitude?: number,
    enrich: boolean = true
  ): Promise<FacilityDetails> => {
    const source = await getDataSource();
    
    if (source === 'backend') {
      try {
        const params: Record<string, string> = { enrich: enrich.toString() };
        if (latitude !== undefined) params.latitude = latitude.toString();
        if (longitude !== undefined) params.longitude = longitude.toString();
        
        const response = await api.get<FacilityDetails>(`/facilities/${facilityId}`, { params });
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      const details = await realDataService.getFacilityDetails(facilityId, latitude, longitude);
      if (details) return details;
    } catch {
      // Fall through
    }
    
    const details = await mockDataService.getFacilityDetails(facilityId, latitude, longitude);
    if (!details) throw new Error('Facility not found');
    return details;
  },
  
  getTypes: async (): Promise<Array<{ value: string; label: string; icon: string }>> => {
    return [
      { value: 'pharmacy', label: 'Pharmacy', icon: '💊' },
      { value: 'gp_surgery', label: 'GP Surgery', icon: '🩺' },
      { value: 'walk_in_centre', label: 'Walk-in Centre', icon: '🚶' },
      { value: 'urgent_care', label: 'Urgent Care', icon: '🚑' },
      { value: 'hospital', label: 'Hospital', icon: '🏥' },
      { value: 'dental', label: 'Dental', icon: '🦷' },
    ];
  },
};

// ============================================
// SEARCH ENDPOINTS
// ============================================

export const searchApi = {
  search: async (query: SearchQuery): Promise<SearchResponse> => {
    const source = await getDataSource();
    console.log('🔍 Search API - source:', source);
    
    if (source === 'backend') {
      try {
        const response = await api.post<SearchResponse>('/search', query);
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      console.log('🌐 Using REAL data service for search');
      const result = await realDataService.searchFacilities(
        query.latitude || 51.5074,
        query.longitude || -0.1278,
        query.filters?.facility_types?.[0],
        query.radius_km,
        query.query
      );
      console.log('✅ REAL search returned', result.facilities.length, 'facilities');
      return result;
    } catch (error) {
      console.warn('⚠️ Real search failed, using mock:', error);
      return mockDataService.searchFacilities(
        query.latitude || 51.5074,
        query.longitude || -0.1278,
        query.filters?.facility_types?.[0],
        query.radius_km,
        query.query
      );
    }
  },
  
  searchGet: async (
    q?: string,
    latitude?: number,
    longitude?: number,
    postcode?: string,
    radiusKm: number = 10,
    facilityType?: string,
    openNow: boolean = false,
    page: number = 1,
    perPage: number = 20
  ): Promise<SearchResponse> => {
    const source = await getDataSource();
    
    // Handle postcode lookup
    let searchLat = latitude;
    let searchLon = longitude;
    
    if (postcode && (!latitude || !longitude)) {
      try {
        const location = await realDataService.lookupPostcode(postcode);
        if (location) {
          searchLat = location.latitude;
          searchLon = location.longitude;
        }
      } catch {
        // Use default location
      }
    }
    
    if (source === 'backend') {
      try {
        const params: Record<string, string> = {
          radius_km: radiusKm.toString(),
          open_now: openNow.toString(),
          page: page.toString(),
          per_page: perPage.toString(),
        };
        
        if (q) params.q = q;
        if (searchLat !== undefined) params.latitude = searchLat.toString();
        if (searchLon !== undefined) params.longitude = searchLon.toString();
        if (postcode) params.postcode = postcode;
        if (facilityType) params.facility_type = facilityType;
        
        const response = await api.get<SearchResponse>('/search', { params });
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      return await realDataService.searchFacilities(
        searchLat || 51.5074,
        searchLon || -0.1278,
        facilityType as any,
        radiusKm,
        q
      );
    } catch {
      return mockDataService.searchFacilities(
        searchLat || 51.5074,
        searchLon || -0.1278,
        facilityType as any,
        radiusKm,
        q
      );
    }
  },
  
  autocomplete: async (
    q: string,
    latitude?: number,
    longitude?: number,
    limit: number = 8
  ): Promise<AutocompleteResponse> => {
    const source = await getDataSource();
    
    if (source === 'backend') {
      try {
        const params: Record<string, string> = {
          q,
          limit: limit.toString(),
        };
        
        if (latitude !== undefined) params.latitude = latitude.toString();
        if (longitude !== undefined) params.longitude = longitude.toString();
        
        const response = await api.get<AutocompleteResponse>('/search/autocomplete', { params });
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      return await realDataService.getAutocomplete(q, latitude, longitude);
    } catch {
      return mockDataService.getAutocomplete(q, latitude, longitude);
    }
  },
  
  quickSearch: async (
    searchType: string,
    latitude: number,
    longitude: number,
    radiusKm: number = 10
  ): Promise<Facility[]> => {
    const source = await getDataSource();
    console.log('⚡ Quick search for:', searchType, 'source:', source);
    
    if (source === 'backend') {
      try {
        const response = await api.get<Facility[]>(`/search/quick/${searchType}`, {
          params: { latitude, longitude, radius_km: radiusKm },
        });
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      console.log('🌐 Using REAL data for quick search:', searchType);
      const result = await realDataService.quickSearch(searchType, latitude, longitude, radiusKm);
      console.log('✅ REAL quick search returned', result.length, 'facilities');
      return result;
    } catch (error) {
      console.warn('⚠️ Real quick search failed, using mock:', error);
      return mockDataService.quickSearch(searchType, latitude, longitude, radiusKm);
    }
  },
  
  getServices: async (): Promise<Array<{ id: string; name: string; category: string }>> => {
    return [
      { id: 'prescription', name: 'Prescription Collection', category: 'pharmacy' },
      { id: 'flu_vaccination', name: 'Flu Vaccination', category: 'vaccination' },
      { id: 'covid_vaccination', name: 'COVID Vaccination', category: 'vaccination' },
      { id: 'blood_pressure', name: 'Blood Pressure Check', category: 'health_check' },
      { id: 'minor_ailments', name: 'Minor Ailments Service', category: 'pharmacy' },
    ];
  },
};

// ============================================
// LOCATION ENDPOINTS
// ============================================

export const locationApi = {
  geocode: async (address: string) => {
    const source = await getDataSource();
    
    if (source === 'backend') {
      try {
        const response = await api.get('/location/geocode', { params: { address } });
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      return await realDataService.geocode(address);
    } catch {
      return mockDataService.geocode(address);
    }
  },
  
  reverseGeocode: async (latitude: number, longitude: number) => {
    const source = await getDataSource();
    
    if (source === 'backend') {
      try {
        const response = await api.get('/location/reverse', { params: { latitude, longitude } });
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      const name = await realDataService.getLocationName(latitude, longitude);
      return { name, latitude, longitude };
    } catch {
      const name = await mockDataService.getLocationName(latitude, longitude);
      return { name, latitude, longitude };
    }
  },
  
  getLocationName: async (latitude: number, longitude: number): Promise<string> => {
    const source = await getDataSource();
    
    if (source === 'backend') {
      try {
        const response = await api.get<{ name: string }>('/location/name', { params: { latitude, longitude } });
        return response.data.name;
      } catch {
        // Fall through
      }
    }
    
    try {
      return await realDataService.getLocationName(latitude, longitude);
    } catch {
      return mockDataService.getLocationName(latitude, longitude);
    }
  },
  
  autocompleteAddress: async (
    q: string,
    latitude?: number,
    longitude?: number,
    limit: number = 5
  ) => {
    const source = await getDataSource();
    
    if (source === 'backend') {
      try {
        const params: Record<string, string> = { q, limit: limit.toString() };
        if (latitude !== undefined) params.latitude = latitude.toString();
        if (longitude !== undefined) params.longitude = longitude.toString();
        
        const response = await api.get('/location/autocomplete', { params });
        return response.data;
      } catch {
        // Fall through
      }
    }
    
    try {
      const result = await realDataService.getAutocomplete(q, latitude, longitude);
      return result.suggestions.filter(s => s.type === 'location').slice(0, limit);
    } catch {
      const result = await mockDataService.getAutocomplete(q, latitude, longitude);
      return result.suggestions.filter(s => s.type === 'location').slice(0, limit);
    }
  },
  
  validatePostcode: async (postcode: string) => {
    // Simple UK postcode validation
    const postcodeRegex = /^[A-Z]{1,2}[0-9][A-Z0-9]? ?[0-9][A-Z]{2}$/i;
    const isValid = postcodeRegex.test(postcode);
    
    if (isValid) {
      try {
        const location = await realDataService.lookupPostcode(postcode);
        if (location) {
          return { 
            valid: true, 
            postcode: postcode.toUpperCase(),
            latitude: location.latitude,
            longitude: location.longitude,
            name: location.name
          };
        }
      } catch {
        // Fall through
      }
    }
    
    return { valid: isValid, postcode: postcode.toUpperCase() };
  },
  
  lookupPostcode: async (postcode: string) => {
    try {
      return await realDataService.lookupPostcode(postcode);
    } catch {
      return null;
    }
  },
};

// ============================================
// FAVORITES ENDPOINTS (Local only)
// ============================================

export const favoritesApi = {
  validate: async (facilityId: string, facilityName?: string) => {
    return { facility_id: facilityId, is_valid: true, facility_name: facilityName };
  },
  
  validateBatch: async (favorites: Array<{ facility_id: string; facility_name?: string }>) => {
    return favorites.map(f => ({ ...f, is_valid: true }));
  },
  
  export: async (facilityIds: string[]) => {
    return {
      exported_at: new Date().toISOString(),
      facility_ids: facilityIds,
      count: facilityIds.length,
    };
  },
};

// ============================================
// UTILITY FUNCTIONS
// ============================================

export const getBackendStatus = async (): Promise<boolean> => {
  return checkBackend();
};

export const getDataSourceStatus = async (): Promise<{ source: string; backend: boolean }> => {
  const backend = await checkBackend();
  return {
    source: backend ? 'backend' : 'real',
    backend,
  };
};

export default api;
