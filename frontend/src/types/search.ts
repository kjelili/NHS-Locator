import { Facility, FacilityType, Location } from './facility';

export interface SearchFilters {
  facility_types: FacilityType[];
  services: string[];
  open_now: boolean;
  open_24_hours: boolean;
  /** Open until 8pm or later today */
  open_late?: boolean;
  /** Opens on Sundays */
  open_sunday?: boolean;
  open_after?: string;
  wheelchair_accessible?: boolean;
  induction_loop?: boolean;
  parking_available?: boolean;
  accepting_new_patients?: boolean;
  max_distance_km?: number;
  min_rating?: number;
}

export interface SearchQuery {
  query?: string;
  latitude?: number;
  longitude?: number;
  postcode?: string;
  address?: string;
  radius_km: number;
  filters?: SearchFilters;
  page: number;
  per_page: number;
  sort_by: string;
}

export interface AutocompleteResult {
  text: string;
  type: 'facility' | 'service' | 'location' | 'facility_type' | 'query';
  subtext?: string;
  facility_id?: string;
  facility_type?: FacilityType;
  location?: Location;
  score: number;
}

export interface AutocompleteResponse {
  suggestions: AutocompleteResult[];
  query: string;
}

export interface SearchResponse {
  facilities: Facility[];
  total: number;
  page: number;
  per_page: number;
  has_more: boolean;
  query?: string;
  search_location?: Location;
  radius_km: number;
  interpreted_query?: string;
  suggested_filters: string[];
  related_searches: string[];
}

export const DEFAULT_FILTERS: SearchFilters = {
  facility_types: [],
  services: [],
  open_now: false,
  open_24_hours: false,
};

export const DEFAULT_SEARCH_QUERY: SearchQuery = {
  radius_km: 10,
  page: 1,
  per_page: 20,
  sort_by: 'distance',
};

// Service categories for filtering
export const SERVICE_CATEGORIES = [
  { id: 'prescription', name: 'Prescription Collection', category: 'pharmacy' },
  { id: 'flu_vaccination', name: 'Flu Vaccination', category: 'vaccination' },
  { id: 'covid_vaccination', name: 'COVID Vaccination', category: 'vaccination' },
  { id: 'blood_pressure', name: 'Blood Pressure Check', category: 'health_check' },
  { id: 'blood_test', name: 'Blood Test', category: 'health_check' },
  { id: 'minor_ailments', name: 'Minor Ailments Service', category: 'pharmacy' },
  { id: 'emergency_contraception', name: 'Emergency Contraception', category: 'pharmacy' },
  { id: 'travel_vaccinations', name: 'Travel Vaccinations', category: 'vaccination' },
  { id: 'smoking_cessation', name: 'Smoking Cessation', category: 'support' },
  { id: 'new_patient', name: 'New Patient Registration', category: 'gp' },
  { id: '24_hour', name: '24 Hour Service', category: 'availability' },
  { id: 'weekend', name: 'Weekend Opening', category: 'availability' },
  { id: 'late_night', name: 'Late Night Opening', category: 'availability' },
];
