import { useCallback } from 'react';
import { useAppStore } from '../store/appStore';
import { Facility } from '../types/facility';
import { favoritesApi } from '../services/api';

interface UseFavoritesReturn {
  favorites: Array<{
    facilityId: string;
    facilityName: string;
    facilityType: string;
    addedAt: string;
  }>;
  isFavorite: (facilityId: string) => boolean;
  toggleFavorite: (facility: Facility) => void;
  addFavorite: (facility: Facility) => void;
  removeFavorite: (facilityId: string) => void;
  exportFavorites: () => Promise<void>;
  validateFavorites: () => Promise<void>;
}

export function useFavorites(): UseFavoritesReturn {
  const {
    favorites,
    addFavorite: storeAddFavorite,
    removeFavorite: storeRemoveFavorite,
    isFavorite,
  } = useAppStore();

  const toggleFavorite = useCallback((facility: Facility) => {
    if (isFavorite(facility.id)) {
      storeRemoveFavorite(facility.id);
    } else {
      storeAddFavorite(facility);
    }
  }, [isFavorite, storeAddFavorite, storeRemoveFavorite]);

  const addFavorite = useCallback((facility: Facility) => {
    if (!isFavorite(facility.id)) {
      storeAddFavorite(facility);
    }
  }, [isFavorite, storeAddFavorite]);

  const removeFavorite = useCallback((facilityId: string) => {
    storeRemoveFavorite(facilityId);
  }, [storeRemoveFavorite]);

  const exportFavorites = useCallback(async () => {
    try {
      const facilityIds = favorites.map(f => f.facilityId);
      const data = await favoritesApi.export(facilityIds);
      
      // Create download
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nhs-favorites-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export error:', error);
    }
  }, [favorites]);

  const validateFavorites = useCallback(async () => {
    try {
      const toValidate = favorites.map(f => ({
        facility_id: f.facilityId,
        facility_name: f.facilityName,
      }));
      
      const results = await favoritesApi.validateBatch(toValidate);
      
      // Remove invalid favorites
      results.forEach((result: { facility_id: string; is_valid: boolean }) => {
        if (!result.is_valid) {
          storeRemoveFavorite(result.facility_id);
        }
      });
    } catch (error) {
      console.error('Validation error:', error);
    }
  }, [favorites, storeRemoveFavorite]);

  return {
    favorites,
    isFavorite,
    toggleFavorite,
    addFavorite,
    removeFavorite,
    exportFavorites,
    validateFavorites,
  };
}
