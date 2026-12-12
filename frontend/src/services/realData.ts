/**
 * MyCareLocator - Real Data Service
 * Fetches actual NHS facility data from free public APIs
 * 
 * Data Sources:
 * - NHS ODS (Organisation Data Service) - https://directory.spineservices.nhs.uk
 * - OpenStreetMap Overpass API - Healthcare facilities
 * - postcodes.io - UK postcode lookup
 */

import { dedupeFacilities } from '../utils/dedupe';
import { fillMissingPostcodes } from './postcodeFill';
import { isOpenAt, weeklyHours } from '../utils/openingHours';
import { fillPhonesFromGoogle, googlePhoneLookupEnabled } from './googlePhones';
import { searchSnapshot } from './healthSnapshot';
import { Facility, FacilityDetails, FacilityType } from '../types/facility';
import { SearchResponse, AutocompleteResponse, AutocompleteResult } from '../types/search';

// API Endpoints - Multiple Overpass servers for reliability
const OVERPASS_SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const POSTCODES_API = 'https://api.postcodes.io';
const NOMINATIM_API = 'https://nominatim.openstreetmap.org';

// Cache for facilities to avoid repeated API calls
const facilityCache = new Map<string, Facility>();
const searchCache = new Map<string, { data: Facility[]; timestamp: number }>();
const phoneCache = new Map<string, string | null>(); // Cache phone lookups
const addressCache = new Map<string, { address?: string; city?: string; postcode?: string } | null>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes
const MAX_RETRIES = 2; // per server, live fallback only

/**
 * Reverse geocode coordinates to get address
 * Uses Nominatim API
 */
async function reverseGeocode(lat: number, lon: number): Promise<{
  address_line_1?: string;
  city?: string;
  postcode?: string;
  formatted_address?: string;
} | null> {
  const cacheKey = `${lat.toFixed(5)}-${lon.toFixed(5)}`;
  
  // Check cache first
  if (addressCache.has(cacheKey)) {
    const cached = addressCache.get(cacheKey);
    if (cached) {
      return {
        address_line_1: cached.address,
        city: cached.city,
        postcode: cached.postcode,
        formatted_address: [cached.address, cached.city, cached.postcode].filter(Boolean).join(', '),
      };
    }
    return null;
  }
  
  try {
    const url = `${NOMINATIM_API}/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`;
    
    const response = await fetch(url, {
      headers: { 'Accept': 'application/json' },
    });
    
    if (!response.ok) {
      addressCache.set(cacheKey, null);
      return null;
    }
    
    const data = await response.json();
    
    if (data?.address) {
      const addr = data.address;
      const houseNumber = addr.house_number || '';
      const road = addr.road || addr.street || '';
      const addressLine = [houseNumber, road].filter(Boolean).join(' ') || undefined;
      const city = addr.city || addr.town || addr.village || addr.suburb || addr.county;
      const postcode = addr.postcode;
      
      const result = {
        address: addressLine,
        city,
        postcode,
      };
      
      addressCache.set(cacheKey, result);
      
      return {
        address_line_1: addressLine,
        city,
        postcode,
        formatted_address: [addressLine, city, postcode].filter(Boolean).join(', '),
      };
    }
    
    addressCache.set(cacheKey, null);
    return null;
  } catch (error) {
    console.warn('Reverse geocode error:', error);
    addressCache.set(cacheKey, null);
    return null;
  }
}

/**
 * NHS/Healthcare Service Result Type
 */
interface NHSServiceResult {
  OrganisationName?: string;
  OrganisationTypeId?: string;
  Address1?: string;
  Address2?: string;
  Address3?: string;
  City?: string;
  County?: string;
  Postcode?: string;
  Phone?: string;
  Email?: string;
  Website?: string;
  Latitude?: number;
  Longitude?: number;
  Distance?: number;
}

/**
 * Search NHS Choices/Directory for facilities using free endpoint
 * Uses NHS UK website search which doesn't require API key
 */
async function searchNHSDirectory(
  latitude: number,
  longitude: number,
  searchType: string,
  _radiusKm: number = 10
): Promise<NHSServiceResult[]> {
  try {
    // Map our types to NHS service search paths
    const serviceTypeMap: Record<string, { path: string; query: string }> = {
      'gp_surgery': { path: 'find-a-gp', query: 'gp' },
      'pharmacy': { path: 'find-a-pharmacy', query: 'pharmacy' },
      'hospital': { path: 'other-services', query: 'hospital' },
      'dental': { path: 'find-a-dentist', query: 'dentist' },
      'optician': { path: 'find-an-optician', query: 'optician' },
      'walk_in_centre': { path: 'minor-injuries-unit', query: 'walk-in' },
      'urgent_care': { path: 'urgent-care', query: 'urgent care' },
      'a_and_e': { path: 'accident-and-emergency-services', query: 'a&e' },
      'mental_health': { path: 'mental-health', query: 'mental health' },
      'care_home': { path: 'care-homes', query: 'care home' },
    };
    
    const serviceInfo = serviceTypeMap[searchType] || { path: 'other-services', query: searchType };
    
    // Try NHS service search API (public endpoint)
    const searchUrl = `https://www.nhs.uk/service-search/${serviceInfo.path}/results?latitude=${latitude}&longitude=${longitude}&ResultsView=json`;
    
    console.log('🏥 Searching NHS Directory for:', serviceInfo.query, 'near', latitude.toFixed(4), longitude.toFixed(4));
    
    const response = await fetch(searchUrl, {
      headers: {
        'Accept': 'application/json, text/html',
      },
    });
    
    if (!response.ok) {
      console.log('⚠️ NHS Directory returned:', response.status, '- trying Nominatim...');
      return await searchNominatimHealthcare(latitude, longitude, searchType);
    }
    
    const contentType = response.headers.get('content-type') || '';
    
    // Check if response is JSON
    if (contentType.includes('application/json')) {
      const data = await response.json();
      
      const results: NHSServiceResult[] = [];
      const items = data?.results || data?.value || data?.services || [];
      
      for (const item of items) {
        results.push({
          OrganisationName: item.OrganisationName || item.name || item.organisationName || item.Name,
          Address1: item.Address1 || item.address?.line1 || item.AddressLine1,
          Address2: item.Address2 || item.address?.line2 || item.AddressLine2,
          City: item.City || item.address?.city || item.address?.town || item.Town,
          Postcode: item.Postcode || item.address?.postcode || item.PostCode,
          Phone: item.Phone || item.phone || item.telephone || item.Telephone || item.contact?.telephone,
          Website: item.Website || item.website || item.url || item.URL,
          Latitude: item.Latitude || item.latitude || item.geocode?.latitude || item.Geocode?.Latitude,
          Longitude: item.Longitude || item.longitude || item.geocode?.longitude || item.Geocode?.Longitude,
        });
      }
      
      console.log('✅ NHS Directory returned', results.length, 'services');
      return results;
    }
    
    // If HTML response, try Nominatim as fallback
    console.log('⚠️ NHS returned HTML instead of JSON - trying Nominatim...');
    return await searchNominatimHealthcare(latitude, longitude, searchType);
    
  } catch (error) {
    console.log('⚠️ NHS Directory error:', error, '- trying Nominatim...');
    return await searchNominatimHealthcare(latitude, longitude, searchType);
  }
}

/**
 * Search Nominatim for healthcare facilities with additional details
 * This is a fallback that uses OpenStreetMap's search with structured data
 */
async function searchNominatimHealthcare(
  latitude: number,
  longitude: number,
  searchType: string
): Promise<NHSServiceResult[]> {
  try {
    const searchTerms: Record<string, string[]> = {
      'gp_surgery': ['GP surgery', 'medical centre', 'doctor surgery', 'health centre'],
      'pharmacy': ['pharmacy', 'chemist', 'Boots', 'Lloyds Pharmacy'],
      'hospital': ['hospital', 'NHS hospital', 'medical centre'],
      'dental': ['dentist', 'dental practice', 'dental surgery'],
      'optician': ['optician', 'optometrist', 'Specsavers', 'Vision Express'],
      'walk_in_centre': ['walk-in centre', 'walk in clinic', 'NHS walk-in'],
      'urgent_care': ['urgent care', 'urgent treatment centre', 'UTC'],
      'a_and_e': ['A&E', 'accident emergency', 'emergency department'],
      'mental_health': ['mental health', 'CMHT', 'psychiatric'],
      'care_home': ['care home', 'nursing home', 'residential care'],
    };
    
    const queries = searchTerms[searchType] || ['healthcare', 'medical'];
    const allResults: NHSServiceResult[] = [];
    const seenLocations = new Set<string>();
    
    // Try multiple search terms for better coverage
    for (const query of queries.slice(0, 2)) { // Limit to 2 queries to avoid rate limiting
      const url = `${NOMINATIM_API}/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&extratags=1&limit=20&viewbox=${longitude-0.15},${latitude+0.15},${longitude+0.15},${latitude-0.15}&bounded=1`;
      
      console.log('🗺️ Searching Nominatim for:', query);
      
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
        },
      });
      
      if (!response.ok) {
        console.log('⚠️ Nominatim returned:', response.status);
        continue;
      }
      
      const data = await response.json();
      
      for (const item of data) {
        // Deduplicate by location
        const locKey = `${parseFloat(item.lat).toFixed(4)}-${parseFloat(item.lon).toFixed(4)}`;
        if (seenLocations.has(locKey)) continue;
        seenLocations.add(locKey);
        
        // Extract name properly
        let name = item.name;
        if (!name && item.display_name) {
          // Get the first meaningful part of display_name
          const parts = item.display_name.split(',');
          name = parts[0]?.trim();
        }
        
        if (!name) continue; // Skip if no name
        
        allResults.push({
          OrganisationName: name,
          Address1: [item.address?.house_number, item.address?.road].filter(Boolean).join(' ') || undefined,
          City: item.address?.city || item.address?.town || item.address?.village || item.address?.suburb,
          Postcode: item.address?.postcode,
          Phone: item.extratags?.phone || item.extratags?.['contact:phone'],
          Website: item.extratags?.website || item.extratags?.['contact:website'],
          Latitude: parseFloat(item.lat),
          Longitude: parseFloat(item.lon),
        });
      }
      
      // Small delay between requests
      await new Promise(r => setTimeout(r, 300));
    }
    
    console.log('✅ Nominatim returned', allResults.length, 'unique results');
    return allResults;
  } catch (error) {
    console.log('⚠️ Nominatim search error:', error);
    return [];
  }
}

