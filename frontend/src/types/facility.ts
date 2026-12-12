// Facility Types
export type FacilityType = 
  // Primary Care
  | 'pharmacy'
  | 'gp_surgery'
  | 'dental'
  | 'optician'
  // Urgent & Emergency Care
  | 'hospital'
  | 'a_and_e'
  | 'urgent_treatment_centre'
  | 'minor_injuries'
  | 'walk_in_centre'
  | 'clinic'
  | 'urgent_care'
  | 'nhs_111'
  | 'defibrillator'
  // Mental Health Services
  | 'mental_health'
  | 'cmht'
  | 'psychiatric_ward'
  // Support Services
  | 'blood_donation'
  | 'sexual_health'
  | 'ambulance_station'
  | 'laboratory'
  // Care Services
  | 'care_home'
  | 'nursing_home';

export interface Location {
  latitude: number;
  longitude: number;
  address_line_1?: string;
  address_line_2?: string;
  city?: string;
  county?: string;
  postcode?: string;
  /** Nearest postcode to the map position, not from the provider's own address */
  postcode_estimated?: boolean;
  formatted_address?: string;
}

export interface DayHours {
  day: string;
  open_time?: string;
  close_time?: string;
  is_closed: boolean;
  is_24_hours: boolean;
  /** Pre-formatted text for the day, e.g. split shifts "09:00–12:30, 14:00–17:30" */
  display?: string;
}

export interface OperatingHours {
  monday?: DayHours;
  tuesday?: DayHours;
  wednesday?: DayHours;
  thursday?: DayHours;
  friday?: DayHours;
  saturday?: DayHours;
  sunday?: DayHours;
  bank_holidays?: string;
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  category?: string;
}

export interface Facility {
  id: string;
  name: string;
  type: FacilityType;
  location: Location;
  distance_km?: number;
  distance_miles?: number;
  is_open?: boolean;
  phone?: string;
  website?: string;
  rating?: number;
  total_reviews?: number;
  key_services: string[];
  ods_code?: string;
  nhs_url?: string;
  /** Raw OpenStreetMap opening_hours value, when the source has one */
  opening_hours_raw?: string;
}

export interface FacilityDetails extends Facility {
  website?: string;
  email?: string;
  fax?: string;
  operating_hours?: OperatingHours;
  services: Service[];
  accepting_new_patients?: boolean;
  patient_group?: string;
  parking_available?: boolean;
  wheelchair_accessible?: boolean;
  induction_loop?: boolean;
  google_place_id?: string;
  photos: string[];
  reviews: Review[];
  walk_time_minutes?: number;
  drive_time_minutes?: number;
}

export interface Review {
  author_name: string;
  rating: number;
  text: string;
  time: number;
  relative_time_description: string;
}

export interface FacilityListResponse {
  facilities: Facility[];
  total: number;
  page: number;
  per_page: number;
  has_more: boolean;
  search_location?: Location;
}

// Facility type metadata
export const FACILITY_TYPES: Record<FacilityType, { label: string; icon: string; color: string; category: string }> = {
  // Primary Care
  pharmacy: { label: 'Pharmacy', icon: '💊', color: '#007F3B', category: 'Primary Care' },
  gp_surgery: { label: 'GP Surgery', icon: '🩺', color: '#0E7C6B', category: 'Primary Care' },
  dental: { label: 'Dental Practice', icon: '🦷', color: '#5CCFB4', category: 'Primary Care' },
  optician: { label: 'Optician', icon: '👓', color: '#00A499', category: 'Primary Care' },
  
  // Urgent & Emergency Care
  hospital: { label: 'Hospital', icon: '🏥', color: '#ED8B00', category: 'Urgent & Emergency' },
  a_and_e: { label: 'A&E Department', icon: '🚨', color: '#DA291C', category: 'Urgent & Emergency' },
  urgent_treatment_centre: { label: 'Urgent Treatment Centre', icon: '⚡', color: '#DA291C', category: 'Urgent & Emergency' },
  minor_injuries: { label: 'Minor Injuries Unit', icon: '🩹', color: '#ED8B00', category: 'Urgent & Emergency' },
  walk_in_centre: { label: 'Walk-in Centre', icon: '🚶', color: '#12A189', category: 'Urgent & Emergency' },
  clinic: { label: 'Clinic', icon: '🩺', color: '#0B4F46', category: 'Primary Care' },
  urgent_care: { label: 'Urgent Care', icon: '🚑', color: '#DA291C', category: 'Urgent & Emergency' },
  nhs_111: { label: 'NHS 111', icon: '📞', color: '#0E7C6B', category: 'Urgent & Emergency' },
  defibrillator: { label: 'Defibrillator', icon: '❤️', color: '#DA291C', category: 'Urgent & Emergency' },
  
  // Mental Health Services
  mental_health: { label: 'Mental Health', icon: '🧠', color: '#AE2573', category: 'Mental Health' },
  cmht: { label: 'Community Mental Health', icon: '🤝', color: '#AE2573', category: 'Mental Health' },
  psychiatric_ward: { label: 'Psychiatric Ward', icon: '🏨', color: '#7C2855', category: 'Mental Health' },
  
  // Support Services
  blood_donation: { label: 'Blood Donation', icon: '🩸', color: '#DA291C', category: 'Support Services' },
  sexual_health: { label: 'Sexual Health Clinic', icon: '🩺', color: '#AE2573', category: 'Primary Care' },
  ambulance_station: { label: 'Ambulance Station', icon: '🚑', color: '#007F3B', category: 'Support Services' },
  laboratory: { label: 'Laboratory', icon: '🔬', color: '#5CCFB4', category: 'Support Services' },
  
  // Care Services
  care_home: { label: 'Care Home', icon: '🏠', color: '#00A499', category: 'Care Services' },
  nursing_home: { label: 'Nursing Home', icon: '👴', color: '#00A499', category: 'Care Services' },
};

// Service categories for organization
export const SERVICE_CATEGORIES = {
  'Primary Care': {
    label: 'Primary Care',
    description: 'GP, Pharmacy, Dental & Optician',
    color: '#0E7C6B',
    icon: '🩺',
  },
  'Urgent & Emergency': {
    label: 'Urgent & Emergency',
    description: 'A&E, UTC, Walk-in & NHS 111',
    color: '#DA291C',
    icon: '🚨',
  },
  'Mental Health': {
    label: 'Mental Health',
    description: 'CMHT, Inpatient & Support',
    color: '#AE2573',
    icon: '🧠',
  },
  'Support Services': {
    label: 'Support Services',
    description: 'Blood, Ambulance & Labs',
    color: '#007F3B',
    icon: '🩸',
  },
  'Care Services': {
    label: 'Care Services',
    description: 'Care Homes & Nursing',
    color: '#00A499',
    icon: '🏠',
  },
};
