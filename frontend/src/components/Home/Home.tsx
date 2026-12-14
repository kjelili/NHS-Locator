import { useEffect, useRef, useState, useMemo } from 'react';
import { applyFilters } from '../../utils/filters';
import { trackSearch } from '../../utils/analytics';
import { Link, useLocation as useRouterLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Loader2, Search, AlertCircle, RefreshCw, ArrowLeft, Navigation, Stethoscope, History } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useLocation } from '../../hooks/useLocation';
import { useSearch } from '../../hooks/useSearch';
import Header from '../common/Header';
import SearchBar from '../Search/SearchBar';
import VoiceSearch from '../Search/VoiceSearch';
import QuickActions from '../Search/QuickActions';
import ServiceGuidance from '../Guidance/ServiceGuidance';
import PharmacyFirstChecker from '../Guidance/PharmacyFirstChecker';
import PostcodeSearch from '../Search/PostcodeSearch';
import EmergencyBanner from '../common/EmergencyBanner';
import SymptomChecker from '../SymptomChecker/SymptomChecker';
import HealthTips from '../HealthTips/HealthTips';
import RecentVisits from '../History/RecentVisits';
import ResultsView from '../Results/ResultsView';
import NoResults, { searchPhrase } from '../Results/NoResults';
import FilterPanel from '../Filters/FilterPanel';
import ComparePanel from '../Compare/ComparePanel';

