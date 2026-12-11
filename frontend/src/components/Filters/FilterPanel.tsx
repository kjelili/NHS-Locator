import { motion, AnimatePresence } from 'framer-motion';
import { X, RotateCcw, ChevronDown, Check } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { FACILITY_TYPES, FacilityType } from '../../types/facility';
import { SERVICE_CATEGORIES, DEFAULT_FILTERS } from '../../types/search';
import { useState } from 'react';

interface FilterPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: () => void;
}

export default function FilterPanel({ isOpen, onClose, onApply }: FilterPanelProps) {
  const { searchFilters, setSearchFilters, updateSearchFilter } = useAppStore();
  const [expandedSections, setExpandedSections] = useState<string[]>(['facility_type', 'hours']);

  const toggleSection = (section: string) => {
    setExpandedSections(prev => 
      prev.includes(section) 
        ? prev.filter(s => s !== section)
        : [...prev, section]
    );
  };

  const handleFacilityTypeToggle = (type: FacilityType) => {
    const current = searchFilters.facility_types;
    const updated = current.includes(type)
      ? current.filter((t) => t !== type)
      : [...current, type];
    updateSearchFilter('facility_types', updated);
  };

  const handleServiceToggle = (serviceId: string) => {
    const current = searchFilters.services;
    const updated = current.includes(serviceId)
      ? current.filter((s) => s !== serviceId)
      : [...current, serviceId];
    updateSearchFilter('services', updated);
  };

  const handleReset = () => {
    setSearchFilters(DEFAULT_FILTERS);
  };

  const hasActiveFilters = 
    searchFilters.facility_types.length > 0 ||
    searchFilters.services.length > 0 ||
    searchFilters.open_now ||
    searchFilters.open_24_hours ||
    searchFilters.open_late ||
    searchFilters.open_sunday ||
    searchFilters.wheelchair_accessible ||
    searchFilters.parking_available;

  const activeFilterCount = [
    searchFilters.facility_types.length,
    searchFilters.services.length,
    searchFilters.open_now ? 1 : 0,
    searchFilters.open_24_hours ? 1 : 0,
    searchFilters.open_late ? 1 : 0,
    searchFilters.open_sunday ? 1 : 0,
    searchFilters.wheelchair_accessible ? 1 : 0,
    searchFilters.parking_available ? 1 : 0,
  ].reduce((a, b) => a + b, 0);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 z-50"
          />

          {/* Panel */}
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 w-full sm:w-[400px] max-w-full bg-white z-50 
                     flex flex-col shadow-2xl safe-area-top safe-area-bottom"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-100 
                          sticky top-0 bg-white z-10">
              <div className="flex items-center gap-3">
                <h2 className="text-lg sm:text-xl font-bold text-slate-800">Filters</h2>
                {activeFilterCount > 0 && (
                  <span className="bg-brand text-white text-xs font-bold px-2 py-0.5 rounded-full">
                    {activeFilterCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <button
                    onClick={handleReset}
                    className="flex items-center gap-1.5 text-sm text-slate-500 
                             hover:text-slate-700 px-3 py-1.5 hover:bg-slate-100 rounded-lg
                             transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset</span>
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                  aria-label="Close filters"
                >
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              {/* Facility Types */}
              <FilterSection
                title="Facility Type"
                isExpanded={expandedSections.includes('facility_type')}
                onToggle={() => toggleSection('facility_type')}
                count={searchFilters.facility_types.length}
              >
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(FACILITY_TYPES).map(([type, info]) => {
                    const isSelected = searchFilters.facility_types.includes(type as FacilityType);
                    return (
                      <button
                        key={type}
                        onClick={() => handleFacilityTypeToggle(type as FacilityType)}
                        className={`flex items-center gap-2 p-3 rounded-xl border-2 transition-all text-left
                                  ${isSelected 
                                    ? 'border-brand bg-brand/5' 
                                    : 'border-slate-200 hover:border-slate-300'
                                  }`}
                      >
                        <span className="text-xl">{info.icon}</span>
                        <span className={`text-sm font-medium truncate ${
                          isSelected ? 'text-brand' : 'text-slate-700'
                        }`}>
                          {info.label}
                        </span>
                        {isSelected && (
                          <Check className="w-4 h-4 text-brand ml-auto shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </FilterSection>

              {/* Opening Hours */}
              <FilterSection
                title="Opening Hours"
                isExpanded={expandedSections.includes('hours')}
                onToggle={() => toggleSection('hours')}
                count={[searchFilters.open_now, searchFilters.open_24_hours, searchFilters.open_late, searchFilters.open_sunday].filter(Boolean).length}
              >
                <div className="space-y-2">
                  <FilterCheckbox
                    label="Open now"
                    checked={searchFilters.open_now}
                    onChange={(checked) => updateSearchFilter('open_now', checked)}
                  />
                  <FilterCheckbox
                    label="Open 24 hours"
                    checked={searchFilters.open_24_hours}
                    onChange={(checked) => updateSearchFilter('open_24_hours', checked)}
                  />
                  <FilterCheckbox
                    label="Open late (until 8pm or later today)"
                    checked={!!searchFilters.open_late}
                    onChange={(checked) => updateSearchFilter('open_late', checked)}
                  />
                  <FilterCheckbox
                    label="Open on Sunday"
                    checked={!!searchFilters.open_sunday}
                    onChange={(checked) => updateSearchFilter('open_sunday', checked)}
                  />
                </div>
              </FilterSection>

              {/* Services */}
              <FilterSection
                title="Services"
                isExpanded={expandedSections.includes('services')}
                onToggle={() => toggleSection('services')}
                count={searchFilters.services.length}
              >
                <div className="flex flex-wrap gap-2">
                  {SERVICE_CATEGORIES.map((service) => {
                    const isSelected = searchFilters.services.includes(service.id);
                    return (
                      <button
                        key={service.id}
                        onClick={() => handleServiceToggle(service.id)}
                        className={`px-3.5 py-2 rounded-full text-sm font-medium transition-all
                                  ${isSelected 
                                    ? 'bg-brand text-white' 
                                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                  }`}
                      >
                        {service.name}
                      </button>
                    );
                  })}
                </div>
              </FilterSection>

              {/* Accessibility */}
              <FilterSection
                title="Accessibility"
                isExpanded={expandedSections.includes('accessibility')}
                onToggle={() => toggleSection('accessibility')}
                count={(searchFilters.wheelchair_accessible ? 1 : 0) + (searchFilters.parking_available ? 1 : 0)}
              >
                <div className="space-y-2">
                  <FilterCheckbox
                    label="♿ Wheelchair accessible"
                    checked={searchFilters.wheelchair_accessible || false}
                    onChange={(checked) => updateSearchFilter('wheelchair_accessible', checked)}
                  />
                  <FilterCheckbox
                    label="🅿️ Parking available"
                    checked={searchFilters.parking_available || false}
                    onChange={(checked) => updateSearchFilter('parking_available', checked)}
                  />
                </div>
              </FilterSection>
            </div>

            {/* Footer */}
            <div className="p-4 sm:p-6 border-t border-slate-100 bg-slate-50 safe-area-bottom">
              <button
                onClick={onApply}
                className="w-full bg-brand text-white font-semibold py-3.5 rounded-xl
                         hover:bg-brand-dark transition-colors shadow-lg shadow-brand/25
                         active:scale-[0.98] touch-target"
              >
                Apply Filters
                {activeFilterCount > 0 && (
                  <span className="ml-2 bg-white/20 px-2 py-0.5 rounded-full text-sm">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// Filter Section Component
function FilterSection({ 
  title, 
  children, 
  isExpanded, 
  onToggle,
  count = 0
}: { 
  title: string; 
  children: React.ReactNode; 
  isExpanded: boolean;
  onToggle: () => void;
  count?: number;
}) {
  return (
    <div className="border-b border-slate-100">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between px-4 sm:px-6 py-4 hover:bg-slate-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-slate-800">{title}</h3>
          {count > 0 && (
            <span className="bg-brand/10 text-brand text-xs font-bold px-2 py-0.5 rounded-full">
              {count}
            </span>
          )}
        </div>
        <ChevronDown 
          className={`w-5 h-5 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} 
        />
      </button>
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 sm:px-6 pb-4">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Filter Checkbox Component
function FilterCheckbox({ 
  label, 
  checked, 
  onChange 
}: { 
  label: string; 
  checked: boolean; 
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 p-3 rounded-xl border-2 border-slate-200 
                    hover:border-slate-300 cursor-pointer transition-all touch-target">
      <div className="relative">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
        <div className={`w-5 h-5 rounded-md border-2 transition-all flex items-center justify-center
                      ${checked 
                        ? 'bg-brand border-brand' 
                        : 'border-slate-300 bg-white'}`}>
          {checked && <Check className="w-3.5 h-3.5 text-white" />}
        </div>
      </div>
      <span className="font-medium text-slate-700">{label}</span>
    </label>
  );
}