/**
 * Find best matching NHS service for a facility
 */
function findMatchingNHSService(
  facility: Facility,
  nhsServices: NHSServiceResult[]
): NHSServiceResult | null {
  if (!nhsServices.length) return null;
  
  const facilityName = facility.name.toLowerCase();
  const facilityPostcode = facility.location.postcode?.toLowerCase();
  const facilityLat = facility.location.latitude;
  const facilityLon = facility.location.longitude;
  
  // Check if facility has a "real" name or a generated one
  const hasGeneratedName = facilityName.includes(' at ') || 
                           facilityName.match(/^\w+ (pharmacy|gp surgery|dental|hospital|optician)/i) ||
                           facilityName.includes('(') && facilityName.includes(')');
  
  // For facilities with real names, try exact name match first
  if (!hasGeneratedName) {
    for (const service of nhsServices) {
      const serviceName = (service.OrganisationName || '').toLowerCase();
      if (serviceName === facilityName) {
        return service;
      }
    }
    
    // Try partial name match for real names
    for (const service of nhsServices) {
      const serviceName = (service.OrganisationName || '').toLowerCase();
      const facilityWords = facilityName.split(/\s+/).filter(w => w.length > 3);
      const serviceWords = serviceName.split(/\s+/).filter(w => w.length > 3);
      
      const matchingWords = facilityWords.filter(w => 
        serviceWords.some(sw => sw.includes(w) || w.includes(sw))
      );
      
      if (matchingWords.length >= 2) {
        return service;
      }
    }
  }
  
  // Try postcode match (works for both real and generated names)
  if (facilityPostcode) {
    for (const service of nhsServices) {
      const servicePostcode = (service.Postcode || '').toLowerCase();
      if (servicePostcode && servicePostcode.replace(/\s/g, '') === facilityPostcode.replace(/\s/g, '')) {
        return service;
      }
    }
  }
  
  // Try address-based match for generated names
  if (hasGeneratedName && facility.location.address_line_1) {
    const facilityStreet = facility.location.address_line_1.toLowerCase();
    for (const service of nhsServices) {
      const serviceAddress = (service.Address1 || '').toLowerCase();
      if (serviceAddress && facilityStreet.includes(serviceAddress.split(' ').slice(-2).join(' '))) {
        return service;
      }
    }
  }
  
  // Try distance-based match (closest facility within range)
  // Use larger threshold for facilities with generated names
  const distanceThreshold = hasGeneratedName ? 0.15 : 0.2; // 150m for generated, 200m for real
  let closestService: NHSServiceResult | null = null;
  let closestDistance = distanceThreshold;
  
  for (const service of nhsServices) {
    if (service.Latitude && service.Longitude) {
      const distance = calculateDistance(facilityLat, facilityLon, service.Latitude, service.Longitude);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestService = service;
      }
    }
  }
  
  return closestService;
}

// ============================================
// WEB SCRAPING FOR PHONE NUMBERS
// ============================================

// CORS proxy services (try multiple for reliability)
// Off by default: scraping sends user search terms through third-party proxies,
// adds tens of seconds to searches, and regex-extracted numbers can be wrong —
// a wrong phone number is worse than none in a healthcare app.
const WEB_SCRAPING_ENABLED = import.meta.env.VITE_ENABLE_WEB_SCRAPING === 'true';

const CORS_PROXIES = [
  'https://corsproxy.io/?',
  'https://api.allorigins.win/raw?url=',
  'https://api.codetabs.com/v1/proxy?quest=',
];

/**
 * Search NHS ODS (Organisation Data Service) - official NHS data
 * This API is free and doesn't require CORS proxies
 */
async function searchNHSODS(
  latitude: number,
  longitude: number,
  orgType: string
): Promise<NHSServiceResult[]> {
  try {
    // NHS ODS API role codes
    const roleCodeMap: Record<string, string[]> = {
      'gp_surgery': ['RO76', 'RO177'], // GP practices
      'pharmacy': ['RO182', 'RO181'], // Pharmacies
      'dental': ['RO110'], // General dental practice (ODS has no phone numbers for these)
      'hospital': ['RO197', 'RO198'], // Hospitals
      'optician': ['RO167'], // Optical site
    };
    
    const roleCodes = roleCodeMap[orgType] || roleCodeMap['gp_surgery'];
    const results: NHSServiceResult[] = [];
    
    // Use postcodes.io to find nearby postcodes first
    const nearbyPostcodes = await getNearbyPostcodes(latitude, longitude);
    
    if (nearbyPostcodes.length === 0) {
      return [];
    }
    
    console.log(`🏥 Searching NHS ODS for ${orgType} near ${nearbyPostcodes[0]}`);
    
    // Search ODS by postcode area
    for (const postcode of nearbyPostcodes.slice(0, 3)) {
      const postcodePrefix = postcode.split(' ')[0];
      
      for (const roleCode of roleCodes) {
        try {
          const url = `https://directory.spineservices.nhs.uk/ORD/2-0-0/organisations?PostCode=${encodeURIComponent(postcodePrefix)}&Status=Active&PrimaryRoleId=${roleCode}&Limit=20`;
          
          const response = await fetch(url, {
            headers: { 
              'Accept': 'application/json',
            },
          });
          
          if (!response.ok) continue;
          
          const data = await response.json();
          
          if (data?.Organisations) {
            for (const org of data.Organisations) {
              // Get full details for each organisation
              const detailsUrl = `https://directory.spineservices.nhs.uk/ORD/2-0-0/organisations/${org.OrgId}`;
              
              try {
                const detailsResponse = await fetch(detailsUrl, {
                  headers: { 'Accept': 'application/json' },
                });
                
                if (detailsResponse.ok) {
                  const details = await detailsResponse.json();
                  const orgDetails = details?.Organisation;
                  
                  if (orgDetails) {
                    const geoLoc = orgDetails.GeoLoc?.Location;
                    const addr = orgDetails.GeoLoc?.Addr || {};
                    const contacts = orgDetails.Contacts?.Contact || [];
                    const phone = contacts.find((c: any) => c.type === 'tel')?.value;
                    
                    results.push({
                      OrganisationName: orgDetails.Name,
                      Address1: addr.Line1,
                      Address2: addr.Line2,
                      City: addr.Town,
                      County: addr.County,
                      Postcode: addr.PostCode,
                      Phone: phone,
                      Latitude: geoLoc?.latitude ? parseFloat(geoLoc.latitude) : undefined,
                      Longitude: geoLoc?.longitude ? parseFloat(geoLoc.longitude) : undefined,
                    });
                  }
                }
              } catch {
                // Skip this org if we can't get details
              }
            }
          }
        } catch {
          continue;
        }
      }
    }
    
    console.log(`✅ NHS ODS returned ${results.length} organisations`);
    return results;
  } catch (error) {
    console.warn('NHS ODS search error:', error);
    return [];
  }
}

/**
 * Get nearby postcodes using postcodes.io
 */
async function getNearbyPostcodes(latitude: number, longitude: number): Promise<string[]> {
  try {
    const url = `${POSTCODES_API}/postcodes?lon=${longitude}&lat=${latitude}&limit=5`;
    const response = await fetch(url);
    
    if (!response.ok) return [];
    
    const data = await response.json();
    return data.result?.map((p: any) => p.postcode) || [];
  } catch {
    return [];
  }
}

/**
 * Search Google for healthcare facility information
 * Uses Google search results page parsing
 */
async function searchGoogleForFacility(
  facilityName: string,
  location: string,
  facilityType: string
): Promise<{ phone?: string; website?: string; address?: string } | null> {
  try {
    // Build search query
    const searchTerms = [
      facilityName,
      location,
      'phone number',
      'contact',
      'NHS',
      facilityType === 'gp_surgery' ? 'GP surgery' : facilityType,
    ].filter(Boolean).join(' ');
    
    console.log(`🔍 Google search for: "${facilityName}" in ${location}`);
    
    // Try multiple search approaches
    const results = await Promise.allSettled([
      searchViaSerpApi(searchTerms),
      searchViaGoogleMapsEmbed(facilityName, location),
      searchViaBing(searchTerms),
    ]);
    
    // Combine results from all sources
    for (const result of results) {
      if (result.status === 'fulfilled' && result.value) {
        return result.value;
      }
    }
    
    return null;
  } catch (error) {
    console.log('⚠️ Google search error:', error);
    return null;
  }
}

/**
 * Search using a free SERP-like service
 */
async function searchViaSerpApi(query: string): Promise<{ phone?: string; website?: string } | null> {
  try {
    // Use DuckDuckGo HTML search (more permissive than Google)
    const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
    
    for (const proxy of CORS_PROXIES) {
      try {
        const response = await fetch(proxy + encodeURIComponent(searchUrl), {
          headers: { 'Accept': 'text/html' },
        });
        
        if (!response.ok) continue;
        
        const html = await response.text();
        
        // Extract phone number from search results
        const phone = extractPhoneFromHTML(html);
        
        // Extract website from search results
        const websiteMatch = html.match(/href="(https?:\/\/[^"]+(?:nhs\.uk|\.co\.uk|\.org\.uk)[^"]*)"/i);
        const website = websiteMatch ? websiteMatch[1] : undefined;
        
        if (phone || website) {
          console.log(`✅ Found via search - Phone: ${phone || 'N/A'}, Website: ${website || 'N/A'}`);
          return { phone: phone || undefined, website };
        }
      } catch {
        continue;
      }
    }
    
    return null;
  } catch {
    return null;
  }
}

