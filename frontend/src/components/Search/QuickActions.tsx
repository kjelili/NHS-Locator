import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Loader2, ChevronDown, Pill, Stethoscope, 
  Eye, Smile, Siren, Building2, Users, Home, HeartPulse
} from 'lucide-react';

interface QuickActionsProps {
  onQuickSearch: (type: string, radiusKm?: number) => Promise<void>;
  isLoading: boolean;
}

const radiusOptions = [
  { value: 5, label: '5 km' },
  { value: 10, label: '10 km' },
  { value: 15, label: '15 km' },
  { value: 25, label: '25 km' },
];

// All quick actions in a single row
const allQuickActions = [
  // Primary Care
  { id: 'gp', label: 'GP', fullLabel: 'GP Surgery', icon: Stethoscope, searchTerm: 'gp',
    gradient: 'from-brand-bright to-brand', shadowColor: 'shadow-brand/25' },
  { id: 'pharmacy', label: 'Pharmacy', fullLabel: 'Pharmacy', icon: Pill, searchTerm: 'pharmacy',
    gradient: 'from-emerald-500 to-emerald-600', shadowColor: 'shadow-emerald-500/25' },
  { id: 'dental', label: 'Dental', fullLabel: 'Dentist', icon: Smile, searchTerm: 'dental',
    gradient: 'from-cyan-500 to-cyan-600', shadowColor: 'shadow-cyan-500/25' },
  { id: 'optician', label: 'Optician', fullLabel: 'Optician', icon: Eye, searchTerm: 'optician',
    gradient: 'from-teal-500 to-teal-600', shadowColor: 'shadow-teal-500/25' },
  // Urgent & Emergency
  { id: 'a_and_e', label: 'A&E', fullLabel: 'A&E', icon: Siren, searchTerm: 'a_and_e',
    gradient: 'from-red-600 to-red-700', shadowColor: 'shadow-red-600/25' },
  { id: 'walk_in', label: 'Walk-in', fullLabel: 'Walk-in', icon: Building2, searchTerm: 'urgent_care',
    gradient: 'from-orange-500 to-orange-600', shadowColor: 'shadow-orange-500/25' },
  { id: 'aed', label: 'Defib', fullLabel: 'Defibrillator', icon: HeartPulse, searchTerm: 'defibrillator',
    gradient: 'from-rose-500 to-red-600', shadowColor: 'shadow-rose-500/25' },
  // Mental Health
  { id: 'mental', label: 'Mental', fullLabel: 'Mental Health', icon: Users, searchTerm: 'mental_health',
    gradient: 'from-purple-500 to-purple-600', shadowColor: 'shadow-purple-500/25' },
  // Support & Care
  { id: 'care_home', label: 'Care', fullLabel: 'Care Home', icon: Home, searchTerm: 'care_home',
    gradient: 'from-amber-500 to-amber-600', shadowColor: 'shadow-amber-500/25' },
];

export default function QuickActions({ onQuickSearch, isLoading }: QuickActionsProps) {
  const [selectedRadius, setSelectedRadius] = useState(10);
  const [showRadiusMenu, setShowRadiusMenu] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleSearch = async (actionId: string, searchTerm: string) => {
    setLoadingId(actionId);
    try {
      // Show the spinner long enough to see, even when results come back instantly
      await Promise.all([onQuickSearch(searchTerm, selectedRadius), new Promise((r) => setTimeout(r, 400))]);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="mt-6 sm:mt-8">
      {/* Header with Radius Selector */}
      <div className="flex items-center justify-center gap-3 mb-3 sm:mb-4">
        <p className="text-white/70 text-xs sm:text-sm font-medium uppercase tracking-wider">
          Quick Search
        </p>
        
        {/* Radius Selector */}
        <div className="relative">
          <button
            onClick={() => setShowRadiusMenu(!showRadiusMenu)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white/10 hover:bg-white/20 
                     rounded-full text-white/80 text-xs sm:text-sm transition-colors"
          >
            <span>within {selectedRadius} km</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showRadiusMenu ? 'rotate-180' : ''}`} />
          </button>
          
          <AnimatePresence>
            {showRadiusMenu && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-full left-1/2 -translate-x-1/2 mt-2 z-20
                         bg-white rounded-xl shadow-xl overflow-hidden min-w-[100px]"
              >
                {radiusOptions.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => {
                      setSelectedRadius(option.value);
                      setShowRadiusMenu(false);
                    }}
                    className={`w-full px-4 py-2.5 text-sm text-left hover:bg-slate-100 transition-colors
                              ${selectedRadius === option.value ? 'bg-brand/10 text-brand font-medium' : 'text-slate-700'}`}
                  >
                    {option.label}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      
      {/* All Quick Actions - Flex Wrap Layout */}
      <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
        {allQuickActions.map((action, index) => {
          const Icon = action.icon;
          const isThisLoading = loadingId === action.id;
          const isAnyLoading = isLoading || loadingId !== null;
          
          return (
            <motion.button
              key={action.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 + index * 0.03 }}
              onClick={() => handleSearch(action.id, action.searchTerm)}
              disabled={isAnyLoading}
              className={`
                relative overflow-hidden
                bg-gradient-to-r ${action.gradient}
                text-white font-medium
                px-5 py-3 sm:px-7 sm:py-3.5
                rounded-2xl
                flex flex-col items-center justify-center gap-1.5
                shadow-xl ${action.shadowColor}
                disabled:cursor-not-allowed
                transform hover:scale-[1.05] active:scale-[0.98]
                transition-all duration-200
                touch-target
                min-h-[72px] sm:min-h-[82px]
                w-[100px] sm:w-[110px]
                border border-white/20
                ${isAnyLoading && !isThisLoading ? 'opacity-50' : ''}
              `}
            >
              <span className="relative">
                {isThisLoading ? (
                  <Loader2 className="w-5 h-5 sm:w-6 sm:h-6 animate-spin" />
                ) : (
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                )}
              </span>
              <span className="relative text-xs sm:text-sm font-semibold text-center leading-tight">
                {action.label}
              </span>
            </motion.button>
          );
        })}
      </div>
      
      {/* Hint Text */}
      <motion.p 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="text-white/50 text-xs text-center mt-4 sm:mt-5"
      >
        Tap any service to search • Adjust radius for more results
      </motion.p>
    </div>
  );
}
