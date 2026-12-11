import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Map, List, SlidersHorizontal, ChevronDown, ArrowUpDown, Check } from 'lucide-react';
import { SearchFilters } from '../../types/search';
import { hoursFilterActive } from '../../utils/filters';
import { useAppStore } from '../../store/appStore';
import { Facility } from '../../types/facility';
import ListView from './ListView';
import MapView from '../Map/MapView';

interface ResultsViewProps {
  facilities: Facility[];
  isLoading: boolean;
  /** How many results there were before filters were applied */
  unfilteredCount?: number;
  viewMode: 'map' | 'list';
  onFilterClick: () => void;
}

type SortOption = 'distance' | 'rating' | 'name';

export default function ResultsView({ 
  facilities, 
  isLoading, 
  unfilteredCount,
  viewMode,
  onFilterClick 
}: ResultsViewProps) {
  const { setViewMode, searchFilters, updateSearchFilter } = useAppStore();
  const hiddenCount = (unfilteredCount ?? facilities.length) - facilities.length;
  const quickFilters: { key: keyof SearchFilters; label: string }[] = [
    { key: 'open_now', label: 'Open now' },
    { key: 'open_late', label: 'Open late (8pm+)' },
    { key: 'open_sunday', label: 'Open Sunday' },
    { key: 'open_24_hours', label: 'Open 24 hours' },
  ];
  const [sortBy, setSortBy] = useState<SortOption>('distance');
  const [showSortMenu, setShowSortMenu] = useState(false);

  // Sort facilities
  const sortedFacilities = [...facilities].sort((a, b) => {
    switch (sortBy) {
      case 'distance':
        return (a.distance_km || 0) - (b.distance_km || 0);
      case 'rating':
        return (b.rating || 0) - (a.rating || 0);
      case 'name':
        return a.name.localeCompare(b.name);
      default:
        return 0;
    }
  });

  const sortOptions: { value: SortOption; label: string }[] = [
    { value: 'distance', label: 'Nearest first' },
    { value: 'rating', label: 'Highest rated' },
    { value: 'name', label: 'Name A-Z' },
  ];

  return (
    <section className="flex-1 flex flex-col bg-slate-50">
      {/* Results Header */}
      <div className="bg-white border-b border-slate-100 sticky top-14 sm:top-16 z-30">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          {/* Results Count */}
          <div className="flex-1 min-w-0">
            <span className="text-slate-800 font-medium text-sm sm:text-base">
              {facilities.length} {facilities.length === 1 ? 'result' : 'results'}
            </span>
            {hiddenCount > 0 && (
              <span className="ml-1.5 text-xs sm:text-sm text-slate-500">of {unfilteredCount}</span>
            )}
          </div>

          {/* Sort & Filter Controls */}
          <div className="flex items-center gap-2">
            {/* Sort Dropdown */}
            <div className="relative">
              <button
                onClick={() => setShowSortMenu(!showSortMenu)}
                className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 
                         hover:bg-slate-100 rounded-lg transition-colors"
              >
                <ArrowUpDown className="w-4 h-4" />
                <span className="hidden xs:inline">
                  {sortOptions.find(o => o.value === sortBy)?.label}
                </span>
                <ChevronDown className={`w-4 h-4 transition-transform ${showSortMenu ? 'rotate-180' : ''}`} />
              </button>
              
              <AnimatePresence>
                {showSortMenu && (
                  <>
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 z-40"
                      onClick={() => setShowSortMenu(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="absolute right-0 top-full mt-1 bg-white rounded-xl shadow-lg border 
                               border-slate-100 py-1 min-w-[160px] z-50"
                    >
                      {sortOptions.map((option) => (
                        <button
                          key={option.value}
                          onClick={() => {
                            setSortBy(option.value);
                            setShowSortMenu(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-sm transition-colors
                                    ${sortBy === option.value 
                                      ? 'bg-brand/5 text-brand font-medium' 
                                      : 'text-slate-700 hover:bg-slate-50'}`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Filter Button */}
            <button
              onClick={onFilterClick}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-600 
                       hover:bg-slate-100 rounded-lg transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden xs:inline">Filters</span>
            </button>

            {/* View Toggle */}
            <div className="flex bg-slate-100 rounded-lg p-1">
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-md transition-all ${
                  viewMode === 'list' 
                    ? 'bg-white shadow-sm text-brand' 
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                aria-label="List view"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('map')}
                className={`p-2 rounded-md transition-all ${
                  viewMode === 'map' 
                    ? 'bg-white shadow-sm text-brand' 
                    : 'text-slate-500 hover:text-slate-700'
                }`}
                aria-label="Map view"
              >
                <Map className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        {/* Opening-hours quick filters */}
        <div className="max-w-3xl mx-auto px-4 pb-3 flex gap-2 overflow-x-auto" role="group" aria-label="Opening hours filters">
          {quickFilters.map(({ key, label }) => {
            const on = !!searchFilters[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={on}
                onClick={() => updateSearchFilter(key, !on)}
                className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition-colors
                  ${on ? 'bg-brand text-white border-brand' : 'bg-white text-slate-700 border-slate-200 hover:border-brand'}`}
              >
                {on && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                {label}
              </button>
            );
          })}
        </div>
        {hoursFilterActive(searchFilters) && hiddenCount > 0 && (
          <p className="max-w-3xl mx-auto px-4 pb-3 text-xs text-slate-500">
            Showing places whose published hours match. Places with no listed hours are hidden, so phone ahead if
            you need one nearby.
          </p>
        )}
      </div>

      {/* Results Content */}
      <div className="flex-1 relative">
        <AnimatePresence mode="wait">
          {viewMode === 'list' ? (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full"
            >
              <ListView facilities={sortedFacilities} isLoading={isLoading} />
            </motion.div>
          ) : (
            <motion.div
              key="map"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full min-h-[500px]"
            >
              <MapView facilities={sortedFacilities} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