/**
 * Search using Google Maps embed/place search
 */
async function searchViaGoogleMapsEmbed(
  facilityName: string,
  location: string
): Promise<{ phone?: string; address?: string } | null> {
  try {
    // Google Maps search URL - this is publicly accessible
    const query = `${facilityName} ${location} NHS`;
    const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(query)}`;
    
    for (const proxy of CORS_PROXIES) {
      try {
        const response = await fetch(proxy + encodeURIComponent(mapsUrl), {
          headers: { 'Accept': 'text/html' },
        });
        
        if (!response.ok) continue;
        
        const html = await response.text();
        
        // Extract phone from Google Maps page
        const phoneMatch = html.match(/["'](\+44[\d\s-]+|0\d{2,4}[\s-]?\d{3}[\s-]?\d{3,4})["']/);
        const phone = phoneMatch ? normalizeUKPhone(phoneMatch[1]) : undefined;
        
        // Extract address
        const addressMatch = html.match(/"address":"([^"]+)"/);
        const address = addressMatch ? addressMatch[1] : undefined;
        
        if (phone) {
          console.log(`✅ Found via Google Maps - Phone: ${phone}`);
          return { phone, address };
        }
      } catch {
        continue;
      }
    }
    
    return null;
  } catch {
    return null;
  }
}

/**
 * Search using Bing (often more accessible than Google)
 */
async function searchViaBing(query: string): Promise<{ phone?: string; website?: string } | null> {
  try {
    const bingUrl = `https://www.bing.com/search?q=${encodeURIComponent(query)}`;
    
    for (const proxy of CORS_PROXIES) {
      try {
        const response = await fetch(proxy + encodeURIComponent(bingUrl), {
          headers: { 'Accept': 'text/html' },
        });
        
        if (!response.ok) continue;
        
        const html = await response.text();
        
        // Extract phone number
        const phone = extractPhoneFromHTML(html);
        
        // Extract website
        const websiteMatch = html.match(/href="(https?:\/\/[^"]+(?:nhs\.uk|\.co\.uk|\.org\.uk)[^"]*)"/i);
        const website = websiteMatch ? websiteMatch[1] : undefined;
        
        if (phone || website) {
          console.log(`✅ Found via Bing - Phone: ${phone || 'N/A'}`);
          return { phone: phone || undefined, website };
        }
      } catch {
        continue;
      }
    }
    
    return null;
  } catch {
    return null;
  }
}

/**
 * Search NHS Choices website directly
 */
async function searchNHSChoices(
  facilityName: string,
  facilityType: string
): Promise<{ phone?: string; website?: string; address?: string } | null> {
  try {
    // NHS Choices search
    const serviceType = facilityType === 'gp_surgery' ? 'gp' : 
                        facilityType === 'pharmacy' ? 'pharmacy' :
                        facilityType === 'dental' ? 'dentist' : 'other';
    
    const searchUrl = `https://www.nhs.uk/service-search/${serviceType}/results/${encodeURIComponent(facilityName)}`;
    
    console.log(`🏥 Searching NHS Choices for: ${facilityName}`);
    
    for (const proxy of CORS_PROXIES) {
      try {
        const response = await fetch(proxy + encodeURIComponent(searchUrl), {
          headers: { 'Accept': 'text/html' },
        });
        
        if (!response.ok) continue;
        
        const html = await response.text();
        
        // Extract phone from NHS page
        const phoneMatch = html.match(/tel:(\d[\d\s-]+)/i) || 
                          html.match(/"telephone":\s*"([^"]+)"/i);
        const phone = phoneMatch ? normalizeUKPhone(phoneMatch[1]) : undefined;
        
        // Extract address
        const addressMatch = html.match(/"address":\s*\{[^}]*"streetAddress":\s*"([^"]+)"/i);
        const address = addressMatch ? addressMatch[1] : undefined;
        
        if (phone) {
          console.log(`✅ Found via NHS Choices - Phone: ${phone}`);
          return { phone, address, website: searchUrl };
        }
      } catch {
        continue;
      }
    }
    
    return null;
  } catch {
    return null;
  }
}

// UK phone number patterns
const UK_PHONE_PATTERNS = [
  /(?:tel:|phone:|call:|telephone:)?\s*(?:\+44|0044|0)\s*[1-9]\d{2,4}\s*\d{3,4}\s*\d{3,4}/gi,
  /(?:\+44|0044|0)\s*\d{4}\s*\d{6}/gi,
  /(?:\+44|0044|0)\s*\d{3}\s*\d{3}\s*\d{4}/gi,
  /0\d{2,4}[\s-]?\d{3}[\s-]?\d{3,4}/g,
  /\+44\s?\d{2,4}\s?\d{3,4}\s?\d{3,4}/g,
];

/**
 * Extract phone numbers from HTML content
 */
