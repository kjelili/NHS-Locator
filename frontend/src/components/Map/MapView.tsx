import { loadGoogleMaps } from '../../services/googlePhones';
import { useState, useMemo } from 'react';
import { Loader2, MapPin, Navigation, AlertCircle, ExternalLink } from 'lucide-react';
import { Facility, FACILITY_TYPES } from '../../types/facility';
import { useAppStore } from '../../store/appStore';
import FacilityCard from '../Results/FacilityCard';

interface MapViewProps {
  facilities: Facility[];
}

// Check if Google Maps API key is available
const hasGoogleMapsKey = !!(import.meta.env?.VITE_GOOGLE_MAPS_API_KEY);

// Simple Map Fallback Component when Google Maps is not available
function MapFallback({ facilities, userLocation }: {
  facilities: Facility[];
  userLocation: { latitude: number; longitude: number } | null;
}) {
  return (
    <div className="h-full min-h-[500px] bg-slate-100 flex flex-col">
      {/* Map Placeholder Header */}
      <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-nhs-blue/10 rounded-lg flex items-center justify-center">
            <MapPin className="w-4 h-4 text-nhs-blue" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">Map View</p>
            <p className="text-xs text-slate-500">{facilities.length} facilities</p>
          </div>
        </div>
        {userLocation && (
          <a
            href={`https://www.google.com/maps/search/NHS+facilities/@${userLocation.latitude},${userLocation.longitude},14z`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm text-nhs-blue hover:underline"
          >
            Open in Google Maps
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>

      {/* Facility List with Mini Map Links */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-amber-800">Interactive map unavailable</p>
              <p className="text-amber-700 mt-0.5">
                Click on any facility to view it on Google Maps.
              </p>
            </div>
          </div>
        </div>

        {facilities.map((facility) => {
          const typeInfo = FACILITY_TYPES[facility.type] || { icon: '🏥', color: '#005EB8', label: 'Healthcare' };
          const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${facility.location.latitude},${facility.location.longitude}`;
          
          return (
            <a
              key={facility.id}
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-100 
                       hover:border-nhs-blue/30 hover:shadow-md transition-all group"
            >
              <div 
                className="w-10 h-10 rounded-lg flex items-center justify-center text-xl shrink-0"
                style={{ backgroundColor: `${typeInfo.color}15` }}
              >
                {typeInfo.icon}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-800 truncate text-sm group-hover:text-nhs-blue">
                  {facility.name}
                </p>
                <p className="text-xs text-slate-500">
                  {facility.distance_miles?.toFixed(1)} miles • {typeInfo.label}
                </p>
              </div>
              <Navigation className="w-4 h-4 text-slate-400 group-hover:text-nhs-blue shrink-0" />
            </a>
          );
        })}
      </div>
    </div>
  );
}

// Main Map Component
export default function MapView({ facilities }: MapViewProps) {
  const { userLocation, selectedFacilityId, setSelectedFacilityId } = useAppStore();
  const [mapError, setMapError] = useState(false);

  // If no Google Maps key or map error, show fallback
  if (!hasGoogleMapsKey || mapError) {
    return (
      <MapFallback 
        facilities={facilities} 
        userLocation={userLocation}
      />
    );
  }

  // Dynamic import of Google Maps components
  return (
    <GoogleMapWrapper 
      facilities={facilities}
      userLocation={userLocation}
      selectedFacilityId={selectedFacilityId}
      onSelectFacility={setSelectedFacilityId}
      onError={() => setMapError(true)}
    />
  );
}

// Google Maps Wrapper Component (loaded only when API key is available)
function GoogleMapWrapper({ 
  facilities, 
  userLocation, 
  selectedFacilityId, 
  onSelectFacility,
  onError 
}: {
  facilities: Facility[];
  userLocation: { latitude: number; longitude: number; name?: string; timestamp: number } | null;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string | null) => void;
  onError: () => void;
}) {
  const [GoogleMap, setGoogleMap] = useState<React.ComponentType<any> | null>(null);
  const [Marker, setMarker] = useState<React.ComponentType<any> | null>(null);
  const [InfoWindow, setInfoWindow] = useState<React.ComponentType<any> | null>(null);

  // Lazy load Google Maps components
  useMemo(() => {
    // Load the Maps JavaScript API itself first: the React components only wrap it
    Promise.all([import('@react-google-maps/api'), loadGoogleMaps()]).then(([{ GoogleMap: GM, Marker: M, InfoWindow: IW }]) => {
      setGoogleMap(() => GM);
      setMarker(() => M);
      setInfoWindow(() => IW);
    }).catch(() => {
      onError();
    });
  }, [onError]);

  const center = useMemo(() => {
    if (userLocation) {
      return { lat: userLocation.latitude, lng: userLocation.longitude };
    }
    if (facilities.length > 0) {
      return {
        lat: facilities[0].location.latitude,
        lng: facilities[0].location.longitude,
      };
    }
    return { lat: 54.9783, lng: -1.6178 }; // Newcastle default
  }, [userLocation, facilities]);

  const selectedFacility = useMemo(() => {
    return facilities.find((f) => f.id === selectedFacilityId);
  }, [facilities, selectedFacilityId]);

  // Show loading if components not ready
  if (!GoogleMap || !Marker) {
    return (
      <div className="h-full min-h-[500px] flex items-center justify-center bg-slate-100">
        <div className="text-center">
          <Loader2 className="w-8 h-8 text-nhs-blue animate-spin mx-auto mb-2" />
          <p className="text-slate-600">Loading map...</p>
        </div>
      </div>
    );
  }

  const mapContainerStyle = {
    width: '100%',
    height: '100%',
    minHeight: '500px',
  };

  const mapOptions = {
    disableDefaultUI: false,
    zoomControl: true,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: true,
    styles: [
      {
        featureType: 'poi.medical',
        stylers: [{ visibility: 'on' }],
      },
      {
        featureType: 'poi.business',
        stylers: [{ visibility: 'off' }],
      },
    ],
  };

  const MapComponent = GoogleMap;
  const MarkerComponent = Marker;
  const InfoWindowComponent = InfoWindow;

  return (
    <div className="relative w-full h-full">
      <MapComponent
        mapContainerStyle={mapContainerStyle}
        center={center}
        zoom={13}
        options={mapOptions}
        onClick={() => onSelectFacility(null)}
      >
        {/* User Location Marker */}
        {userLocation && MarkerComponent && (
          <MarkerComponent
            position={{ lat: userLocation.latitude, lng: userLocation.longitude }}
            title="Your location"
            zIndex={1000}
          />
        )}

        {/* Facility Markers */}
        {facilities.map((facility) => {
          return (
            <MarkerComponent
              key={facility.id}
              position={{
                lat: facility.location.latitude,
                lng: facility.location.longitude,
              }}
              title={facility.name}
              onClick={() => onSelectFacility(facility.id)}
              zIndex={facility.id === selectedFacilityId ? 999 : 1}
            />
          );
        })}

        {/* Info Window */}
        {selectedFacility && InfoWindowComponent && (
          <InfoWindowComponent
            position={{
              lat: selectedFacility.location.latitude,
              lng: selectedFacility.location.longitude,
            }}
            onCloseClick={() => onSelectFacility(null)}
          >
            <div className="w-72 p-1">
              <FacilityCard facility={selectedFacility} compact />
            </div>
          </InfoWindowComponent>
        )}
      </MapComponent>
    </div>
  );
}
