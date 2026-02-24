import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Facility, FacilityType, Location } from '../types/facility';
import { SearchFilters, DEFAULT_FILTERS } from '../types/search';

interface UserLocation {
  latitude: number;
  longitude: number;
  name?: string;
  timestamp: number;
}

interface FavoriteItem {
  facilityId: string;
  facilityName: string;
  facilityType: FacilityType;
  addedAt: string;
}

interface AppSettings {
  darkMode: boolean;
  fontSize: 'small' | 'medium' | 'large' | 'xlarge';
  highContrast: boolean;
  reducedMotion: boolean;
  notifications: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  darkMode: false,
  fontSize: 'medium',
  highContrast: false,
  reducedMotion: false,
  notifications: false,
};

interface AppState {
  // Onboarding
  hasSeenWelcome: boolean;
  hasGrantedLocationPermission: boolean;
  setHasSeenWelcome: (seen: boolean) => void;
  setHasGrantedLocationPermission: (granted: boolean) => void;
  
  // User location
  userLocation: UserLocation | null;
  locationError: string | null;
  isLoadingLocation: boolean;
  setUserLocation: (location: UserLocation | null) => void;
  setLocationError: (error: string | null) => void;
  setIsLoadingLocation: (loading: boolean) => void;
  
  // Search
  searchQuery: string;
  searchFilters: SearchFilters;
  searchResults: Facility[];
  isSearching: boolean;
  searchLocation: Location | null;
  setSearchQuery: (query: string) => void;
  setSearchFilters: (filters: SearchFilters) => void;
  updateSearchFilter: <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void;
  setSearchResults: (results: Facility[]) => void;
  setIsSearching: (searching: boolean) => void;
  setSearchLocation: (location: Location | null) => void;
  clearSearch: () => void;
  
  // View state
  viewMode: 'map' | 'list';
  selectedFacilityId: string | null;
  setViewMode: (mode: 'map' | 'list') => void;
  setSelectedFacilityId: (id: string | null) => void;
  
  // Favorites
  favorites: FavoriteItem[];
  addFavorite: (facility: Facility) => void;
  removeFavorite: (facilityId: string) => void;
  isFavorite: (facilityId: string) => boolean;
  
  // Search history
  searchHistory: string[];
  addToSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  
  // Settings
  settings: AppSettings;
  setDarkMode: (enabled: boolean) => void;
  setFontSize: (size: 'small' | 'medium' | 'large' | 'xlarge') => void;
  setHighContrast: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setNotifications: (enabled: boolean) => void;
  
  // Comparison
  compareList: string[];
  addToCompare: (facilityId: string) => void;
  removeFromCompare: (facilityId: string) => void;
  clearCompare: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Onboarding
      hasSeenWelcome: false,
      hasGrantedLocationPermission: false,
      setHasSeenWelcome: (seen) => set({ hasSeenWelcome: seen }),
      setHasGrantedLocationPermission: (granted) => set({ hasGrantedLocationPermission: granted }),
      
      // User location
      userLocation: null,
      locationError: null,
      isLoadingLocation: false,
      setUserLocation: (location) => set({ userLocation: location, locationError: null }),
      setLocationError: (error) => set({ locationError: error }),
      setIsLoadingLocation: (loading) => set({ isLoadingLocation: loading }),
      
      // Search
      searchQuery: '',
      searchFilters: DEFAULT_FILTERS,
      searchResults: [],
      isSearching: false,
      searchLocation: null,
      setSearchQuery: (query) => set({ searchQuery: query }),
      setSearchFilters: (filters) => set({ searchFilters: filters }),
      updateSearchFilter: (key, value) => set((state) => ({
        searchFilters: { ...state.searchFilters, [key]: value }
      })),
      setSearchResults: (results) => set({ searchResults: results }),
      setIsSearching: (searching) => set({ isSearching: searching }),
      setSearchLocation: (location) => set({ searchLocation: location }),
      clearSearch: () => set({
        searchQuery: '',
        searchFilters: DEFAULT_FILTERS,
        searchResults: [],
        searchLocation: null,
      }),
      
      // View state
      viewMode: 'list',
      selectedFacilityId: null,
      setViewMode: (mode) => set({ viewMode: mode }),
      setSelectedFacilityId: (id) => set({ selectedFacilityId: id }),
      
      // Favorites
      favorites: [],
      addFavorite: (facility) => set((state) => ({
        favorites: [
          ...state.favorites,
          {
            facilityId: facility.id,
            facilityName: facility.name,
            facilityType: facility.type,
            addedAt: new Date().toISOString(),
          },
        ],
      })),
      removeFavorite: (facilityId) => set((state) => ({
        favorites: state.favorites.filter((f) => f.facilityId !== facilityId),
      })),
      isFavorite: (facilityId) => get().favorites.some((f) => f.facilityId === facilityId),
      
      // Search history
      searchHistory: [],
      addToSearchHistory: (query) => set((state) => {
        const filtered = state.searchHistory.filter((q) => q !== query);
        return {
          searchHistory: [query, ...filtered].slice(0, 10),
        };
      }),
      clearSearchHistory: () => set({ searchHistory: [] }),
      
      // Settings
      settings: DEFAULT_SETTINGS,
      setDarkMode: (enabled) => set((state) => ({
        settings: { ...state.settings, darkMode: enabled }
      })),
      setFontSize: (size) => set((state) => ({
        settings: { ...state.settings, fontSize: size }
      })),
      setHighContrast: (enabled) => set((state) => ({
        settings: { ...state.settings, highContrast: enabled }
      })),
      setReducedMotion: (enabled) => set((state) => ({
        settings: { ...state.settings, reducedMotion: enabled }
      })),
      setNotifications: (enabled) => set((state) => ({
        settings: { ...state.settings, notifications: enabled }
      })),
      
      // Comparison
      compareList: [],
      addToCompare: (facilityId) => set((state) => ({
        compareList: state.compareList.includes(facilityId) 
          ? state.compareList 
          : [...state.compareList, facilityId].slice(0, 3) // Max 3 items
      })),
      removeFromCompare: (facilityId) => set((state) => ({
        compareList: state.compareList.filter((id) => id !== facilityId)
      })),
      clearCompare: () => set({ compareList: [] }),
    }),
    {
      name: 'nhs-locator-storage',
      partialize: (state) => ({
        hasSeenWelcome: state.hasSeenWelcome,
        hasGrantedLocationPermission: state.hasGrantedLocationPermission,
        userLocation: state.userLocation,
        favorites: state.favorites,
        searchHistory: state.searchHistory,
        viewMode: state.viewMode,
        settings: state.settings,
        compareList: state.compareList,
      }),
    }
  )
);