function extractPhoneFromHTML(html: string): string | null {
  // Remove scripts and styles
  const cleanHtml = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ');
  
  // Try each pattern
  for (const pattern of UK_PHONE_PATTERNS) {
    const matches = cleanHtml.match(pattern);
    if (matches && matches.length > 0) {
      // Clean and format the phone number
      let phone = matches[0]
        .replace(/tel:|phone:|call:|telephone:/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      
      // Normalize the number
      phone = normalizeUKPhone(phone);
      
      if (phone && phone.length >= 10) {
        return phone;
      }
    }
  }
  
  return null;
}

/**
 * Normalize UK phone number to standard format
 */
function normalizeUKPhone(phone: string): string {
  // Remove all non-digit characters except +
  let cleaned = phone.replace(/[^\d+]/g, '');
  
  // Convert +44 to 0
  if (cleaned.startsWith('+44')) {
    cleaned = '0' + cleaned.substring(3);
  } else if (cleaned.startsWith('44') && cleaned.length > 10) {
    cleaned = '0' + cleaned.substring(2);
  } else if (cleaned.startsWith('0044')) {
    cleaned = '0' + cleaned.substring(4);
  }
  
  // Format as 0XXXX XXXXXX
  if (cleaned.length === 11 && cleaned.startsWith('0')) {
    return cleaned.substring(0, 5) + ' ' + cleaned.substring(5);
  }
  
  return cleaned;
}

/**
 * Scrape phone number from a website URL
 */
async function scrapePhoneFromWebsite(url: string): Promise<string | null> {
  if (!url) return null;
  
  // Ensure URL has protocol
  let fullUrl = url;
  if (!url.startsWith('http')) {
    fullUrl = 'https://' + url;
  }
  
  console.log(`🔍 Scraping phone from: ${fullUrl}`);
  
  // Try each CORS proxy
  for (const proxy of CORS_PROXIES) {
    try {
      const proxyUrl = proxy + encodeURIComponent(fullUrl);
      
      const response = await fetch(proxyUrl, {
        headers: {
          'Accept': 'text/html,application/xhtml+xml',
        },
      });
      
      if (!response.ok) continue;
      
      const html = await response.text();
      const phone = extractPhoneFromHTML(html);
      
      if (phone) {
        console.log(`✅ Found phone: ${phone}`);
        return phone;
      }
    } catch (error) {
      // Try next proxy
      continue;
    }
  }
  
  return null;
}

/**
 * Search Google for facility phone number
 * Uses DuckDuckGo Instant Answer API as it's more permissive
 */
async function searchForPhone(facilityName: string, postcode?: string): Promise<string | null> {
  try {
    // Build search query
    const searchQuery = `${facilityName} ${postcode || ''} phone number contact NHS`;
    
    console.log(`🔎 Searching for: ${facilityName}`);
    
    // Use DuckDuckGo Instant Answer API (allows CORS)
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(searchQuery)}&format=json&no_html=1`;
    
    const response = await fetch(ddgUrl);
    if (!response.ok) return null;
    
    const data = await response.json();
    
    // Check abstract and related topics for phone numbers
    const textToSearch = [
      data.Abstract || '',
      data.AbstractText || '',
      ...(data.RelatedTopics || []).map((t: any) => t.Text || ''),
    ].join(' ');
    
    for (const pattern of UK_PHONE_PATTERNS) {
      const matches = textToSearch.match(pattern);
      if (matches && matches.length > 0) {
        const phone = normalizeUKPhone(matches[0]);
        if (phone && phone.length >= 10) {
          console.log(`✅ Found phone via search: ${phone}`);
          return phone;
        }
      }
    }
    
    return null;
  } catch (error) {
    return null;
  }
}

/**
 * Try multiple methods to find a phone number for a facility
 */
async function findPhoneNumber(facility: Facility): Promise<string | null> {
  // Skip if already has phone
  if (facility.phone) return facility.phone;
  
  // Check cache
  const cached = phoneCache.get(facility.id);
  if (cached !== undefined) return cached;
  
  let phone: string | null = null;
  const location = facility.location.city || facility.location.postcode || '';
  
  console.log(`📞 Finding phone for: ${facility.name}`);
  
  // 1. Try NHS Choices search first (official source)
  const nhsResult = await searchNHSChoices(facility.name, facility.type);
  if (nhsResult?.phone) {
    phoneCache.set(facility.id, nhsResult.phone);
    return nhsResult.phone;
  }
  
  // 2. Try Google/Bing/Maps search
  const googleResult = await searchGoogleForFacility(facility.name, location, facility.type);
  if (googleResult?.phone) {
    phoneCache.set(facility.id, googleResult.phone);
    return googleResult.phone;
  }
  
  // 3. Try scraping from NHS website if available
  if (facility.nhs_url) {
    phone = await scrapePhoneFromWebsite(facility.nhs_url);
    if (phone) {
      phoneCache.set(facility.id, phone);
      return phone;
    }
  }
  
  // 4. Try DuckDuckGo instant answer
  phone = await searchForPhone(facility.name, facility.location.postcode);
  if (phone) {
    phoneCache.set(facility.id, phone);
    return phone;
  }
  
  // 5. Try NHS choices URL pattern
  const nhsUrl = `https://www.nhs.uk/services/${facility.type === 'gp_surgery' ? 'gp' : facility.type}/${facility.name.toLowerCase().replace(/\s+/g, '-')}`;
  phone = await scrapePhoneFromWebsite(nhsUrl);
  if (phone) {
    phoneCache.set(facility.id, phone);
    return phone;
  }
  
  // 6. If we have a website from Google, try scraping it
  if (googleResult?.website) {
    phone = await scrapePhoneFromWebsite(googleResult.website);
    if (phone) {
      phoneCache.set(facility.id, phone);
      return phone;
    }
  }
  
  // Cache as null to avoid re-searching
  console.log(`❌ No phone found for: ${facility.name}`);
  phoneCache.set(facility.id, null);
  return null;
}

/**
 * Enrich facilities with phone numbers from web scraping
 */
async function enrichFacilitiesWithScrapedData(
  facilities: Facility[]
): Promise<Facility[]> {
  const enrichedFacilities: Facility[] = [];
  const facilitiesWithoutPhone = facilities.filter(f => !f.phone);
  
  console.log(`🔍 Scraping phone numbers for ${facilitiesWithoutPhone.length} facilities...`);
  
  for (const facility of facilities) {
    if (facility.phone) {
      enrichedFacilities.push(facility);
      continue;
    }
    
    try {
      const phone = await findPhoneNumber(facility);
      enrichedFacilities.push({
        ...facility,
        phone: phone || undefined,
      });
    } catch (error) {
      enrichedFacilities.push(facility);
    }
  }
  
  return enrichedFacilities;
}

/**
 * Enrich facilities with NHS/Nominatim data (phone numbers, addresses, etc.)
 */
async function enrichFacilitiesWithNHSData(
  facilities: Facility[],
  latitude: number,
  longitude: number
): Promise<Facility[]> {
  if (facilities.length === 0) return facilities;
  
  // Group facilities by type for efficient API calls
  const facilityTypes = [...new Set(facilities.map(f => f.type))];
  const nhsDataByType = new Map<string, NHSServiceResult[]>();
  
  // Fetch NHS/Nominatim data for each facility type
  for (const type of facilityTypes) {
    // Try NHS Directory first, then NHS ODS as backup
    const nhsServices = await searchNHSDirectory(latitude, longitude, type, 15);
    
    // If NHS Directory returned few results, try ODS
    if (nhsServices.length < 5) {
      const odsServices = await searchNHSODS(latitude, longitude, type);
      // Combine and deduplicate by postcode
      const existingPostcodes = new Set(nhsServices.map(s => s.Postcode?.toLowerCase()));
      for (const ods of odsServices) {
        if (!ods.Postcode || !existingPostcodes.has(ods.Postcode.toLowerCase())) {
          nhsServices.push(ods);
        }
      }
    }
    
    nhsDataByType.set(type, nhsServices);
    // Small delay to avoid rate limiting
    await new Promise(r => setTimeout(r, 200));
  }
  
  // First, enrich addresses for facilities missing them via reverse geocoding
  const facilitiesNeedingAddress = facilities.filter(f => 
    !f.location.formatted_address && !f.location.address_line_1
  );
  
  if (facilitiesNeedingAddress.length > 0) {
    console.log(`🗺️ Reverse geocoding ${facilitiesNeedingAddress.length} facilities for addresses...`);
    
    // Process in batches to avoid rate limiting
    for (let i = 0; i < Math.min(facilitiesNeedingAddress.length, 10); i++) {
      const facility = facilitiesNeedingAddress[i];
      try {
        const addressData = await reverseGeocode(
          facility.location.latitude,
          facility.location.longitude
        );
        
        if (addressData) {
          facility.location = {
            ...facility.location,
            address_line_1: addressData.address_line_1 || facility.location.address_line_1,
            city: addressData.city || facility.location.city,
            postcode: addressData.postcode || facility.location.postcode,
            formatted_address: addressData.formatted_address || facility.location.formatted_address,
          };
        }
        
        // Rate limit - Nominatim requires 1 request per second max
        await new Promise(r => setTimeout(r, 1100));
      } catch (error) {
        console.warn(`Failed to reverse geocode for ${facility.name}:`, error);
      }
    }
  }
  
  // Enrich each facility
  const enrichedFacilities = facilities.map(facility => {
    const facilityWithMeta = facility as Facility & { _needsNameEnrichment?: boolean };
    
    // Check phone cache first (only for phone, not name)
    const cachedPhone = phoneCache.get(facility.id);
    if (cachedPhone !== undefined && !facilityWithMeta._needsNameEnrichment) {
      return { ...facility, phone: cachedPhone || facility.phone };
    }
    
    // Try to find matching NHS service
    const nhsServices = nhsDataByType.get(facility.type) || [];
    const matchingService = findMatchingNHSService(facility, nhsServices);
    
    if (matchingService) {
      const phone = matchingService.Phone || null;
      phoneCache.set(facility.id, phone);
      
      // Use NHS name if facility needs name enrichment or NHS name is more specific
      const nhsName = matchingService.OrganisationName;
      const shouldUpdateName = facilityWithMeta._needsNameEnrichment && nhsName;
      
      const newName = shouldUpdateName ? nhsName : facility.name;
      console.log(`📞 Matched "${facility.name}" → "${newName}" | Phone: ${phone || 'N/A'}`);
      
      // Build better address from NHS data
      const nhsAddress = [
        matchingService.Address1,
        matchingService.Address2,
        matchingService.City,
        matchingService.Postcode
      ].filter(Boolean).join(', ');
      
      const result = {
        ...facility,
        name: newName,
        phone: phone || facility.phone,
        location: {
          ...facility.location,
          address_line_1: matchingService.Address1 || facility.location.address_line_1,
          postcode: matchingService.Postcode || facility.location.postcode,
          city: matchingService.City || facility.location.city,
          formatted_address: nhsAddress || facility.location.formatted_address,
        },
      };
      
      // Remove the internal flag
      delete (result as Facility & { _needsNameEnrichment?: boolean })._needsNameEnrichment;
      return result;
    }
    
    // No match found, cache as null to avoid re-lookup
    phoneCache.set(facility.id, null);
    
    // Remove internal flag
    const result = { ...facility };
    delete (result as Facility & { _needsNameEnrichment?: boolean })._needsNameEnrichment;
    return result;
  });
  
  return enrichedFacilities;
}

/**
 * Calculate distance between two coordinates using Haversine formula
 */
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Generate a unique ID for a facility
 */
function generateFacilityId(name: string, lat: number, lon: number): string {
  const hash = `${name}-${lat.toFixed(5)}-${lon.toFixed(5)}`.replace(/[^a-zA-Z0-9]/g, '_');
  return `nhs_${hash}`;
}

/**
 * Map OpenStreetMap amenity types to our facility types
 * Uses comprehensive tag checking to correctly classify facilities
 */
const HEALTH_AMENITIES = new Set(['pharmacy', 'doctors', 'dentist', 'optician', 'hospital', 'clinic',
  'ambulance_station', 'nursing_home', 'social_facility']);

/** Is this tagged as a health or care service in its own right? */
export function isHealthServiceTags(tags: Record<string, string>): boolean {
  return HEALTH_AMENITIES.has(tags.amenity) || !!tags.healthcare ||
    tags.shop === 'chemist' || tags.shop === 'optician';
}

const AED_TAGS = ['defibrillator:location', 'access', 'indoor', 'opening_hours',
  'addr:housenumber', 'addr:street', 'addr:suburb', 'addr:town', 'addr:city', 'addr:postcode'];

/**
 * A health service that also has a defibrillator (emergency=defibrillator on the
 * pharmacy itself) is listed twice: as the service, and as a defibrillator.
 */
export function splitDefibrillators<T extends { tags?: Record<string, string> }>(elements: T[]): T[] {
  return elements.flatMap((el) => {
    const tags = el.tags;
    if (!tags || tags.emergency !== 'defibrillator' || !isHealthServiceTags(tags)) return [el];
    const aedTags: Record<string, string> = { emergency: 'defibrillator' };
    for (const k of AED_TAGS) if (tags[k]) aedTags[k] = tags[k];
    if (!aedTags['defibrillator:location'] && tags.name) aedTags['defibrillator:location'] = `At ${tags.name}`;
    return [el, { ...el, tags: aedTags }];
  });
}

const PHARMACY_BRANDS = /pharmac|chemist|\bboots\b|\blloyds\b|\bcohens\b|\bwell\b|rowlands|day lewis|jhoots|numark|medical hall|\bpharma/;

/**
 * shop=chemist is a drugstore in OpenStreetMap. Without a dispensing or pharmacy
 * tag, or a pharmacy brand, it isn't an NHS pharmacy (Savers, most Superdrug).
 */
export function isDrugstoreOnly(tags: Record<string, string>): boolean {
  if (tags.shop !== 'chemist') return false;
  if (tags.amenity === 'pharmacy' || tags.healthcare === 'pharmacy' || tags.dispensing === 'yes') return false;
  if (tags.amenity === 'clinic' || tags.amenity === 'doctors' || tags.amenity === 'dentist') return false;
  if (tags.emergency === 'defibrillator') return false;
  const label = `${tags.name || ''} ${tags.brand || ''} ${tags.operator || ''}`.toLowerCase();
  return !PHARMACY_BRANDS.test(label);
}

export function mapOSMTypeToFacilityType(tags: Record<string, string>): FacilityType {
  const amenity = (tags.amenity || '').toLowerCase();
  const healthcare = (tags.healthcare || '').toLowerCase();
  const shop = (tags.shop || '').toLowerCase();
  const name = (tags.name || '').toLowerCase();
  const speciality = (tags['healthcare:speciality'] || '').toLowerCase();
  const social = (tags.social_facility || '').toLowerCase();
  const emergency = (tags.emergency || '').toLowerCase();

  // Defibrillators (AEDs): emergency=defibrillator. When it's tagged on a health service
  // itself (a pharmacy with an AED), the service keeps its type; the parser adds the AED separately.
  if (amenity === 'defibrillator') return 'defibrillator';
  if (emergency === 'defibrillator') {
    if (!isHealthServiceTags(tags)) return 'defibrillator';
    return mapOSMTypeToFacilityType({ ...tags, emergency: '' });
  }

  // Sexual health and blood donation are often tagged amenity=clinic, so check them
  // before the clinic rules. Not for pharmacies, GPs or hospitals that mention them.
  if (!['pharmacy', 'doctors', 'dentist', 'hospital'].includes(amenity)) {
    if (healthcare === 'blood_donation' || speciality.includes('blood_donation') ||
        /\b(blood donor|blood donation|give blood|blood transfusion service)\b/.test(name)) {
      return 'blood_donation';
    }
    if (healthcare === 'sexual_health' ||
        /sexual_health|genitourinary|venereology|family_planning|contraception/.test(speciality) ||
        /\bsexual health\b|\bgum clinic\b|genito-?urinary|\bcontraception\b|\bfamily planning\b|\bsexual and reproductive\b/.test(name)) {
      return 'sexual_health';
    }
  }

  // === PRIMARY CARE ===
  // Explicit tags win over brand names ("Boots Opticians" is shop=optician, not a pharmacy).
  const opticianTag = amenity === 'optician' || shop === 'optician' || healthcare === 'optometrist';
  const pharmacyTag = amenity === 'pharmacy' || healthcare === 'pharmacy' || shop === 'chemist';
  const dentistTag = amenity === 'dentist' || healthcare === 'dentist';
  if (opticianTag && (!pharmacyTag || /optic|optom|\beye/.test(name))) return 'optician';
  if (dentistTag) return 'dental';
  if (pharmacyTag) return 'pharmacy';

  // No explicit tag: fall back to the name
  if (name.includes('optician') || name.includes('optometrist') || name.includes('specsavers') ||
      name.includes('vision express') || name.includes('eye care') || name.includes('eyecare')) {
    return 'optician';
  }
  if (name.includes('dental') || name.includes('dentist') || name.includes('orthodont')) {
    return 'dental';
  }
  if (name.includes('pharmacy') || name.includes('chemist') || name.includes('boots') ||
      name.includes('lloyds pharmacy')) {
    return 'pharmacy';
  }

  // === URGENT & EMERGENCY CARE ===
  
  // A&E Department - Accident and Emergency
  // emergency=yes alone is NOT an A&E: it's also used on roads and paths
  // ("emergency access"). Only hospitals/clinics tagged emergency=yes count.
  const isHealthPlace = amenity === 'hospital' || amenity === 'clinic' || healthcare === 'hospital' || healthcare === 'clinic';
  if ((emergency === 'yes' && isHealthPlace) || name.includes('a&e') || name.includes('accident and emergency') ||
      name.includes('emergency department') || name.includes('casualty')) {
    return 'a_and_e';
  }
  
  // Hospital - check multiple indicators
  if (amenity === 'hospital' || healthcare === 'hospital' || 
      name.includes('hospital') || name.includes('infirmary')) {
    return 'hospital';
  }
  
  // Urgent Treatment Centre (UTC)
  if (name.includes('urgent treatment centre') || name.includes('urgent treatment center') ||
      /\butc\b/.test(name) || healthcare === 'urgent_treatment_centre') {
    return 'urgent_treatment_centre';
  }
  
  // Minor Injuries Unit (MIU)
  if (name.includes('minor injuries') || name.includes('minor injury') || /\bmiu\b/.test(name) ||
      healthcare === 'minor_injuries') {
    return 'minor_injuries';
  }
  
  // Walk-in Centre
  if (name.includes('walk-in') || name.includes('walk in') ||
      healthcare === 'walk_in' || healthcare === 'walkin') {
    return 'walk_in_centre';
  }
  
  // NHS 111 Service
  if (name.includes('nhs 111') || name.includes('111 service')) {
    return 'nhs_111';
  }
  
  // General Urgent Care
  if (name.includes('urgent care') || healthcare === 'urgent_care') {
    return 'urgent_care';
  }

  // === MENTAL HEALTH SERVICES ===
  
  // Community Mental Health Team (CMHT)
  if (name.includes('cmht') || name.includes('community mental health') ||
      name.includes('mental health team')) {
    return 'cmht';
  }
  
  // Psychiatric Ward / Secure Unit
  if (name.includes('psychiatric') || name.includes('mental health ward') ||
      name.includes('secure unit') || speciality.includes('psychiatry')) {
    return 'psychiatric_ward';
  }
  
  // General Mental Health Services
  if (healthcare === 'psychotherapist' || healthcare === 'counselling' ||
      speciality.includes('mental') || speciality.includes('psychology') ||
      name.includes('mental health') || name.includes('counselling') ||
      // not plain "therapy": that matched physiotherapy, speech and occupational therapy
      name.includes('psychotherap') || name.includes('talking therap')) {
    return 'mental_health';
  }

  // === SUPPORT SERVICES ===
  
  // Blood donation is classified near the top (it's often tagged amenity=clinic)
  
  // Ambulance Station
  if (emergency === 'ambulance_station' || amenity === 'ambulance_station' ||
      name.includes('ambulance') || name.includes('paramedic')) {
    return 'ambulance_station';
  }
  
  // Laboratory Services
  if (healthcare === 'laboratory' || amenity === 'laboratory' ||
      name.includes('laboratory') || name.includes('pathology') ||
      name.includes('blood test') || name.includes('diagnostic')) {
    return 'laboratory';
  }

  // === CARE SERVICES ===
  
  // Nursing Home
  if (social === 'nursing_home' || amenity === 'nursing_home' || healthcare === 'nursing_home' ||
      name.includes('nursing home') || name.includes('nursing care')) {
    return 'nursing_home';
  }
  
  // Care Home
  if (social === 'care_home' || social === 'group_home' || amenity === 'social_facility' ||
      name.includes('care home') || name.includes('residential care') ||
      name.includes('assisted living') || name.includes('elderly care')) {
    return 'care_home';
  }
  
  // === PRIMARY CARE (Default checks) ===

  // GP by explicit tag
  if (healthcare === 'doctor' || healthcare === 'doctors' || healthcare === 'gp' ||
      amenity === 'doctors' || amenity === 'doctor') {
    return 'gp_surgery';
  }

  // Other specific healthcare (physio, podiatry, alternative medicine, hospices...) is a
  // clinic, never a GP, even if it's called a "health centre" or "surgery".
  if (healthcare && !['centre', 'center', 'yes', 'clinic'].includes(healthcare)) {
    return 'clinic';
  }

  // GP Surgery / Medical Centre by name
  if (healthcare === 'centre' || healthcare === 'center' ||
      speciality.includes('general') ||
      name.includes('surgery') || name.includes('medical centre') || name.includes('medical center') ||
      name.includes('health centre') || name.includes('health center') ||
      name.includes('medical practice') || name.includes('gp ') || name.includes(' gp') ||
      name.includes('doctors') || name.includes('doctor\'s') ||
      name.includes('family practice') || name.includes('primary care') ||
      name.includes('group practice')) {
    return 'gp_surgery';
  }
  
  // General clinic (physio, sexual health, private clinics...). Not a walk-in
  // centre: labelling these as urgent walk-in services would mislead people.
  if (amenity === 'clinic' || healthcare === 'clinic') {
    return 'clinic';
  }

  // Anything else is a clinic: calling an unknown place a GP surgery would mislead
  return 'clinic';
}

/**
 * Extract services from OSM tags
 */
function extractServices(tags: Record<string, string>, facilityType: FacilityType): string[] {
  const services: string[] = [];

  // Common services based on tags
  if (tags.wheelchair === 'yes') services.push('Wheelchair Access');
  if (tags.dispensing === 'yes') services.push('Dispensing');
  if (tags['opening_hours:covid19']) services.push('COVID Services');
  if (tags.emergency === 'yes') services.push('Emergency Services');
  if (tags.parking === 'yes' || tags['parking:surface'] === 'yes') services.push('Parking');

  // Type-specific services
  switch (facilityType) {
    // Primary Care
    case 'pharmacy':
      services.push('Prescription Collection', 'Health Advice');
      if (tags.dispensing === 'yes') services.push('NHS Prescriptions');
      break;
    case 'gp_surgery':
      services.push('General Consultations', 'Appointments');
      break;
    case 'dental':
      services.push('NHS Dentistry', 'Check-ups');
      break;
    case 'optician':
      services.push('Eye Tests', 'NHS Vouchers');
      break;
      
    // Urgent & Emergency
    case 'hospital':
      services.push('Inpatient Care', 'Outpatient Services');
      break;
    case 'a_and_e':
      services.push('Emergency Care', '24/7 Service');
      break;
    case 'urgent_treatment_centre':
      services.push('Urgent Care', 'X-Ray Available');
      break;
    case 'minor_injuries':
      services.push('Minor Injuries', 'No Appointment');
      break;
    case 'walk_in_centre':
      services.push('No Appointment Needed', 'Minor Ailments');
      break;
    case 'urgent_care':
      services.push('Same Day Care', 'Urgent Treatment');
      break;
    case 'nhs_111':
      services.push('24/7 Advice', 'Phone Support');
      break;
      
    // Mental Health
    case 'mental_health':
      services.push('Counselling', 'Mental Health Support');
      break;
    case 'cmht':
      services.push('Community Support', 'Mental Health Team');
      break;
    case 'psychiatric_ward':
      services.push('Inpatient Care', 'Psychiatric Services');
      break;
      
    // Support Services
    case 'blood_donation':
      services.push('Blood Donation', 'Book Ahead');
      break;
    case 'sexual_health':
      services.push('STI Testing', 'Contraception', 'Confidential');
      break;
    case 'ambulance_station':
      services.push('Emergency Response', 'Paramedic Services');
      break;
    case 'defibrillator':
      if (tags.access === 'yes' || tags.access === 'public') services.push('Public access');
      else if (tags.access) services.push('Restricted access');
      if (tags.indoor === 'yes') services.push('Indoors');
      else if (tags.indoor === 'no') services.push('Outdoors');
      if (tags.opening_hours === '24/7') services.push('Available 24/7');
      break;
    case 'laboratory':
      services.push('Blood Tests', 'Diagnostic Services');
      break;
      
    // Care Services
    case 'care_home':
      services.push('Residential Care', 'Personal Care');
      break;
    case 'nursing_home':
      services.push('Nursing Care', '24/7 Support');
      break;
  }

  return [...new Set(services)].slice(0, 4);
}

/**
 * Parse opening hours from OSM format
 */
function parseOpeningHours(openingHours?: string): boolean | undefined {
  return isOpenAt(openingHours);
}


/** Searching for a group type also returns its member types. */
/** Types only shown when asked for: they'd crowd out services in a general search. */
const ON_REQUEST_TYPES = new Set<string>(['defibrillator']);

/** Searching for a group type also returns its member types. */
const TYPE_GROUPS: Partial<Record<string, string[]>> = {
  urgent_care: ['urgent_care', 'urgent_treatment_centre', 'minor_injuries', 'walk_in_centre'],
};

function matchesType(type: string, requested?: string): boolean {
  if (!requested) return !ON_REQUEST_TYPES.has(type);
  return type === requested || Boolean(TYPE_GROUPS[requested]?.includes(type));
}

/**
 * Build Overpass API query for healthcare facilities
 * Uses a simple, reliable approach - fetch ALL healthcare and filter in code
 */
function buildOverpassQuery(lat: number, lon: number, radiusMeters: number, _facilityType?: FacilityType): string {
  // Fetch ALL healthcare and care facilities in the area
  // Includes: pharmacies, doctors, hospitals, dentists, clinics, opticians, care homes, ambulance stations, labs
  // Using explicit node/way syntax (no nwr shorthand for compatibility)
  
  const query = `[out:json][timeout:60];(` +
    // Primary Care
    `node["amenity"="pharmacy"](around:${radiusMeters},${lat},${lon});` +
    `way["amenity"="pharmacy"](around:${radiusMeters},${lat},${lon});` +
    `node["amenity"="doctors"](around:${radiusMeters},${lat},${lon});` +
    `way["amenity"="doctors"](around:${radiusMeters},${lat},${lon});` +
    `node["amenity"="dentist"](around:${radiusMeters},${lat},${lon});` +
    `way["amenity"="dentist"](around:${radiusMeters},${lat},${lon});` +
    `node["amenity"="optician"](around:${radiusMeters},${lat},${lon});` +
    `way["amenity"="optician"](around:${radiusMeters},${lat},${lon});` +
    `node["shop"="optician"](around:${radiusMeters},${lat},${lon});` +
    `way["shop"="optician"](around:${radiusMeters},${lat},${lon});` +
    `node["shop"="chemist"](around:${radiusMeters},${lat},${lon});` +
    `way["shop"="chemist"](around:${radiusMeters},${lat},${lon});` +
    // Urgent & Emergency
    `node["amenity"="hospital"](around:${radiusMeters},${lat},${lon});` +
    `way["amenity"="hospital"](around:${radiusMeters},${lat},${lon});` +
    `node["amenity"="clinic"](around:${radiusMeters},${lat},${lon});` +
    `way["amenity"="clinic"](around:${radiusMeters},${lat},${lon});` +
    `node["emergency"="ambulance_station"](around:${radiusMeters},${lat},${lon});` +
    `way["emergency"="ambulance_station"](around:${radiusMeters},${lat},${lon});` +
    `node["emergency"="defibrillator"](around:${radiusMeters},${lat},${lon});` +
    // Support Services
    `node["amenity"="ambulance_station"](around:${radiusMeters},${lat},${lon});` +
    `way["amenity"="ambulance_station"](around:${radiusMeters},${lat},${lon});` +
    // Care Services
    `node["amenity"="nursing_home"](around:${radiusMeters},${lat},${lon});` +
    `way["amenity"="nursing_home"](around:${radiusMeters},${lat},${lon});` +
    `node["amenity"="social_facility"](around:${radiusMeters},${lat},${lon});` +
    `way["amenity"="social_facility"](around:${radiusMeters},${lat},${lon});` +
    // Generic healthcare tag (catches all others)
    `node["healthcare"](around:${radiusMeters},${lat},${lon});` +
    `way["healthcare"](around:${radiusMeters},${lat},${lon});` +
    `);out center body;`;

  console.log('🔍 Overpass query for radius:', radiusMeters, 'm around', lat.toFixed(4), lon.toFixed(4));
  
  return query;
}

/**
 * Parse Overpass API response into Facility objects
 */
export function parseOverpassResponse(
  data: { elements: Array<{
    id: number;
    lat?: number;
    lon?: number;
    center?: { lat: number; lon: number };
    tags?: Record<string, string>;
  }> },
  userLat: number,
  userLon: number
): Facility[] {
  const facilities: Facility[] = [];
  const seen = new Set<string>();

  const typeLabels: Record<string, string> = {
    'pharmacy': 'Pharmacy',
    'gp_surgery': 'GP Surgery',
    'hospital': 'Hospital',
    'dental': 'Dental Practice',
    'optician': 'Optician',
    'a_and_e': 'A&E Department',
    'urgent_treatment_centre': 'Urgent Treatment Centre',
    'minor_injuries': 'Minor Injuries Unit',
    'nhs_111': 'NHS 111 Service',
    'mental_health': 'Mental Health Services',
    'cmht': 'Community Mental Health',
    'psychiatric_ward': 'Psychiatric Services',
    'blood_donation': 'Blood Donation Centre',
    'sexual_health': 'Sexual Health Clinic',
    'ambulance_station': 'Ambulance Station',
    'defibrillator': 'Defibrillator',
    'laboratory': 'Laboratory Services',
    'care_home': 'Care Home',
    'nursing_home': 'Nursing Home',
    'walk_in_centre': 'Walk-in Centre',
    'clinic': 'Clinic',
    'urgent_care': 'Urgent Care',
  };

  for (const element of splitDefibrillators(data.elements)) {
    const tags = element.tags || {};
    
    // Get coordinates (ways have center, nodes have direct lat/lon)
    const lat = element.lat || element.center?.lat;
    const lon = element.lon || element.center?.lon;
    
    if (!lat || !lon) continue;

    // Skip things that aren't health services (e.g. roads tagged emergency=yes)
    if (!tags.amenity && !tags.healthcare && !tags.shop &&
        tags.emergency !== 'ambulance_station' && tags.emergency !== 'defibrillator') continue;
    // Drugstores without a pharmacy aren't health services
    if (isDrugstoreOnly(tags)) continue;

    const facilityType = mapOSMTypeToFacilityType(tags);
    
    // Get the actual name from various OSM tags
    let name = tags.name || tags['name:en'] || tags.brand || tags.operator;
    const hasRealName = !!name;
    
    // Build address parts first (needed for fallback naming)
    const street = tags['addr:street'];
    const houseNumber = tags['addr:housenumber'];
    const city = tags['addr:city'] || tags['addr:town'] || tags['addr:suburb'] || '';
    const postcode = tags['addr:postcode'];
    // Filled in from the nearest postcode when OSM had none (scripts/build_health_tiles.py)
    const postcodeEstimated = tags['x:postcode_estimated'] === 'yes';
    const cityEstimated = tags['x:city_estimated'] === 'yes';
    
    // Defibrillators rarely have names: describe where the cabinet is instead
    if (facilityType === 'defibrillator') {
      const where = tags['defibrillator:location'];
      name = tags.name || (where && where.length <= 80 ? `Defibrillator: ${where}` : undefined) ||
        (street ? `Defibrillator at ${houseNumber ? houseNumber + ' ' : ''}${street}` : 'Public defibrillator');
    }

    // If no name, try to create a unique, meaningful name
    if (!name) {
      const typeLabel = typeLabels[facilityType] || 'Healthcare';
      
      // Priority: street address > area > postcode > generic
      if (street) {
        name = `${typeLabel} at ${houseNumber ? houseNumber + ' ' : ''}${street}`;
      } else if (city && !cityEstimated) {
        name = `${city} ${typeLabel}`;
      } else if (postcode && !postcodeEstimated) {
        name = `${typeLabel} (${postcode})`;
      } else {
        // Skip facilities with no name and no address - low quality data
        continue;
      }
    }

    // Build full address
    const addressParts = [houseNumber, street, city, postcode].filter(Boolean);
    const formattedAddress = addressParts.join(', ') || undefined;
    
    // Skip duplicates (by location, not just name since names may be generated)
    const locationKey = `${lat.toFixed(5)}-${lon.toFixed(5)}${facilityType === 'defibrillator' ? '-aed' : ''}`;
    if (seen.has(locationKey)) continue;
    seen.add(locationKey);

    const distance = calculateDistance(userLat, userLon, lat, lon);
    const id = generateFacilityId(name, lat, lon);
    const isOpen = parseOpeningHours(tags.opening_hours);

    const facility: Facility = {
      id,
      name,
      type: facilityType,
      location: {
        latitude: lat,
        longitude: lon,
        address_line_1: [houseNumber, street].filter(Boolean).join(' ') || undefined,
        city: city || undefined,
        postcode: postcode || undefined,
        ...(postcode && postcodeEstimated ? { postcode_estimated: true } : {}),
        formatted_address: formattedAddress,
      },
      distance_km: Math.round(distance * 100) / 100,
      distance_miles: Math.round(distance * 0.621371 * 100) / 100,
      is_open: isOpen,
      opening_hours_raw: tags.opening_hours,
      phone: tags.phone || tags['contact:phone'],
      website: tags.website || tags['contact:website'],
      key_services: extractServices(tags, facilityType),
      nhs_url: tags.nhs_url,
      // Mark if this facility needs name enrichment
      _needsNameEnrichment: !hasRealName && facilityType !== 'defibrillator',
    } as Facility & { _needsNameEnrichment?: boolean };

    facilities.push(facility);
  }

  // The same place is often mapped twice (a point and its building outline,
  // or a shop and its pharmacy counter): show it once.
  const unique = dedupeFacilities(facilities);
  for (const f of unique) facilityCache.set(f.id, f);

  unique.sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0));
  return unique;
}

