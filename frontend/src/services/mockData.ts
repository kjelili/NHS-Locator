/**
 * CareLocator UK - Mock Data Service
 * Provides realistic demo data for standalone operation without backend
 */

import { Facility, FacilityDetails, FacilityType } from '../types/facility';
import { SearchResponse, AutocompleteResponse, AutocompleteResult } from '../types/search';

// UK Cities with coordinates
export const UK_CITIES = {
  'London': { lat: 51.5074, lng: -0.1278 },
  'Manchester': { lat: 53.4808, lng: -2.2426 },
  'Birmingham': { lat: 52.4862, lng: -1.8904 },
  'Leeds': { lat: 53.8008, lng: -1.5491 },
  'Liverpool': { lat: 53.4084, lng: -2.9916 },
  'Bristol': { lat: 51.4545, lng: -2.5879 },
  'Newcastle upon Tyne': { lat: 54.9783, lng: -1.6178 },
  'Sheffield': { lat: 53.3811, lng: -1.4701 },
  'Edinburgh': { lat: 55.9533, lng: -3.1883 },
  'Glasgow': { lat: 55.8642, lng: -4.2518 },
};

// Street names for generating realistic addresses
const streetNames = [
  'High Street', 'Station Road', 'Main Street', 'Church Lane', 'Victoria Road',
  'Queen Street', 'King Street', 'Market Square', 'Park Road', 'New Road',
  'Mill Lane', 'Church Street', 'The Green', 'Manor Road', 'School Lane',
  'North Road', 'South Street', 'West End', 'East Avenue', 'Bridge Street',
];

// Pharmacy names
const pharmacyNames = [
  'Boots Pharmacy', 'Lloyds Pharmacy', 'Well Pharmacy', 'Superdrug Pharmacy',
  'Rowlands Pharmacy', 'Day Lewis Pharmacy', 'Tesco Pharmacy', 'Sainsbury\'s Pharmacy',
  'Asda Pharmacy', 'Morrisons Pharmacy', 'Co-op Pharmacy', 'Village Pharmacy',
  'Healthcare Pharmacy', 'Community Pharmacy', 'Family Pharmacy', 'Town Pharmacy',
];

// GP Surgery names
const gpNames = [
  'Medical Centre', 'Health Centre', 'Medical Practice', 'Family Practice',
  'Health Partnership', 'Group Practice', 'Surgery', 'Medical Group',
  'Primary Care Centre', 'Healthcare Centre', 'Wellness Centre', 'Community Health',
];

const gpPrefixes = [
  'Riverside', 'Oakwood', 'Greenfield', 'Valley', 'Hillside', 'Lakeside',
  'Park View', 'Meadow', 'Woodland', 'Springwell', 'Ashford', 'Beacon',
  'Central', 'City', 'Town', 'Village', 'Manor', 'Royal', 'St. Mary\'s',
];

// Hospital names
const hospitalNames = [
  'Royal Infirmary', 'General Hospital', 'University Hospital', 'City Hospital',
  'Medical Centre', 'Community Hospital', 'Teaching Hospital', 'Memorial Hospital',
];

// Services for different facility types
const pharmacyServices = [
  'Prescription Dispensing', 'Flu Vaccination', 'Blood Pressure Check',
  'NHS Health Check', 'Minor Ailments Service', 'Travel Vaccinations',
  'Emergency Contraception', 'Medicine Reviews', 'Stop Smoking Service',
  'COVID-19 Vaccination', 'Delivery Service', 'Healthy Living Advice',
];

const gpServices = [
  'General Consultations', 'Online Booking', 'Video Consultations',
  'Extended Hours', 'Minor Surgery', 'Health Checks', 'Vaccinations',
  'Cervical Screening', 'Maternity Services', 'Mental Health Support',
  'Chronic Disease Management', 'Child Health Clinic', 'Physiotherapy',
];

// Calculate distance between two points (Haversine formula)
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Generate random offset for coordinates
function randomOffset(max: number = 0.03): number {
  return (Math.random() - 0.5) * 2 * max;
}