export default function Home() {
  const { userLocation, viewMode, searchResults, setSearchResults, setUserLocation, hasGrantedLocationPermission, searchFilters } = useAppStore();
  const { locationName, isLoading: isLoadingLocation, requestLocation } = useLocation();
  const { results, isLoading: isSearching, search, quickSearch, multiSearch, clearResults, error: searchError, lastSearch } = useSearch();
  const routerLocation = useRouterLocation();
  const navigate = useNavigate();
  const ranWelcomeSearch = useRef(false);
  // Services in the current search, for the guidance panels above results
  const [activeServices, setActiveServices] = useState<string[]>([]);
  const [showPharmacyFirst, setShowPharmacyFirst] = useState(false);
  const runQuickSearch = (type: string, radiusKm?: number) => {
    setActiveServices([type]);
    trackSearch([type]);
    return quickSearch(type, radiusKm);
  };
  const [showFilters, setShowFilters] = useState(false);
  const [showPostcodeSearch, setShowPostcodeSearch] = useState(false);
  const [showSymptomChecker, setShowSymptomChecker] = useState(false);
  const [showRecentVisits, setShowRecentVisits] = useState(false);

  // Clear all results and start fresh
  const handleNewSearch = () => {
    setActiveServices([]);
    clearResults();
    setSearchResults([]);
  };

  // Handle postcode location set
  const handlePostcodeLocation = (lat: number, lng: number, name: string) => {
    setUserLocation({
      latitude: lat,
      longitude: lng,
      name: name,
      timestamp: Date.now(),
    });
    // Clear previous results so user can search fresh
    handleNewSearch();
  };

  // Request location on mount if needed
  useEffect(() => {
    const shouldRefreshLocation = () => {
      // No location at all - request it
      if (!userLocation) return true;
      
      // Location is stale (older than 10 minutes) and we have permission - refresh
      const TEN_MINUTES = 10 * 60 * 1000;
      const isStale = Date.now() - (userLocation.timestamp || 0) > TEN_MINUTES;
      if (isStale && hasGrantedLocationPermission) return true;
      
      return false;
    };

    if (shouldRefreshLocation()) {
      console.log('📍 Requesting fresh location...');
      requestLocation();
    } else if (userLocation) {
      console.log('📍 Using cached location:', userLocation.name, userLocation.latitude.toFixed(4), userLocation.longitude.toFixed(4));
    }
  }, []);

  // Services picked on the welcome screen arrive as router state: search them once
  useEffect(() => {
    const services = (routerLocation.state as { services?: string[] } | null)?.services;
    if (!services?.length || ranWelcomeSearch.current) return;
    ranWelcomeSearch.current = true;
    setActiveServices(services);
    trackSearch(services);
    multiSearch(services);
    // Clear the state so a refresh or back-navigation doesn't search again
    navigate(routerLocation.pathname, { replace: true, state: null });
  }, [routerLocation, multiSearch, navigate]);

  const displayResults = results.length > 0 ? results : searchResults;
  const hasResults = displayResults.length > 0;
  const filteredResults = useMemo(
    () => applyFilters(displayResults, searchFilters),
    [displayResults, searchFilters]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Header />
      
      <main className="flex-1 flex flex-col">
        {/* Hero Section with Search */}
        <section className="bg-gradient-to-br from-brand via-brand-dark to-brand relative overflow-hidden">
          {/* Background Pattern */}
          <div className="absolute inset-0 opacity-10">
            <div className="absolute inset-0 bg-grid-white [mask-image:linear-gradient(0deg,transparent,white,transparent)]" />
          </div>
          
          {/* Animated Background Orbs */}
          <motion.div 
            className="absolute -top-20 -right-20 w-64 h-64 bg-white/5 rounded-full blur-3xl"
            animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
            transition={{ duration: 8, repeat: Infinity }}
          />
          <motion.div 
            className="absolute -bottom-20 -left-20 w-48 h-48 bg-brand-aqua/20 rounded-full blur-3xl"
            animate={{ scale: [1.2, 1, 1.2], opacity: [0.3, 0.5, 0.3] }}
            transition={{ duration: 10, repeat: Infinity }}
          />

          <div className="relative z-10 px-4 pt-6 pb-8 sm:px-6 sm:pt-8 sm:pb-10">
            <div className="max-w-3xl mx-auto">
              {/* Location Display */}
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 mb-6"
              >
                {isLoadingLocation ? (
                  <div className="flex items-center gap-2 text-white/80 bg-white/10 px-4 py-2 rounded-full">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm">Finding your location...</span>
                  </div>
                ) : (
                  <>
                    {/* Current Location Button */}
                    {userLocation ? (
                      <button
                        onClick={requestLocation}
                        className="group flex items-center gap-2 text-white/90 hover:text-white 
                                 transition-colors bg-white/10 hover:bg-white/20 px-4 py-2.5 rounded-full
                                 border border-white/10 hover:border-white/20"
                      >
                        <MapPin className="w-4 h-4" />
                        <span className="text-sm font-medium max-w-[180px] truncate">
                          {locationName || 'Current Location'}
                        </span>
                        <RefreshCw className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ) : (
                      <button
                        onClick={requestLocation}
                        className="flex items-center gap-2 text-white bg-white/20 
                                 hover:bg-white/30 px-4 py-2.5 rounded-full transition-all
                                 border border-white/20 hover:border-white/40"
                      >
                        <Navigation className="w-4 h-4" />
                        <span className="text-sm font-medium">Use My Location</span>
                      </button>
                    )}

                    {/* Divider */}
                    <span className="text-white/40 text-sm hidden sm:block">or</span>

                    {/* Postcode Button */}
                    <button
                      onClick={() => setShowPostcodeSearch(true)}
                      className="flex items-center gap-2 text-white/80 hover:text-white
                               bg-white/5 hover:bg-white/15 px-4 py-2.5 rounded-full transition-all
                               border border-white/10 hover:border-white/20"
                    >
                      <Search className="w-4 h-4" />
                      <span className="text-sm font-medium">Search by Postcode</span>
                    </button>
                  </>
                )}
              </motion.div>

              {/* Search Bar with Voice Search */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="relative"
              >
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <SearchBar 
                      onSearch={search} 
                      onFilterClick={() => setShowFilters(true)} 
                      onClear={handleNewSearch}
                    />
                  </div>
                  <div className="bg-white rounded-xl shadow-lg">
                    <VoiceSearch onResult={search} />
                  </div>
                </div>
              </motion.div>

              {/* Feature Buttons Row */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="flex items-center justify-center gap-2 mt-4"
              >
                {/* Symptom Checker Button */}
                <button
                  onClick={() => setShowSymptomChecker(true)}
                  className="flex items-center gap-2 text-white/90 hover:text-white 
                           bg-white/10 hover:bg-white/20 px-4 py-2.5 rounded-full transition-all
                           border border-white/10 hover:border-white/20 text-sm font-medium"
                >
                  <Stethoscope className="w-4 h-4" />
                  <span>Symptom Checker</span>
                </button>

                {/* Recent Visits Button */}
                <button
                  onClick={() => setShowRecentVisits(true)}
                  className="flex items-center gap-2 text-white/80 hover:text-white 
                           bg-white/5 hover:bg-white/15 px-4 py-2.5 rounded-full transition-all
                           border border-white/10 hover:border-white/20 text-sm font-medium"
                >
                  <History className="w-4 h-4" />
                  <span className="hidden sm:inline">Recent Visits</span>
                </button>
              </motion.div>

              {/* Quick Actions - Always visible */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <QuickActions onQuickSearch={runQuickSearch} isLoading={isSearching} />
                <div className="mt-4 flex justify-center">
                  <button
                    onClick={() => setShowPharmacyFirst(true)}
                    className="inline-flex items-center gap-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/20
                             px-4 py-2 text-sm font-medium text-white transition-all"
                  >
                    Can a pharmacy treat you? Check Pharmacy First
                  </button>
                </div>
              </motion.div>

              {/* New Search Button - Shows when results exist */}
              {hasResults && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex justify-center mt-4"
                >
                  <button
                    onClick={handleNewSearch}
                    className="flex items-center gap-2 text-white/80 hover:text-white 
                             bg-white/10 hover:bg-white/20 px-4 py-2 rounded-full 
                             transition-all text-sm font-medium border border-white/10"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    New Search
                  </button>
                </motion.div>
              )}
            </div>
          </div>
        </section>

        {/* Search Error */}
        <AnimatePresence>
          {searchError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-amber-50 border-b border-amber-100"
            >
              <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                <p className="text-sm text-amber-800">{searchError}</p>
                <button 
                  onClick={() => search()}
                  className="ml-auto text-sm font-medium text-amber-700 hover:text-amber-900"
                >
                  Retry
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Service guidance: 999 / urgent care / Pharmacy First / NHS dentists */}
        {activeServices.length > 0 && (
          <div className="max-w-3xl mx-auto px-4 pt-4">
            <ServiceGuidance
              services={activeServices}
              onSearch={(t) => { runQuickSearch(t); }}
              onOpenPharmacyFirst={() => setShowPharmacyFirst(true)}
            />
          </div>
        )}

        <PharmacyFirstChecker
          open={showPharmacyFirst}
          onClose={() => setShowPharmacyFirst(false)}
          onFindPharmacies={() => { runQuickSearch('pharmacy'); }}
        />

        {/* Results Section */}
        <AnimatePresence mode="wait">
          {hasResults && (
            <motion.div
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1"
            >
              {lastSearch && lastSearch.count > 0 && lastSearch.radiusKm > lastSearch.requestedKm && (
                <p role="status" className="max-w-3xl mx-auto mt-3 px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
                  No {searchPhrase(lastSearch.types)} within {lastSearch.requestedKm} km, so we're showing the nearest
                  within {lastSearch.radiusKm} km.
                </p>
              )}
              <ResultsView
                facilities={filteredResults}
                unfilteredCount={displayResults.length}
                isLoading={isSearching}
                viewMode={viewMode}
                onFilterClick={() => setShowFilters(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* A search ran and found nothing, even after widening */}
        {!hasResults && !isSearching && lastSearch && lastSearch.count === 0 && (
          <NoResults
            search={lastSearch}
            onWiden={(km) => (lastSearch.types.length === 1 ? quickSearch(lastSearch.types[0], km) : multiSearch(lastSearch.types, km))}
          />
        )}

        {/* Empty State */}
        <AnimatePresence>
          {!hasResults && !isSearching && !(lastSearch && lastSearch.count === 0) && (
            <motion.section 
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col items-center justify-center px-4 py-12 sm:py-16"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 }}
                className="text-center max-w-md"
              >
                <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-br from-brand/10 to-brand-aqua/10 
                              rounded-full flex items-center justify-center mx-auto mb-6 sm:mb-8">
                  <Search className="w-10 h-10 sm:w-12 sm:h-12 text-brand/60" />
                </div>
                
                <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mb-3 sm:mb-4">
                  Find Services Near You
                </h2>
                
                <p className="text-slate-600 mb-6 sm:mb-8 leading-relaxed">
                  Use the search bar above or tap the quick buttons to find pharmacies, 
                  GP surgeries, walk-in centres, and more.
                </p>

                {/* Example Searches */}
                <div className="space-y-3">
                  <p className="text-xs sm:text-sm text-slate-500 font-medium uppercase tracking-wider">
                    Try searching for
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      'Pharmacy near me',
                      '24 hour pharmacy',
                      'GP accepting patients',
                      'Walk-in centre',
                    ].map((term, i) => (
                      <motion.button
                        key={term}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 + i * 0.1 }}
                        onClick={() => search(term)}
                        className="bg-white text-brand px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm 
                                 border border-brand/20 hover:border-brand/40 hover:bg-brand/5
                                 transition-all duration-200 shadow-sm hover:shadow"
                      >
                        "{term}"
                      </motion.button>
                    ))}
                  </div>
                </div>

                {/* Tips */}
                <div className="mt-8 sm:mt-10 bg-slate-100/50 rounded-2xl p-4 sm:p-6">
                  <p className="text-sm text-slate-600 mb-3 font-medium">💡 Pro Tips</p>
                  <ul className="text-xs sm:text-sm text-slate-500 space-y-2 text-left">
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-500 mt-0.5">•</span>
                      Enable location for more accurate results
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-500 mt-0.5">•</span>
                      Use natural language like "flu jab near me"
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-emerald-500 mt-0.5">•</span>
                      Save favorites for quick access later
                    </li>
                  </ul>
                </div>

                {/* Emergency Services */}
                <div className="mt-6 sm:mt-8">
                  <EmergencyBanner />
                </div>

                {/* Health Tips */}
                <div className="mt-6 sm:mt-8">
                  <HealthTips />
                </div>
              </motion.div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Loading State */}
        <AnimatePresence>
          {isSearching && !hasResults && (
            <motion.section 
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex items-center justify-center py-16"
            >
              <div className="text-center">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                >
                  <Loader2 className="w-12 h-12 sm:w-14 sm:h-14 text-brand mx-auto mb-4" />
                </motion.div>
                <p className="text-slate-600 font-medium">Searching for facilities...</p>
                <p className="text-sm text-slate-400 mt-2">Finding the best matches near you</p>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Filter Panel */}
      <FilterPanel
        isOpen={showFilters}
        onClose={() => setShowFilters(false)}
        onApply={() => {
          setShowFilters(false);
          search();
        }}
      />

      {/* Postcode Search Modal */}
      <PostcodeSearch
        isOpen={showPostcodeSearch}
        onClose={() => setShowPostcodeSearch(false)}
        onLocationSet={handlePostcodeLocation}
      />

      {/* Symptom Checker Modal */}
      <SymptomChecker
        isOpen={showSymptomChecker}
        onClose={() => setShowSymptomChecker(false)}
        onServiceSelect={(searchTerm) => {
          search(searchTerm);
          setShowSymptomChecker(false);
        }}
      />

      {/* Recent Visits Panel */}
      <RecentVisits
        isOpen={showRecentVisits}
        onClose={() => setShowRecentVisits(false)}
      />

      <footer className="py-6 text-center text-xs text-slate-500">
        Independent service, not affiliated with the NHS ·{' '}
        <Link to="/privacy" className="underline hover:text-brand">Privacy</Link> ·{' '}
        <Link to="/terms" className="underline hover:text-brand">Terms</Link> ·{' '}
        <a href="/towns" className="underline hover:text-brand">Browse by town</a>
      </footer>

      {/* Compare Panel - shows when facilities are selected for comparison */}
      <ComparePanel facilities={filteredResults} />
    </div>
  );
}
