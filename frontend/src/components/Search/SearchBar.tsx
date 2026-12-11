import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, SlidersHorizontal, MapPin, Building2, Stethoscope, Loader2, Clock } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useAutocomplete } from '../../hooks/useSearch';
import { AutocompleteResult } from '../../types/search';

interface SearchBarProps {
  onSearch: (query?: string) => Promise<void>;
  onFilterClick: () => void;
  onClear?: () => void;
}

export default function SearchBar({ onSearch, onFilterClick, onClear }: SearchBarProps) {
  const { searchQuery, setSearchQuery, searchHistory, searchFilters } = useAppStore();
  const { suggestions, isLoading, fetchSuggestions, clearSuggestions } = useAutocomplete();
  const [isFocused, setIsFocused] = useState(false);
  const [localQuery, setLocalQuery] = useState(searchQuery);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Check if filters are active
  const hasActiveFilters = 
    searchFilters.facility_types.length > 0 ||
    searchFilters.services.length > 0 ||
    searchFilters.open_now ||
    searchFilters.open_24_hours ||
    !!searchFilters.open_late ||
    !!searchFilters.open_sunday;

  useEffect(() => {
    setLocalQuery(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    if (localQuery && localQuery.length >= 2) {
      fetchSuggestions(localQuery);
    } else {
      clearSuggestions();
    }
  }, [localQuery, fetchSuggestions, clearSuggestions]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (localQuery.trim()) {
      setSearchQuery(localQuery.trim());
      onSearch(localQuery.trim());
      setIsFocused(false);
      inputRef.current?.blur();
    }
  };

  const handleSuggestionClick = (suggestion: AutocompleteResult) => {
    setLocalQuery(suggestion.text);
    setSearchQuery(suggestion.text);
    onSearch(suggestion.text);
    setIsFocused(false);
    clearSuggestions();
  };

  const handleClear = () => {
    setLocalQuery('');
    setSearchQuery('');
    clearSuggestions();
    inputRef.current?.focus();
    // Also clear results
    if (onClear) {
      onClear();
    }
  };

  const showDropdown = isFocused && (suggestions.length > 0 || (searchHistory.length > 0 && !localQuery) || isLoading);

  const getSuggestionIcon = (type: string) => {
    switch (type) {
      case 'facility':
        return Building2;
      case 'service':
        return Stethoscope;
      case 'location':
        return MapPin;
      default:
        return Search;
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <form onSubmit={handleSubmit}>
        <div 
          className={`relative flex items-center bg-white rounded-2xl shadow-lg
                     transition-all duration-300 
                     ${isFocused ? 'ring-2 ring-white/50 shadow-xl' : ''}`}
        >
          {/* Search Icon */}
          <div className="pl-4 pr-1">
            {isLoading ? (
              <Loader2 className="w-5 h-5 text-slate-400 animate-spin" />
            ) : (
              <Search className="w-5 h-5 text-slate-400" />
            )}
          </div>

          {/* Input */}
          <input
            ref={inputRef}
            type="text"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setTimeout(() => setIsFocused(false), 200)}
            placeholder="Search pharmacies, GPs, services..."
            className="flex-1 px-2 py-4 bg-transparent outline-none text-slate-800
                     placeholder:text-slate-400 text-sm sm:text-base"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck="false"
          />

          {/* Clear Button */}
          {localQuery && (
            <button
              type="button"
              onClick={handleClear}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors touch-target"
              aria-label="Clear search"
            >
              <X className="w-4 h-4 text-slate-400" />
            </button>
          )}

          {/* Filter Button */}
          <button
            type="button"
            onClick={onFilterClick}
            className="relative p-3 hover:bg-slate-100 rounded-xl transition-colors touch-target"
            aria-label="Open filters"
          >
            <SlidersHorizontal className="w-5 h-5 text-slate-600" />
            {hasActiveFilters && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-brand rounded-full" />
            )}
          </button>

          {/* Search Button */}
          <button
            type="submit"
            className="bg-brand text-white px-4 sm:px-6 py-3 rounded-xl mr-1
                     hover:bg-brand-dark transition-colors font-medium text-sm sm:text-base
                     touch-target whitespace-nowrap"
          >
            Search
          </button>
        </div>
      </form>

      {/* Autocomplete Dropdown */}
      <AnimatePresence>
        {showDropdown && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl 
                     shadow-xl border border-slate-100 overflow-hidden z-50
                     max-h-[60vh] overflow-y-auto"
          >
            {/* Suggestions */}
            {suggestions.length > 0 && (
              <div className="py-2">
                <p className="px-4 py-2 text-xs text-slate-500 font-medium uppercase tracking-wider">
                  Suggestions
                </p>
                {suggestions.map((suggestion, index) => {
                  const Icon = getSuggestionIcon(suggestion.type);
                  return (
                    <button
                      key={`${suggestion.text}-${index}`}
                      onClick={() => handleSuggestionClick(suggestion)}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50
                               text-left transition-colors touch-target"
                    >
                      <div className="w-9 h-9 bg-brand/10 rounded-lg flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-brand" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-slate-800 truncate text-sm sm:text-base">
                          {suggestion.text}
                        </p>
                        {suggestion.subtext && (
                          <p className="text-xs sm:text-sm text-slate-500 truncate">
                            {suggestion.subtext}
                          </p>
                        )}
                      </div>
                      <span className="text-xs text-slate-400 capitalize shrink-0 bg-slate-100 px-2 py-1 rounded">
                        {suggestion.type.replace('_', ' ')}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Recent Searches */}
            {suggestions.length === 0 && searchHistory.length > 0 && !localQuery && !isLoading && (
              <div className="py-2">
                <p className="px-4 py-2 text-xs text-slate-500 font-medium uppercase tracking-wider">
                  Recent Searches
                </p>
                {searchHistory.slice(0, 5).map((query, index) => (
                  <button
                    key={`history-${index}`}
                    onClick={() => handleSuggestionClick({ text: query, type: 'query', score: 0 })}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50
                             text-left transition-colors touch-target"
                  >
                    <div className="w-9 h-9 bg-slate-100 rounded-lg flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-slate-400" />
                    </div>
                    <span className="text-slate-700 truncate text-sm sm:text-base">{query}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Loading */}
            {isLoading && suggestions.length === 0 && (
              <div className="py-8 text-center">
                <Loader2 className="w-6 h-6 text-brand animate-spin mx-auto mb-2" />
                <p className="text-sm text-slate-500">Searching...</p>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