// Get random item from array
function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Get random number in range
function randomInRange(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Generate a unique ID
function generateId(): string {
  return `nhs_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

// Get nearest city name for a location
function getNearestCity(lat: number, lng: number): string {
  let nearest = 'London';
  let minDist = Infinity;
  
  Object.entries(UK_CITIES).forEach(([city, coords]) => {
    const dist = calculateDistance(lat, lng, coords.lat, coords.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = city;
    }
  });
  
  return nearest;
}

// Generate a phone number
function generatePhone(): string {
  const area = ['0191', '0161', '0121', '0113', '0151', '0117', '0114', '0131', '0141', '020'][
    Math.floor(Math.random() * 10)
  ];
  return `${area} ${randomInRange(200, 999)} ${randomInRange(1000, 9999)}`;
}

// Generate a realistic address
function generateAddress(city: string): string {
  const number = randomInRange(1, 200);
  const street = randomItem(streetNames);
  const postcode = `${city.substring(0, 2).toUpperCase()}${randomInRange(1, 20)} ${randomInRange(1, 9)}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`;
  return `${number} ${street}, ${city}, ${postcode}`;
}

// Generate mock facility
function generateFacility(
  type: FacilityType,
  baseLat: number,
  baseLng: number,
  _index: number
): Facility {
  const lat = baseLat + randomOffset(0.02);
  const lng = baseLng + randomOffset(0.02);
  const city = getNearestCity(lat, lng);
  const distance = calculateDistance(baseLat, baseLng, lat, lng);
  
  let name: string;
  let services: string[];
  
  switch (type) {
    case 'pharmacy':
      name = randomItem(pharmacyNames);
      services = pharmacyServices.slice(0, randomInRange(3, 6));
      break;
    case 'gp_surgery':
      name = `${randomItem(gpPrefixes)} ${randomItem(gpNames)}`;
      services = gpServices.slice(0, randomInRange(4, 8));
      break;
    case 'hospital':
    case 'urgent_care':
      name = `${city} ${randomItem(hospitalNames)}`;
      services = ['Emergency Care', '24 Hour A&E', 'Urgent Treatment Centre'];
      break;
    case 'walk_in_centre':
      name = `${city} Walk-in Centre`;
      services = ['Minor Injuries', 'Minor Illnesses', 'No Appointment Needed'];
      break;
    case 'dental':
      name = `${randomItem(gpPrefixes)} Dental Practice`;
      services = ['NHS Dentistry', 'Emergency Appointments', 'Hygienist Services'];
      break;
    default:
      name = `${city} Healthcare Facility`;
      services = ['General Healthcare'];
  }
  
  const isOpen = Math.random() > 0.3;
  const rating = Math.round((3.5 + Math.random() * 1.5) * 10) / 10;
  
  return {
    id: generateId(),
    name,
    type,
    location: {
      latitude: lat,
      longitude: lng,
      address_line_1: generateAddress(city).split(',')[0],
      city,
      postcode: generateAddress(city).split(', ').pop() || '',
      formatted_address: generateAddress(city),
    },
    distance_km: Math.round(distance * 100) / 100,
    distance_miles: Math.round(distance * 0.621371 * 100) / 100,
    is_open: isOpen,
    phone: generatePhone(),
    rating,
    total_reviews: randomInRange(10, 500),
    key_services: services.slice(0, 3),
  };
}

// Generate detailed facility info
function generateFacilityDetails(facility: Facility): FacilityDetails {
  const type = facility.type;
  let services: { id: string; name: string; description?: string }[] = [];
  
  switch (type) {
    case 'pharmacy':
      services = pharmacyServices.map(s => ({ id: s.toLowerCase().replace(/ /g, '_'), name: s }));
      break;
    case 'gp_surgery':
      services = gpServices.map(s => ({ id: s.toLowerCase().replace(/ /g, '_'), name: s }));
      break;
    default:
      services = facility.key_services.map(s => ({ id: s.toLowerCase().replace(/ /g, '_'), name: s }));
  }
  
  const reviews = Array.from({ length: randomInRange(3, 10) }, (_, i) => ({
    author_name: `User ${i + 1}`,
    rating: randomInRange(3, 5),
    text: 'Great service and friendly staff. Would recommend to anyone.',
    time: Date.now() - randomInRange(1, 365) * 24 * 60 * 60 * 1000,
    relative_time_description: `${randomInRange(1, 12)} months ago`,
  }));
  
  return {
    ...facility,
    website: `https://www.nhs.uk/services/${facility.type}/${facility.id}`,
    email: `info@${facility.name.toLowerCase().replace(/ /g, '')}.nhs.uk`,
    operating_hours: {
      monday: { day: 'Monday', open_time: '08:00', close_time: '18:00', is_closed: false, is_24_hours: false },
      tuesday: { day: 'Tuesday', open_time: '08:00', close_time: '18:00', is_closed: false, is_24_hours: false },
      wednesday: { day: 'Wednesday', open_time: '08:00', close_time: '18:00', is_closed: false, is_24_hours: false },
      thursday: { day: 'Thursday', open_time: '08:00', close_time: '18:00', is_closed: false, is_24_hours: false },
      friday: { day: 'Friday', open_time: '08:00', close_time: '18:00', is_closed: false, is_24_hours: false },
      saturday: { day: 'Saturday', open_time: '09:00', close_time: '13:00', is_closed: false, is_24_hours: false },
      sunday: { day: 'Sunday', is_closed: true, is_24_hours: false },
    },
    services: services.slice(0, randomInRange(5, 12)),
    accepting_new_patients: type === 'gp_surgery' ? Math.random() > 0.3 : undefined,
    parking_available: Math.random() > 0.4,
    wheelchair_accessible: Math.random() > 0.2,
    induction_loop: Math.random() > 0.5,
    photos: [],
    reviews,
    walk_time_minutes: Math.round(facility.distance_km! * 12),
    drive_time_minutes: Math.round(facility.distance_km! * 2),
  };
}

