import { useState, useCallback, useEffect } from 'react';
import { useAppStore } from '../store/appStore';
import { locationApi } from '../services/api';

interface UseLocationReturn {
  latitude: number | null;
  longitude: number | null;
  locationName: string | null;
  isLoading: boolean;
  error: string | null;
  requestLocation: () => Promise<void>;
  setManualLocation: (lat: number, lng: number) => Promise<void>;
  clearError: () => void;
}

export function useLocation(): UseLocationReturn {
  const {
    userLocation,
    setUserLocation,
    locationError,
    setLocationError,
    isLoadingLocation,
    setIsLoadingLocation,
    setHasGrantedLocationPermission,
  } = useAppStore();
  
  const [locationName, setLocationName] = useState<string | null>(
    userLocation?.name || null
  );

  const clearError = useCallback(() => {
    setLocationError(null);
  }, [setLocationError]);

  const requestLocation = useCallback(async () => {
    // Check if geolocation is supported
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser');
      return;
    }

    setIsLoadingLocation(true);
    setLocationError(null);

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 15000, // 15 second timeout
          maximumAge: 300000, // Cache for 5 minutes
        });
      });

      const { latitude, longitude } = position.coords;
      
      // Get location name
      let name = 'Current Location';
      try {
        name = await locationApi.getLocationName(latitude, longitude);
      } catch (err) {
        console.log('Could not get location name, using default');
      }

      setUserLocation({
        latitude,
        longitude,
        name,
        timestamp: Date.now(),
      });
      setLocationName(name);
      setHasGrantedLocationPermission(true);
      setLocationError(null);
    } catch (error) {
      const geoError = error as GeolocationPositionError;
      let errorMessage = 'Unable to get your location';
      
      switch (geoError.code) {
        case geoError.PERMISSION_DENIED:
          errorMessage = 'Location permission denied. Please enable location access in your browser settings.';
          break;
        case geoError.POSITION_UNAVAILABLE:
          errorMessage = 'Location information unavailable. Please try again.';
          break;
        case geoError.TIMEOUT:
          errorMessage = 'Location request timed out. Please try again.';
          break;
        default:
          errorMessage = 'Unable to get your location. Please try again or enter a postcode.';
      }
      
      setLocationError(errorMessage);
    } finally {
      setIsLoadingLocation(false);
    }
  }, [setUserLocation, setLocationError, setIsLoadingLocation, setHasGrantedLocationPermission]);

  const setManualLocation = useCallback(async (lat: number, lng: number) => {
    setIsLoadingLocation(true);
    setLocationError(null);
    
    try {
      let name = 'Selected Location';
      try {
        name = await locationApi.getLocationName(lat, lng);
      } catch (err) {
        console.log('Could not get location name');
      }

      setUserLocation({
        latitude: lat,
        longitude: lng,
        name,
        timestamp: Date.now(),
      });
      setLocationName(name);
    } catch (err) {
      setLocationError('Failed to set location. Please try again.');
    } finally {
      setIsLoadingLocation(false);
    }
  }, [setUserLocation, setIsLoadingLocation, setLocationError]);

  // Update location name when userLocation changes
  useEffect(() => {
    if (userLocation?.name) {
      setLocationName(userLocation.name);
    }
  }, [userLocation?.name]);

  return {
    latitude: userLocation?.latitude || null,
    longitude: userLocation?.longitude || null,
    locationName,
    isLoading: isLoadingLocation,
    error: locationError,
    requestLocation,
    setManualLocation,
    clearError,
  };
}