/**
 * Real Data Service Class
 */
class RealDataService {
  private lastRequestTime = 0;
  private minRequestInterval = 1000; // 1 second between requests

  /**
   * Rate-limited fetch to respect API limits
   */
  private async rateLimitedFetch(url: string, options?: RequestInit): Promise<Response> {
    const now = Date.now();
    const waitTime = Math.max(0, this.lastRequestTime + this.minRequestInterval - now);
    
    if (waitTime > 0) {
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
    
    console.log('🌐 Fetching real data from:', url.substring(0, 50) + '...');
    
    const response = await fetch(url, {
      ...options,
      headers: {
        ...options?.headers,
      },
    });
    
    return response;
  }

  /**
   * Recalculate distances from a specific location and sort
   */
  private recalculateDistances(facilities: Facility[], fromLat: number, fromLon: number): Facility[] {
    return facilities.map(f => {
      const distance = calculateDistance(fromLat, fromLon, f.location.latitude, f.location.longitude);
      return {
        ...f,
        distance_km: Math.round(distance * 100) / 100,
        distance_miles: Math.round(distance * 0.621371 * 100) / 100,
      };
    }).sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0));
  }

  /**
   * Search for facilities using OpenStreetMap Overpass API
   */
  /**
   * Fill in phone numbers for the top 20 results: known numbers first, then the
   * NHS register (ODS), then Google Places. Used for fresh AND cached results.
   */
  private async enrichPhones(facilities: Facility[], latitude: number, longitude: number): Promise<Facility[]> {
    // Postcodes for the listings people will see first, where the map data has none
    facilities = [...await fillMissingPostcodes(facilities.slice(0, 20)), ...facilities.slice(20)];
    for (const f of facilities.slice(0, 20)) if (f.location.postcode_estimated) facilityCache.set(f.id, f);
    // Defibrillators have no phone numbers to look up
    if (facilities.length && facilities.every(f => f.type === 'defibrillator')) return facilities;
    // Numbers already found in this session (cache hits return pre-enrichment copies)
    facilities = facilities.map(f => {
      if (f.phone) return f;
      const known = facilityCache.get(f.id)?.phone || phoneCache.get(f.id);
      return known ? { ...f, phone: known } : f;
    });

    // Enrich facilities with NHS API data (phone numbers, etc.)
    // Only enrich facilities that don't already have phone numbers
    const facilitiesNeedingEnrichment = facilities.filter(f => !f.phone);
    if (facilitiesNeedingEnrichment.length > 0) {
      console.log(`📞 Enriching ${facilitiesNeedingEnrichment.length} facilities with NHS/Nominatim data...`);
      try {
        const enrichedFacilities = await enrichFacilitiesWithNHSData(
          facilities.slice(0, 20), // Only enrich top 20 to save API calls
          latitude,
          longitude
        );
        facilities = [...enrichedFacilities, ...facilities.slice(20)];
      
        // Log enrichment results
        const withPhone = facilities.filter(f => f.phone).length;
        console.log(`✅ NHS/Nominatim enrichment: ${withPhone}/${facilities.length} facilities have phone numbers`);
      } catch (enrichError) {
        console.warn('⚠️ NHS enrichment failed, continuing with OSM data:', enrichError);
      }
    }

    // Second pass: Try web scraping for remaining facilities without phones
    const stillNeedingPhone = facilities.filter(f => !f.phone);
    if (WEB_SCRAPING_ENABLED && stillNeedingPhone.length > 0 && stillNeedingPhone.length <= 10) {
      // Only scrape if we have a reasonable number (to avoid too many requests)
      console.log(`🌐 Web scraping for ${stillNeedingPhone.length} facilities still missing phones...`);
      try {
        facilities = await enrichFacilitiesWithScrapedData(facilities);
      
        const withPhone = facilities.filter(f => f.phone).length;
        console.log(`✅ After scraping: ${withPhone}/${facilities.length} facilities have phone numbers`);
      } catch (scrapeError) {
        console.warn('⚠️ Web scraping failed:', scrapeError);
      }
    }

    // Third pass: Google Places for whatever is still missing (needs VITE_GOOGLE_MAPS_API_KEY).
    // Covers dentists in particular, which no free NHS feed gives numbers for.
    if (googlePhoneLookupEnabled) {
      try {
        const top = await fillPhonesFromGoogle(facilities.slice(0, 20));
        facilities = [...top, ...facilities.slice(20)];
        for (const f of top) if (f.phone) facilityCache.set(f.id, f);
        console.log(`✅ After Google: ${top.filter(f => f.phone).length}/${top.length} have phone numbers`);
      } catch (googleError) {
        console.warn('⚠️ Google phone lookup failed:', googleError);
      }
    }
    for (const f of facilities.slice(0, 20)) if (f.phone) facilityCache.set(f.id, f);
    return facilities;
  }

  async searchFacilities(
    latitude: number,
    longitude: number,
    facilityType?: FacilityType,
    radiusKm: number = 10,
    query?: string
  ): Promise<SearchResponse> {
    // Use higher precision cache key (5 decimal = ~1m precision)
    // This ensures different postcodes don't share cached results
    const cacheKey = `search-${latitude.toFixed(5)}-${longitude.toFixed(5)}-${radiusKm}${facilityType === 'defibrillator' ? '-aed' : ''}`;
    const cached = searchCache.get(cacheKey);
    
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      console.log('📦 Using cached results for', cacheKey);
      
      // Recalculate distances from CURRENT location and sort
      let facilities = this.recalculateDistances(cached.data, latitude, longitude);
      
      // Filter by facility type if specified
      {
        facilities = facilities.filter(f => matchesType(f.type, facilityType));
        console.log(`🔍 Filtered to ${facilities.length} ${facilityType} facilities`);
      }
      
      // Filter by query if provided
      if (query) {
        const queryLower = query.toLowerCase();
        facilities = facilities.filter(f =>
          f.name.toLowerCase().includes(queryLower) ||
          f.type.toLowerCase().includes(queryLower) ||
          f.key_services?.some(s => s.toLowerCase().includes(queryLower))
        );
      }
      
      // Filter within radius and sort by distance
      facilities = facilities
        .filter(f => (f.distance_km || 0) <= radiusKm)
        .sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0));
      
      // Log closest facilities
      if (facilities.length > 0) {
        console.log('📍 Closest facilities:');
        facilities.slice(0, 3).forEach((f, i) => {
          console.log(`  ${i + 1}. ${f.name} - ${f.distance_km} km`);
        });
      }
      
      facilities = await this.enrichPhones(facilities, latitude, longitude);

      return {
        facilities: facilities.slice(0, 20),
        total: facilities.length,
        page: 1,
        per_page: 20,
        has_more: facilities.length > 20,
        radius_km: radiusKm,
        suggested_filters: ['Open now', 'Wheelchair accessible'],
        related_searches: ['pharmacy near me', 'GP surgery', 'walk-in centre'],
      };
    }

    const radiusMeters = radiusKm * 1000;
    const overpassQuery = buildOverpassQuery(latitude, longitude, radiusMeters);

    try {
      console.log('📍 Searching real facilities near:', latitude.toFixed(6), longitude.toFixed(6), 'radius:', radiusKm, 'km');
      
      let data: any = null;
      let lastError: Error | null = null;

      // 1) Daily UK snapshot: fast and doesn't depend on public servers
      const snapshot = await searchSnapshot(
        latitude, longitude, radiusKm,
        facilityType === 'defibrillator' ? 'defibrillator' : undefined
      );
      if (snapshot) {
        data = { elements: snapshot.elements };
        console.log(`⚡ Snapshot (${snapshot.generatedAt}) returned`, snapshot.elements.length, 'elements');
      }

      // 2) Live Overpass servers, only if the snapshot couldn't answer
      for (let serverIndex = 0; !data && serverIndex < OVERPASS_SERVERS.length; serverIndex++) {
        const server = OVERPASS_SERVERS[serverIndex];
        
        for (let retry = 0; retry < MAX_RETRIES; retry++) {
          try {
            console.log(`🌐 Trying ${server.split('/')[2]} (attempt ${retry + 1}/${MAX_RETRIES})...`);
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout
            
            const response = await fetch(server, {
              method: 'POST',
              body: `data=${encodeURIComponent(overpassQuery)}`,
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              signal: controller.signal,
            });
            
            clearTimeout(timeoutId);

            if (response.ok && !(response.headers.get('content-type') || '').includes('json')) {
              console.log(`⚠️ ${server.split('/')[2]} returned a non-JSON error page`);
              lastError = new Error('Overpass returned non-JSON');
              break; // try next server
            } else if (response.ok) {
              data = await response.json();
              console.log(`✅ ${server.split('/')[2]} returned`, data.elements?.length || 0, 'elements');
              break;
            } else if (response.status === 429 || response.status === 504 || response.status === 503) {
              // Rate limited or timeout - wait and retry
              console.log(`⚠️ Server returned ${response.status}, waiting before retry...`);
              await new Promise(resolve => setTimeout(resolve, 2000 * (retry + 1)));
              continue;
            } else {
              console.log(`⚠️ Server returned ${response.status}`);
              lastError = new Error(`Overpass API error: ${response.status}`);
              break; // Try next server
            }
          } catch (fetchError: any) {
            if (fetchError.name === 'AbortError') {
              console.log(`⏱️ Request timed out, trying again...`);
            } else {
              console.log(`⚠️ Fetch error:`, fetchError.message);
            }
            lastError = fetchError;
            // Wait before retry
            await new Promise(resolve => setTimeout(resolve, 1000 * (retry + 1)));
          }
        }
        
        if (data) break; // Got data, stop trying servers
      }
      
      if (!data || !data.elements) {
        throw lastError || new Error('All Overpass servers failed');
      }
      
      console.log('✅ Overpass API returned', data.elements?.length || 0, 'raw elements');
      
      if (data.elements?.length > 0) {
        console.log('📋 Sample element:', JSON.stringify(data.elements[0]).substring(0, 200));
      }
      
      let facilities = parseOverpassResponse(data, latitude, longitude);
      console.log('✅ Parsed', facilities.length, 'real healthcare facilities');
      
      if (facilities.length > 0) {
        console.log('📋 Closest parsed:', facilities[0].name, '-', facilities[0].distance_km, 'km');
      }

      // Cache ALL results (before filtering by type)
      searchCache.set(cacheKey, { data: facilities, timestamp: Date.now() });

      // Filter by facility type if specified
      {
        const beforeCount = facilities.length;
        facilities = facilities.filter(f => matchesType(f.type, facilityType));
        console.log(`🔍 Filtered from ${beforeCount} to ${facilities.length} ${facilityType} facilities`);
      }

      // Filter by query if provided
      if (query) {
        const queryLower = query.toLowerCase();
        facilities = facilities.filter(f =>
          f.name.toLowerCase().includes(queryLower) ||
          f.type.toLowerCase().includes(queryLower) ||
          f.key_services?.some(s => s.toLowerCase().includes(queryLower))
        );
      }

      // Filter within radius and ensure sorted by distance
      facilities = facilities
        .filter(f => (f.distance_km || 0) <= radiusKm)
        .sort((a, b) => (a.distance_km || 0) - (b.distance_km || 0));
      
      // Log closest facilities
      if (facilities.length > 0) {
        console.log('📍 Closest facilities:');
        facilities.slice(0, 3).forEach((f, i) => {
          console.log(`  ${i + 1}. ${f.name} - ${f.distance_km} km - Phone: ${f.phone || 'N/A'}`);
        });
      }

      facilities = await this.enrichPhones(facilities, latitude, longitude);

      return {
        facilities: facilities.slice(0, 20),
        total: facilities.length,
        page: 1,
        per_page: 20,
        has_more: facilities.length > 20,
        radius_km: radiusKm,
        suggested_filters: ['Open now', 'Wheelchair accessible'],
        related_searches: ['pharmacy near me', 'GP surgery', 'walk-in centre'],
      };
    } catch (error) {
      console.error('❌ Real data fetch failed:', error);
      throw error;
    }
  }

  /**
   * Quick search for a specific facility type
   */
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
      'blood_donation': 'blood_donation',
      'give blood': 'blood_donation',
      'sexual health': 'sexual_health',
      'sexual_health': 'sexual_health',
      'sti': 'sexual_health',
      'gum': 'sexual_health',
      'contraception': 'sexual_health',
      'ambulance': 'ambulance_station',
      'defibrillator': 'defibrillator',
      'defib': 'defibrillator',
      'aed': 'defibrillator',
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

    // Try to find matching facility type
    const facilityType = typeMap[normalizedType];
    
    if (!facilityType) {
      console.log(`⚠️ Unknown facility type: "${type}", searching as general query`);
      // If no match, do a general search with the query as text
      const response = await this.searchFacilities(latitude, longitude, undefined, radiusKm, type);
      return response.facilities;
    }
    
    console.log(`🔍 Quick search: "${type}" → facility type: ${facilityType}`);
    const response = await this.searchFacilities(latitude, longitude, facilityType, radiusKm);
    return response.facilities;
  }

  /**
   * Get facility details
   */
  async getFacilityDetails(
    facilityId: string,
    latitude?: number,
    longitude?: number
  ): Promise<FacilityDetails | null> {
    // Check cache first
    let facility = facilityCache.get(facilityId);

    if (!facility && latitude && longitude) {
      // Try to fetch nearby and find by ID
      await this.searchFacilities(latitude, longitude, undefined, 5);
      facility = facilityCache.get(facilityId);
    }

    if (!facility) {
      return null;
    }

    // Generate detailed information
    const details: FacilityDetails = {
      ...facility,
      // Only real listed hours; never placeholder hours (a wrong "closed" on an A&E is dangerous)
      operating_hours: weeklyHours(facility.opening_hours_raw) ?? undefined,
      services: (facility.key_services || []).map((name, i) => ({
        id: `service_${i}`,
        name,
      })),
      wheelchair_accessible: facility.key_services?.includes('Wheelchair Access'),
      parking_available: facility.key_services?.includes('Parking'),
      photos: [],
      reviews: [],
    };

    return details;
  }

  /**
   * Get autocomplete suggestions
   */
  async getAutocomplete(
    query: string,
    _latitude?: number,
    _longitude?: number
  ): Promise<AutocompleteResponse> {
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
    const services = [
      'Prescription Collection', 'Flu Vaccination', 'Blood Pressure Check',
      'NHS Health Check', 'Minor Ailments Service', 'Travel Vaccinations',
      'Emergency Contraception', 'COVID-19 Vaccination', 'Wheelchair Access',
    ];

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

    // Location autocomplete using Nominatim (for UK locations)
    if (query.length >= 3) {
      try {
        const url = `${NOMINATIM_API}/search?format=json&q=${encodeURIComponent(query)}&countrycodes=gb&limit=5`;
        const response = await this.rateLimitedFetch(url, {
          headers: { 'Accept': 'application/json' },
        });

        if (response.ok) {
          const data = await response.json();
          
          for (const place of data) {
            suggestions.push({
              text: place.display_name.split(',')[0],
              type: 'location',
              subtext: place.display_name.split(',').slice(1, 3).join(',').trim(),
              location: {
                latitude: parseFloat(place.lat),
                longitude: parseFloat(place.lon),
              },
              score: 70,
            });
          }
        }
      } catch (error) {
        console.log('Nominatim geocoding error:', error);
      }
    }

    // Sort by score
    suggestions.sort((a, b) => b.score - a.score);

    return {
      suggestions: suggestions.slice(0, 8),
      query,
    };
  }

  /**
   * Get location name from coordinates using Nominatim reverse geocoding
   */
  async getLocationName(latitude: number, longitude: number): Promise<string> {
    try {
      const url = `${NOMINATIM_API}/reverse?format=json&lat=${latitude}&lon=${longitude}`;
      const response = await this.rateLimitedFetch(url, {
        headers: { 'Accept': 'application/json' },
      });

      if (response.ok) {
        const data = await response.json();
        const address = data.address || {};
        return address.city || address.town || address.village || 
               address.suburb || address.county || 'Unknown Location';
      }
    } catch (error) {
      console.log('Reverse geocoding error:', error);
    }

    return 'Unknown Location';
  }

  /**
   * Geocode an address using Nominatim
   */
  async geocode(address: string): Promise<{ latitude: number; longitude: number; name: string }> {
    try {
      const url = `${NOMINATIM_API}/search?format=json&q=${encodeURIComponent(address)}&countrycodes=gb&limit=1`;
      const response = await this.rateLimitedFetch(url, {
        headers: { 'Accept': 'application/json' },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.length > 0) {
          return {
            latitude: parseFloat(data[0].lat),
            longitude: parseFloat(data[0].lon),
            name: data[0].display_name.split(',')[0],
          };
        }
      }
    } catch (error) {
      console.log('Geocoding error:', error);
    }

    // Default to London
    return {
      latitude: 51.5074,
      longitude: -0.1278,
      name: 'London',
    };
  }

  /**
   * Lookup postcode using postcodes.io
   */
  async lookupPostcode(postcode: string): Promise<{ latitude: number; longitude: number; name: string } | null> {
    try {
      const cleanPostcode = postcode.replace(/\s+/g, '').toUpperCase();
      const url = `${POSTCODES_API}/postcodes/${encodeURIComponent(cleanPostcode)}`;
      const response = await fetch(url);

      if (response.ok) {
        const data = await response.json();
        if (data.status === 200 && data.result) {
          return {
            latitude: data.result.latitude,
            longitude: data.result.longitude,
            name: data.result.admin_district || data.result.parish || postcode,
          };
        }
      }
    } catch (error) {
      console.log('Postcode lookup error:', error);
    }

    return null;
  }

  /**
   * Clear all cached data - useful when changing location
   */
  clearCache(): void {
    facilityCache.clear();
    searchCache.clear();
    console.log('🗑️ Search cache cleared');
  }
}

export const realDataService = new RealDataService();
export default realDataService;
