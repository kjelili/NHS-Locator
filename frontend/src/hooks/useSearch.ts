import { useState, useCallback, useRef, useEffect } from 'react';
import { useAppStore } from '../store/appStore';
import { searchApi } from '../services/api';
import { Facility } from '../types/facility';
import { SearchQuery, AutocompleteResult, DEFAULT_SEARCH_QUERY } from '../types/search';

/** When a search finds nothing nearby, it's retried at these radii before giving up. */
export const WIDER_RADII_KM = [25, 50];

export interface LastSearch {
  types: string[];
  /** Radius the person asked for */
  requestedKm: number;
  /** Radius the results came from (bigger if we had to widen) */
  radiusKm: number;
  count: number;
}

interface UseSearchReturn {
  results: Facility[];
  total: number;
  isLoading: boolean;
  error: string | null;
  hasMore: boolean;
  interpretedQuery: string | null;
  suggestedFilters: string[];
  relatedSearches: string[];
  search: (query?: string) => Promise<void>;
  quickSearch: (type: string, radiusKm?: number) => Promise<void>;
  multiSearch: (types: string[], radiusKm?: number) => Promise<void>;
  loadMore: () => Promise<void>;
  clearResults: () => void;
  clearError: () => void;
  lastSearch: LastSearch | null;
}

