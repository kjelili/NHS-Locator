import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { History, X, Clock, Trash2, ChevronRight } from 'lucide-react';
import { FACILITY_TYPES, FacilityType } from '../../types/facility';

interface Visit {
  facilityId: string;
  facilityName: string;
  facilityType: FacilityType;
  visitedAt: string;
  address?: string;
}

const VISITS_STORAGE_KEY = 'nhs-locator-recent-visits';
const MAX_VISITS = 20;

// Function to record a visit
export function recordVisit(facility: {
  id: string;
  name: string;
  type: FacilityType;
  location?: { formatted_address?: string; city?: string };
}) {
  const savedVisits = localStorage.getItem(VISITS_STORAGE_KEY);
  let visits: Visit[] = savedVisits ? JSON.parse(savedVisits) : [];

  // Remove existing entry for this facility (to move to top)
  visits = visits.filter(v => v.facilityId !== facility.id);

  // Add new visit at the start
  const newVisit: Visit = {
    facilityId: facility.id,
    facilityName: facility.name,
    facilityType: facility.type,
    visitedAt: new Date().toISOString(),
    address: facility.location?.formatted_address || facility.location?.city,
  };

  visits.unshift(newVisit);

  // Keep only last MAX_VISITS
  visits = visits.slice(0, MAX_VISITS);

  localStorage.setItem(VISITS_STORAGE_KEY, JSON.stringify(visits));
}

// Hook to get recent visits
export function useRecentVisits(): Visit[] {
  const [visits, setVisits] = useState<Visit[]>([]);

  useEffect(() => {
    const savedVisits = localStorage.getItem(VISITS_STORAGE_KEY);
    if (savedVisits) {
      setVisits(JSON.parse(savedVisits));
    }
  }, []);

  return visits;
}

interface RecentVisitsProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function RecentVisits({ isOpen, onClose }: RecentVisitsProps) {
  const [visits, setVisits] = useState<Visit[]>([]);

  useEffect(() => {
    const savedVisits = localStorage.getItem(VISITS_STORAGE_KEY);
    if (savedVisits) {
      setVisits(JSON.parse(savedVisits));
    }
  }, [isOpen]);

  const clearAllVisits = () => {
    localStorage.removeItem(VISITS_STORAGE_KEY);
    setVisits([]);
  };

  const removeVisit = (facilityId: string) => {
    const updatedVisits = visits.filter(v => v.facilityId !== facilityId);
    localStorage.setItem(VISITS_STORAGE_KEY, JSON.stringify(updatedVisits));
    setVisits(updatedVisits);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return 'Today';
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return `${diffDays} days ago`;
    } else {
      return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
      });
    }
  };

  // Group visits by date
  const groupedVisits = visits.reduce((groups, visit) => {
    const date = formatDate(visit.visitedAt);
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(visit);
    return groups;
  }, {} as Record<string, Visit[]>);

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
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 w-full sm:w-96 bg-white shadow-2xl z-50 overflow-y-auto"
          >
            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <History className="w-5 h-5 text-nhs-blue" />
                <h2 className="font-semibold text-lg text-slate-800">Recent Visits</h2>
              </div>
              <div className="flex items-center gap-2">
                {visits.length > 0 && (
                  <button
                    onClick={clearAllVisits}
                    className="text-sm text-slate-500 hover:text-red-500 px-3 py-1 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    Clear All
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-4">
              {visits.length === 0 ? (
                <div className="text-center py-12">
                  <History className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500 mb-2">No recent visits</p>
                  <p className="text-sm text-slate-400">
                    Facilities you view will appear here
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {Object.entries(groupedVisits).map(([date, dateVisits]) => (
                    <div key={date}>
                      <h3 className="text-sm font-medium text-slate-500 mb-2 flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        {date}
                      </h3>
                      <div className="space-y-2">
                        {dateVisits.map((visit) => {
                          const typeInfo = FACILITY_TYPES[visit.facilityType] || {
                            icon: '🏥',
                            label: 'Healthcare',
                            color: '#005EB8',
                          };

                          return (
                            <motion.div
                              key={visit.facilityId + visit.visitedAt}
                              layout
                              className="bg-slate-50 rounded-xl p-3 group"
                            >
                              <Link
                                to={`/facility/${visit.facilityId}`}
                                onClick={onClose}
                                className="flex items-center gap-3"
                              >
                                <div
                                  className="w-10 h-10 rounded-lg flex items-center justify-center text-lg shrink-0"
                                  style={{ backgroundColor: `${typeInfo.color}15` }}
                                >
                                  {typeInfo.icon}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-slate-800 truncate">
                                    {visit.facilityName}
                                  </p>
                                  <div className="flex items-center gap-2 text-xs text-slate-500">
                                    <span>{typeInfo.label}</span>
                                    {visit.address && (
                                      <>
                                        <span>•</span>
                                        <span className="truncate">{visit.address}</span>
                                      </>
                                    )}
                                  </div>
                                </div>
                                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-nhs-blue transition-colors" />
                              </Link>
                              
                              {/* Delete button on hover */}
                              <button
                                onClick={(e) => {
                                  e.preventDefault();
                                  removeVisit(visit.facilityId);
                                }}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 bg-white 
                                         opacity-0 group-hover:opacity-100 hover:bg-red-50 rounded-lg 
                                         transition-all shadow-sm"
                              >
                                <Trash2 className="w-4 h-4 text-slate-400 hover:text-red-500" />
                              </button>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
