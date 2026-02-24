import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Scale, MapPin, Phone, Clock, Star, ChevronUp, ChevronDown, Navigation } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { Facility, FACILITY_TYPES } from '../../types/facility';

interface ComparePanelProps {
  facilities: Facility[];
}

export default function ComparePanel({ facilities }: ComparePanelProps) {
  const { compareList, removeFromCompare, clearCompare } = useAppStore();
  const [isExpanded, setIsExpanded] = useState(false);

  // Get facilities in compare list
  const compareFacilities = facilities.filter(f => compareList.includes(f.id));

  if (compareList.length === 0) return null;

  const handleGetDirections = (facility: Facility) => {
    const destination = encodeURIComponent(
      facility.location.formatted_address || 
      `${facility.location.latitude},${facility.location.longitude}`
    );
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${destination}`, '_blank');
  };

  const handleCall = (phone?: string) => {
    if (phone) {
      window.location.href = `tel:${phone.replace(/\s/g, '')}`;
    }
  };

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 100, opacity: 0 }}
      className="fixed bottom-0 left-0 right-0 z-40 bg-white rounded-t-3xl shadow-2xl border-t border-slate-200"
    >
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-6 py-4 flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-nhs-blue/10 rounded-full flex items-center justify-center">
            <Scale className="w-5 h-5 text-nhs-blue" />
          </div>
          <div className="text-left">
            <h3 className="font-semibold text-slate-800">
              Compare ({compareList.length}/3)
            </h3>
            <p className="text-sm text-slate-500">
              {isExpanded ? 'Click to minimize' : 'Click to expand comparison'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              clearCompare();
            }}
            className="text-sm text-slate-500 hover:text-red-500 px-3 py-1 hover:bg-red-50 rounded-lg transition-colors"
          >
            Clear All
          </button>
          {isExpanded ? (
            <ChevronDown className="w-5 h-5 text-slate-400" />
          ) : (
            <ChevronUp className="w-5 h-5 text-slate-400" />
          )}
        </div>
      </button>

      {/* Comparison Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-6 max-h-[60vh] overflow-y-auto">
              {/* Facility Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {compareFacilities.map((facility) => {
                  const typeInfo = FACILITY_TYPES[facility.type];
                  return (
                    <motion.div
                      key={facility.id}
                      layout
                      className="bg-slate-50 rounded-xl p-4 relative"
                    >
                      {/* Remove Button */}
                      <button
                        onClick={() => removeFromCompare(facility.id)}
                        className="absolute top-2 right-2 p-1.5 bg-white hover:bg-red-50 rounded-lg shadow-sm transition-colors"
                      >
                        <X className="w-4 h-4 text-slate-400 hover:text-red-500" />
                      </button>

                      {/* Header */}
                      <div className="flex items-start gap-3 mb-4 pr-8">
                        <div 
                          className="w-10 h-10 rounded-lg flex items-center justify-center text-xl shrink-0"
                          style={{ backgroundColor: `${typeInfo.color}15` }}
                        >
                          {typeInfo.icon}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-semibold text-slate-800 text-sm line-clamp-2">
                            {facility.name}
                          </h4>
                          <p className="text-xs text-slate-500">{typeInfo.label}</p>
                        </div>
                      </div>

                      {/* Details */}
                      <div className="space-y-2 text-sm">
                        {/* Distance */}
                        <div className="flex items-center gap-2 text-slate-600">
                          <MapPin className="w-4 h-4 text-slate-400" />
                          <span>{facility.distance_miles?.toFixed(1)} miles</span>
                        </div>

                        {/* Phone */}
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4 text-slate-400" />
                          {facility.phone ? (
                            <button 
                              onClick={() => handleCall(facility.phone)}
                              className="text-nhs-blue hover:underline"
                            >
                              {facility.phone}
                            </button>
                          ) : (
                            <span className="text-slate-400">No phone</span>
                          )}
                        </div>

                        {/* Open Status */}
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-slate-400" />
                          <span className={facility.is_open ? 'text-emerald-600' : 'text-slate-500'}>
                            {facility.is_open === undefined ? 'Hours unknown' : facility.is_open ? 'Open now' : 'Closed'}
                          </span>
                        </div>

                        {/* Rating */}
                        {facility.rating && (
                          <div className="flex items-center gap-2">
                            <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                            <span className="text-slate-600">
                              {facility.rating.toFixed(1)}
                              {facility.total_reviews && (
                                <span className="text-slate-400"> ({facility.total_reviews})</span>
                              )}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="mt-4 flex gap-2">
                        <button
                          onClick={() => handleGetDirections(facility)}
                          className="flex-1 bg-nhs-blue text-white text-xs font-medium py-2 rounded-lg hover:bg-nhs-dark-blue transition-colors flex items-center justify-center gap-1"
                        >
                          <Navigation className="w-3.5 h-3.5" />
                          Directions
                        </button>
                      </div>
                    </motion.div>
                  );
                })}

                {/* Empty Slots */}
                {Array.from({ length: 3 - compareFacilities.length }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="border-2 border-dashed border-slate-200 rounded-xl p-4 flex items-center justify-center min-h-[200px]"
                  >
                    <p className="text-sm text-slate-400 text-center">
                      Add a facility to compare
                      <br />
                      <span className="text-xs">(tap the scale icon on a facility)</span>
                    </p>
                  </div>
                ))}
              </div>

              {/* Comparison Table */}
              {compareFacilities.length >= 2 && (
                <div className="mt-6 bg-white rounded-xl p-4 border border-slate-200">
                  <h4 className="font-semibold text-slate-800 mb-4">Quick Comparison</h4>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="text-left py-2 text-slate-500 font-medium">Attribute</th>
                        {compareFacilities.map((f) => (
                          <th key={f.id} className="text-left py-2 text-slate-800 font-medium">
                            {f.name.split(' ').slice(0, 2).join(' ')}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-slate-50">
                        <td className="py-2 text-slate-500">Distance</td>
                        {compareFacilities.map((f) => (
                          <td key={f.id} className="py-2 text-slate-800">
                            {f.distance_miles?.toFixed(1)} mi
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-slate-50">
                        <td className="py-2 text-slate-500">Status</td>
                        {compareFacilities.map((f) => (
                          <td key={f.id} className={`py-2 ${f.is_open ? 'text-emerald-600' : 'text-slate-500'}`}>
                            {f.is_open === undefined ? '?' : f.is_open ? 'Open' : 'Closed'}
                          </td>
                        ))}
                      </tr>
                      <tr className="border-b border-slate-50">
                        <td className="py-2 text-slate-500">Phone</td>
                        {compareFacilities.map((f) => (
                          <td key={f.id} className="py-2 text-slate-800">
                            {f.phone ? '✓' : '✗'}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="py-2 text-slate-500">Rating</td>
                        {compareFacilities.map((f) => (
                          <td key={f.id} className="py-2 text-slate-800">
                            {f.rating ? `${f.rating.toFixed(1)}★` : '-'}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