// ============================================
// MOCK API SERVICE
// ============================================

class MockDataService {
  private facilityCache: Map<string, Facility> = new Map();
  
  async searchFacilities(
    latitude: number,
    longitude: number,
    facilityType?: FacilityType,
    radiusKm: number = 10,
    query?: string
  ): Promise<SearchResponse> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 500));
    
    const types: FacilityType[] = facilityType 
      ? [facilityType] 
      : ['pharmacy', 'gp_surgery', 'walk_in_centre', 'urgent_care', 'hospital', 'dental'];
    
    let facilities: Facility[] = [];
    
    types.forEach(type => {
      const count = type === 'pharmacy' ? randomInRange(8, 15) :
                    type === 'gp_surgery' ? randomInRange(5, 10) :
                    randomInRange(2, 5);
      
      for (let i = 0; i < count; i++) {
        const facility = generateFacility(type, latitude, longitude, i);
        if (facility.distance_km! <= radiusKm) {
          facilities.push(facility);
          this.facilityCache.set(facility.id, facility);
        }
      }
    });
    
    // Filter by query if provided
    if (query) {
      const queryLower = query.toLowerCase();
      facilities = facilities.filter(f => 
        f.name.toLowerCase().includes(queryLower) ||
        f.type.toLowerCase().includes(queryLower) ||
        f.key_services.some(s => s.toLowerCase().includes(queryLower))
      );
    }
    
    // Sort by distance
    facilities.sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0));
    
    return {
      facilities: facilities.slice(0, 20),
      total: facilities.length,
      page: 1,
      per_page: 20,
      has_more: facilities.length > 20,
      radius_km: radiusKm,
      suggested_filters: ['Open now', '24 hours', 'Wheelchair accessible'],
      related_searches: ['pharmacy near me', 'GP surgery', 'walk-in centre'],
    };
  }
  
  async quickSearch(
    type: string,
    latitude: number,
    longitude: number,
    radiusKm: number = 10
  ): Promise<Facility[]> {
    // Normalize the search type (lowercase, handle spaces)
    const normalizedType = type.toLowerCase().trim();
    
    const typeMap: Record<string, FacilityType> = {
      // Primary Care
      'pharmacy': 'pharmacy',
      'gp': 'gp_surgery',
      'gp_surgery': 'gp_surgery',
      'dental': 'dental',
      'dentist': 'dental',
      'optician': 'optician',
      'optometrist': 'optician',
      
      // Urgent & Emergency
      'hospital': 'hospital',
      'a&e': 'a_and_e',
      'a_and_e': 'a_and_e',
      'accident emergency': 'a_and_e',
      'accident and emergency': 'a_and_e',
      'emergency': 'a_and_e',
      'urgent': 'urgent_care',
      'urgent care': 'urgent_care',
      'urgent_care': 'urgent_care',
      'utc': 'urgent_treatment_centre',
      'urgent treatment centre': 'urgent_treatment_centre',
      'minor injuries': 'minor_injuries',
      'miu': 'minor_injuries',
      'walk_in': 'walk_in_centre',
      'walk_in_centre': 'walk_in_centre',
      'walk in': 'walk_in_centre',
      'walk in centre': 'walk_in_centre',
      'walk-in': 'walk_in_centre',
      'nhs 111': 'nhs_111',
      '111': 'nhs_111',
      
      // Mental Health
      'mental': 'mental_health',
      'mental health': 'mental_health',
      'mental_health': 'mental_health',
      'cmht': 'cmht',
      'community mental health': 'cmht',
      'psychiatric': 'psychiatric_ward',
      
      // Support Services
      'blood': 'blood_donation',
      'blood donation': 'blood_donation',
      'ambulance': 'ambulance_station',
      'ambulance station': 'ambulance_station',
      'laboratory': 'laboratory',
      'lab': 'laboratory',
      
      // Care Services
      'care': 'care_home',
      'care home': 'care_home',
      'care_home': 'care_home',
      'nursing': 'nursing_home',
      'nursing home': 'nursing_home',
      'nursing_home': 'nursing_home',
    };
    
    // Default to gp_surgery if type not found (safer than pharmacy)
    const facilityType = typeMap[normalizedType] || 'gp_surgery';
    const response = await this.searchFacilities(latitude, longitude, facilityType, radiusKm);
    return response.facilities;
  }
  
  async getFacilityDetails(
    facilityId: string,
    latitude?: number,
    longitude?: number
  ): Promise<FacilityDetails | null> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 300 + Math.random() * 300));
    
    let facility = this.facilityCache.get(facilityId);
    
    if (!facility) {
      // Generate a mock facility if not in cache
      const types: FacilityType[] = ['pharmacy', 'gp_surgery', 'walk_in_centre', 'hospital'];
      facility = generateFacility(
        randomItem(types),
        latitude || 54.9783,
        longitude || -1.6178,
        0
      );
      facility.id = facilityId;
      this.facilityCache.set(facilityId, facility);
    }
    
    return generateFacilityDetails(facility);
  }
  
  async getAutocomplete(
    query: string,
    _latitude?: number,
    _longitude?: number
  ): Promise<AutocompleteResponse> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 200));
    
    const suggestions: AutocompleteResult[] = [];
    const queryLower = query.toLowerCase();
    
    // Facility type suggestions
    const typeNames: { type: FacilityType; label: string }[] = [
      { type: 'pharmacy', label: 'Pharmacy' },
      { type: 'gp_surgery', label: 'GP Surgery' },
      { type: 'walk_in_centre', label: 'Walk-in Centre' },
      { type: 'urgent_care', label: 'Urgent Care' },
      { type: 'hospital', label: 'Hospital' },
      { type: 'dental', label: 'Dental Practice' },
    ];
    
    typeNames.forEach(({ type, label }) => {
      if (label.toLowerCase().includes(queryLower)) {
        suggestions.push({
          text: label,
          type: 'facility_type',
          subtext: 'Facility type',
          facility_type: type,
          score: 90,
        });
      }
    });
    
    // Service suggestions
    const services = [...pharmacyServices, ...gpServices];
    services.forEach(service => {
      if (service.toLowerCase().includes(queryLower)) {
        suggestions.push({
          text: service,
          type: 'service',
          subtext: 'Service',
          score: 80,
        });
      }
    });
    
    // Location suggestions
    Object.keys(UK_CITIES).forEach(city => {
      if (city.toLowerCase().includes(queryLower)) {
        suggestions.push({
          text: city,
          type: 'location',
          subtext: 'Location',
          location: {
            latitude: UK_CITIES[city as keyof typeof UK_CITIES].lat,
            longitude: UK_CITIES[city as keyof typeof UK_CITIES].lng,
          },
          score: 70,
        });
      }
    });
    
    // Sort by score and limit
    suggestions.sort((a, b) => b.score - a.score);
    
    return {
      suggestions: suggestions.slice(0, 8),
      query,
    };
  }
  
  async getLocationName(latitude: number, longitude: number): Promise<string> {
    await new Promise(resolve => setTimeout(resolve, 100));
    return getNearestCity(latitude, longitude);
  }
  
  async geocode(address: string): Promise<{ latitude: number; longitude: number; name: string }> {
    await new Promise(resolve => setTimeout(resolve, 200));
    
    // Try to find a matching city
    const addressLower = address.toLowerCase();
    for (const [city, coords] of Object.entries(UK_CITIES)) {
      if (addressLower.includes(city.toLowerCase())) {
        return {
          latitude: coords.lat + randomOffset(0.01),
          longitude: coords.lng + randomOffset(0.01),
          name: city,
        };
      }
    }
    
    // Default to London
    return {
      latitude: 51.5074 + randomOffset(0.01),
      longitude: -0.1278 + randomOffset(0.01),
      name: 'London',
    };
  }
}

export const mockDataService = new MockDataService();
export default mockDataService;
