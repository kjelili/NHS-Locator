import { phoneSearchUrl } from '../../services/googlePhones';
import { Link } from 'react-router-dom';
import { 
  MapPin, Phone, Star, Heart, Navigation,
  ChevronRight, CheckCircle2, XCircle, Scale
} from 'lucide-react';
import { Facility, FACILITY_TYPES } from '../../types/facility';
import { useFavorites } from '../../hooks/useFavorites';
import { useAppStore } from '../../store/appStore';
import ShareFacility from '../common/ShareFacility';

interface FacilityCardProps {
  facility: Facility;
  compact?: boolean;
}

export default function FacilityCard({ facility, compact = false }: FacilityCardProps) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { compareList, addToCompare, removeFromCompare } = useAppStore();
  const isInCompare = compareList.includes(facility.id);
  const typeInfo = FACILITY_TYPES[facility.type] || { 
    icon: '🏥', 
    label: 'Healthcare', 
    color: '#005EB8' 
  };
  const isOpen = facility.is_open;
  const isFav = isFavorite(facility.id);

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(facility);
  };

  const handleDirectionsClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const destination = encodeURIComponent(
      facility.location.formatted_address || 
      `${facility.location.latitude},${facility.location.longitude}`
    );
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${destination}`, '_blank');
  };

  const handleCallClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (facility.phone) {
      window.location.href = `tel:${facility.phone}`;
    } else {
      window.open(phoneSearchUrl(facility), '_blank', 'noopener,noreferrer');
    }
  };

  // Compact card for map info windows
  if (compact) {
    return (
      <Link
        to={`/facility/${facility.id}`}
        className="block bg-white rounded-xl p-3 hover:bg-slate-50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div 
            className="w-10 h-10 rounded-lg flex items-center justify-center text-xl shrink-0"
            style={{ backgroundColor: `${typeInfo.color}15` }}
          >
            {typeInfo.icon}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-slate-800 truncate text-sm">
              {facility.name}
            </h3>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{facility.distance_miles?.toFixed(1)} miles</span>
              {isOpen !== undefined && (
                <span className={isOpen ? 'text-emerald-600' : 'text-slate-400'}>
                  • {isOpen ? 'Open' : 'Closed'}
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>
    );
  }

  // Full card for list view
  return (
    <Link
      to={`/facility/${facility.id}`}
      className="block bg-white rounded-2xl shadow-sm border border-slate-100
               hover:shadow-lg hover:border-slate-200 transition-all duration-300
               active:scale-[0.99] touch-target"
    >
      <div className="p-4 sm:p-5">
        <div className="flex gap-3 sm:gap-4">
          {/* Facility Icon */}
          <div 
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl flex items-center justify-center 
                     text-2xl sm:text-3xl shrink-0 shadow-sm"
            style={{ backgroundColor: `${typeInfo.color}10` }}
          >
            {typeInfo.icon}
          </div>

          {/* Main Content */}
          <div className="flex-1 min-w-0">
            {/* Header Row */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-slate-800 text-base sm:text-lg leading-tight line-clamp-2">
                  {facility.name}
                </h3>
                <p className="text-sm text-slate-500 mt-0.5">
                  {typeInfo.label}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1 shrink-0">
                {/* Compare Button */}
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (isInCompare) {
                      removeFromCompare(facility.id);
                    } else {
                      addToCompare(facility.id);
                    }
                  }}
                  className={`p-2 rounded-lg transition-colors ${
                    isInCompare 
                      ? 'bg-nhs-blue/10 text-nhs-blue' 
                      : 'hover:bg-slate-100 text-slate-300 hover:text-nhs-blue'
                  }`}
                  aria-label={isInCompare ? 'Remove from compare' : 'Add to compare'}
                  title={isInCompare ? 'Remove from compare' : 'Compare (max 3)'}
                >
                  <Scale className="w-4 h-4" />
                </button>

                {/* Share Button */}
                <div onClick={(e) => e.stopPropagation()}>
                  <ShareFacility facility={facility} />
                </div>

                {/* Favorite Button */}
                <button
                  onClick={handleFavoriteClick}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                  aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                >
                  <Heart 
                    className={`w-5 h-5 transition-colors ${
                      isFav ? 'text-red-500 fill-red-500' : 'text-slate-300 hover:text-red-400'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Info Pills */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-3">
              {/* Distance */}
              {facility.distance_miles !== undefined && (
                <div className="flex items-center gap-1.5 text-sm text-slate-600">
                  <Navigation className="w-4 h-4 text-nhs-blue" />
                  <span className="font-medium">{facility.distance_miles.toFixed(1)} mi</span>
                </div>
              )}

              {/* Open Status */}
              {isOpen !== undefined && (
                <div className={`flex items-center gap-1.5 text-sm font-medium px-2 py-0.5 rounded-full ${
                  isOpen 
                    ? 'bg-emerald-100 text-emerald-700' 
                    : 'bg-slate-100 text-slate-500'
                }`}>
                  {isOpen ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Open</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Closed</span>
                    </>
                  )}
                </div>
              )}

              {/* Rating */}
              {facility.rating && (
                <div className="flex items-center gap-1 text-sm">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <span className="font-medium text-slate-700">{facility.rating.toFixed(1)}</span>
                  {facility.total_reviews && (
                    <span className="text-slate-400">({facility.total_reviews})</span>
                  )}
                </div>
              )}
            </div>

            {/* Address */}
            {facility.location.formatted_address && (
              <p className="text-sm text-slate-500 mt-2 flex items-start gap-1.5 line-clamp-1">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
                <span className="truncate">{facility.location.formatted_address}</span>
              </p>
            )}

            {/* Services Tags */}
            {facility.key_services && facility.key_services.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {facility.key_services.slice(0, 3).map((service, i) => (
                  <span 
                    key={i}
                    className="bg-nhs-blue/5 text-nhs-blue text-xs font-medium px-2.5 py-1 rounded-md"
                  >
                    {service}
                  </span>
                ))}
                {facility.key_services.length > 3 && (
                  <span className="text-xs text-slate-400 font-medium px-2 py-1">
                    +{facility.key_services.length - 3} more
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Action Buttons - Mobile Optimized */}
        <div className="flex items-center gap-2 mt-4 pt-4 border-t border-slate-100">
          <button
            onClick={handleDirectionsClick}
            className="flex-1 flex items-center justify-center gap-2 bg-nhs-blue text-white 
                     font-medium py-2.5 rounded-xl hover:bg-nhs-dark-blue transition-colors
                     text-sm touch-target"
          >
            <Navigation className="w-4 h-4" />
            <span>Directions</span>
          </button>
          
          <button
            onClick={handleCallClick}
                        className={`flex-1 flex items-center justify-center gap-2 
                     font-medium py-2.5 rounded-xl transition-colors text-sm touch-target
                     ${facility.phone 
                       ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' 
                       : 'bg-amber-50 text-amber-800 hover:bg-amber-100'}`}
          >
            <Phone className="w-4 h-4" />
            <span>{facility.phone ? 'Call' : 'Find number'}</span>
          </button>
          
          <div className="flex items-center justify-center w-10 text-slate-400">
            <ChevronRight className="w-5 h-5" />
          </div>
        </div>
      </div>
    </Link>
  );
}