export function useSearch(): UseSearchReturn {
  const {
    setSearchResults,
    setIsSearching,
    addToSearchHistory,
  } = useAppStore();

  const [results, setResults] = useState<Facility[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [interpretedQuery, setInterpretedQuery] = useState<string | null>(null);
  const [suggestedFilters, setSuggestedFilters] = useState<string[]>([]);
  const [relatedSearches, setRelatedSearches] = useState<string[]>([]);
  const [lastSearch, setLastSearch] = useState<LastSearch | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const search = useCallback(async (query?: string) => {
    setLastSearch(null);
    // Get CURRENT state from store at time of search (not from closure)
    const currentState = useAppStore.getState();
    const currentLocation = currentState.userLocation;
    const currentSearchQuery = currentState.searchQuery;
    const currentFilters = currentState.searchFilters;
    
    const searchText = query ?? currentSearchQuery;
    
    // If no location and no search text, show error
    if (!currentLocation && !searchText) {
      setError('Please enable location or enter a search term');
      return;
    }

    // Use default location if no user location
    const lat = currentLocation?.latitude ?? 51.5074; // London default
    const lng = currentLocation?.longitude ?? -0.1278;

    console.log('🔍 Search for:', searchText || '(nearby)');
    console.log('📍 Using CURRENT location:', lat.toFixed(4), lng.toFixed(4), currentLocation ? `(${currentLocation.name || 'user location'})` : '(default: London)');

    setIsLoading(true);
    setIsSearching(true);
    setError(null);
    setPage(1);

    try {
      const searchParams: SearchQuery = {
        ...DEFAULT_SEARCH_QUERY,
        query: searchText || undefined,
        latitude: lat,
        longitude: lng,
        filters: currentFilters,
        page: 1,
      };

      const response = await searchApi.search(searchParams);

      setResults(response.facilities);
      setSearchResults(response.facilities);
      setTotal(response.total);
      setHasMore(response.has_more);
      setInterpretedQuery(response.interpreted_query || null);
      setSuggestedFilters(response.suggested_filters || []);
      setRelatedSearches(response.related_searches || []);

      if (searchText) {
        addToSearchHistory(searchText);
      }

      // Clear error on success
      setError(null);
    } catch (err: any) {
      console.error('Search error:', err);
      
      // Provide user-friendly error messages
      let errorMessage = 'Failed to search. Please try again.';
      
      if (err.code === 'ERR_NETWORK') {
        errorMessage = 'Network error. Please check your connection.';
      } else if (err.response?.status === 429) {
        errorMessage = 'Too many requests. Please wait a moment.';
      } else if (err.response?.status >= 500) {
        errorMessage = 'Server error. Please try again later.';
      }
      
      setError(errorMessage);
      setResults([]);
    } finally {
      setIsLoading(false);
      setIsSearching(false);
    }
  }, [setSearchResults, setIsSearching, addToSearchHistory]);

  /**
   * Search one or more service types. If nothing is found, widen the radius
   * (to 25 then 50 km) rather than show an empty screen; lastSearch records
   * what was asked and what radius the results come from.
   */
  const runSearch = useCallback(async (types: string[], radiusKm: number) => {
    if (types.length === 0) return;
    const currentLocation = useAppStore.getState().userLocation;
    const lat = currentLocation?.latitude ?? 51.5074;
    const lng = currentLocation?.longitude ?? -0.1278;

    setIsLoading(true);
    setIsSearching(true);
    setError(null);

    try {
      let merged: Facility[] = [];
      let usedKm = radiusKm;
      for (const km of [radiusKm, ...WIDER_RADII_KM.filter((r) => r > radiusKm)]) {
        const seen = new Set<string>();
        merged = [];
        let failures = 0;
        for (const type of types) {
          try {
            for (const f of await searchApi.quickSearch(type, lat, lng, km)) {
              if (!seen.has(f.id)) {
                seen.add(f.id);
                merged.push(f);
              }
            }
          } catch (err) {
            failures += 1;
            console.error('Search failed for', type, err);
          }
        }
        if (failures === types.length) throw new Error('All searches failed');
        usedKm = km;
        if (merged.length > 0) break;
      }
      merged.sort((a, b) => (a.distance_km ?? Infinity) - (b.distance_km ?? Infinity));
      setResults(merged);
      setSearchResults(merged);
      setTotal(merged.length);
      setHasMore(false);
      setLastSearch({ types, requestedKm: radiusKm, radiusKm: usedKm, count: merged.length });
    } catch {
      setLastSearch(null);
      setError('Service data is temporarily unavailable. Please try again in a few minutes.');
    } finally {
      setIsLoading(false);
      setIsSearching(false);
    }
  }, [setSearchResults, setIsSearching]);

  const quickSearch = useCallback(
    (type: string, radiusKm: number = 10) => runSearch([type], radiusKm),
    [runSearch]
  );

  // Search several service types at once (e.g. picked on the welcome screen).
  // Runs one type at a time: the first call fetches the area, the rest hit the cache.
  const multiSearch = useCallback(
    (types: string[], radiusKm: number = 10) => runSearch(types, radiusKm),
    [runSearch]
  );

  const loadMore = useCallback(async () => {
    if (!hasMore || isLoading) return;

    setIsLoading(true);
    const nextPage = page + 1;

    try {
      // Get CURRENT state from store
      const currentState = useAppStore.getState();
      const currentLocation = currentState.userLocation;
      const currentSearchQuery = currentState.searchQuery;
      const currentFilters = currentState.searchFilters;
      
      const lat = currentLocation?.latitude ?? 51.5074;
      const lng = currentLocation?.longitude ?? -0.1278;

      const searchParams: SearchQuery = {
        ...DEFAULT_SEARCH_QUERY,
        query: currentSearchQuery || undefined,
        latitude: lat,
        longitude: lng,
        filters: currentFilters,
        page: nextPage,
      };

      const response = await searchApi.search(searchParams);

      // Never show the same place twice when appending a page
      setResults(prev => {
        const ids = new Set(prev.map(f => f.id));
        return [...prev, ...response.facilities.filter(f => !ids.has(f.id))];
      });
      setPage(nextPage);
      setHasMore(response.has_more);
    } catch (err) {
      console.error('Load more error:', err);
      // Don't show error for load more failures
    } finally {
      setIsLoading(false);
    }
  }, [hasMore, isLoading, page]);

  const clearResults = useCallback(() => {
    setResults([]);
    setLastSearch(null);
    setTotal(0);
    setHasMore(false);
    setPage(1);
    setError(null);
    setInterpretedQuery(null);
    setSuggestedFilters([]);
    setRelatedSearches([]);
  }, []);

  return {
    results,
    total,
    isLoading,
    error,
    hasMore,
    interpretedQuery,
    suggestedFilters,
    relatedSearches,
    search,
    quickSearch,
    multiSearch,
    loadMore,
    clearResults,
    clearError,
    lastSearch,
  };
}

// Autocomplete hook
interface UseAutocompleteReturn {
  suggestions: AutocompleteResult[];
  isLoading: boolean;
  fetchSuggestions: (query: string) => void;
  clearSuggestions: () => void;
}

export function useAutocomplete(): UseAutocompleteReturn {
  const { userLocation } = useAppStore();
  const [suggestions, setSuggestions] = useState<AutocompleteResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  const abortControllerRef = useRef<AbortController>();

  const fetchSuggestions = useCallback((query: string) => {
    // Clear any pending request
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    // Cancel any in-flight request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    if (query.length < 2) {
      setSuggestions([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    debounceRef.current = setTimeout(async () => {
      abortControllerRef.current = new AbortController();

      try {
        const response = await searchApi.autocomplete(
          query,
          userLocation?.latitude,
          userLocation?.longitude,
          8
        );
        setSuggestions(response.suggestions);
      } catch (err: any) {
        // Ignore abort errors
        if (err.name !== 'AbortError') {
          console.error('Autocomplete error:', err);
          setSuggestions([]);
        }
      } finally {
        setIsLoading(false);
      }
    }, 300);
  }, [userLocation]);

  const clearSuggestions = useCallback(() => {
    setSuggestions([]);
    setIsLoading(false);
    
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return {
    suggestions,
    isLoading,
    fetchSuggestions,
    clearSuggestions,
  };
}
