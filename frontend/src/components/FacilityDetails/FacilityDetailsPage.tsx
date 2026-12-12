import { phoneSearchUrl } from '../../services/googlePhones';
import { safeExternalUrl } from '../../utils/url';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { 
  MapPin, Phone, Globe, Clock, Star, Heart, Navigation,
  ExternalLink, CheckCircle2, XCircle, ArrowLeft,
  Loader2, AlertCircle, Accessibility, ParkingCircle
} from 'lucide-react';
import { facilityApi } from '../../services/api';
import { FacilityDetails, FACILITY_TYPES } from '../../types/facility';
import { useAppStore } from '../../store/appStore';
import { useFavorites } from '../../hooks/useFavorites';
import Header from '../common/Header';
import FacilityNotes from '../Notes/FacilityNotes';
import ShareFacility from '../common/ShareFacility';
import { recordVisit } from '../History/RecentVisits';

export default function FacilityDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { userLocation } = useAppStore();
  const { isFavorite, toggleFavorite } = useFavorites();
  
  const [facility, setFacility] = useState<FacilityDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    const fetchDetails = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const details = await facilityApi.getDetails(
          id,
          userLocation?.latitude,
          userLocation?.longitude
        );
        setFacility(details);
        
        // Record this visit to history
        if (details) {
          recordVisit({
            id: details.id,
            name: details.name,
            type: details.type,
            location: details.location,
          });
        }
      } catch (err) {
        console.error('Error fetching facility details:', err);
        setError('Failed to load facility details');
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetails();
  }, [id, userLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header showBack title="Loading..." />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-10 h-10 text-brand animate-spin" />
        </div>
      </div>
    );
  }

  if (error || !facility) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header showBack title="Error" />
        <div className="flex flex-col items-center justify-center py-20 px-4">
          <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
          <h2 className="text-xl font-semibold text-slate-800 mb-2">
            {error || 'Facility not found'}
          </h2>
          <button
            onClick={() => navigate(-1)}
            className="btn-secondary mt-4"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const typeInfo = FACILITY_TYPES[facility.type];
  const isFav = isFavorite(facility.id);

  const handleGetDirections = () => {
    const destination = encodeURIComponent(
      facility.location.formatted_address || 
      `${facility.location.latitude},${facility.location.longitude}`
    );
    const url = `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
    window.open(url, '_blank');
  };

  const handleCall = () => {
    if (facility.phone) {
      window.location.href = `tel:${facility.phone}`;
    } else {
      window.open(phoneSearchUrl(facility), '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Header showBack title={facility.name} />

      <main className="max-w-3xl mx-auto pb-24">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-white"
        >
          {/* Photos */}
          {facility.photos && facility.photos.length > 0 && (
            <div className="h-48 overflow-x-auto flex snap-x snap-mandatory">
              {facility.photos.map((photo, i) => (
                <img
                  key={i}
                  src={photo}
                  alt={`${facility.name} - Photo ${i + 1}`}
                  className="h-full w-full object-cover snap-center flex-shrink-0"
                />
              ))}
            </div>
          )}

          {/* Basic Info */}
          <div className="p-6">
            <div className="flex items-start gap-4">
              <div 
                className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shrink-0"
                style={{ backgroundColor: `${typeInfo.color}15` }}
              >
                {typeInfo.icon}
              </div>
              
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl font-bold text-slate-800 mb-1">
                  {facility.name}
                </h1>
                <p className="text-slate-500">{typeInfo.label}</p>
                
                {/* Rating */}
                {facility.rating && (
                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-4 h-4 ${
                            star <= Math.round(facility.rating!) 
                              ? 'text-amber-400 fill-amber-400' 
                              : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-sm font-medium text-slate-700">
                      {facility.rating.toFixed(1)}
                    </span>
                    {facility.total_reviews && (
                      <span className="text-sm text-slate-500">
                        ({facility.total_reviews} reviews)
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1">
                {/* Notes Button */}
                <FacilityNotes facilityId={facility.id} facilityName={facility.name} />

                {/* Share Button */}
                <ShareFacility facility={facility} />

                {/* Favorite Button */}
                <button
                  onClick={() => toggleFavorite(facility)}
                  className="p-3 hover:bg-slate-100 rounded-xl transition-colors"
                >
                  <Heart 
                    className={`w-6 h-6 ${isFav ? 'text-red-500 fill-red-500' : 'text-slate-400'}`}
                  />
                </button>
              </div>
            </div>

            {/* Status */}
            <div className="flex items-center gap-4 mt-4">
              {facility.is_open !== undefined && (
                <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium
                              ${facility.is_open 
                                ? 'bg-emerald-100 text-emerald-700' 
                                : 'bg-slate-100 text-slate-600'
                              }`}
                >
                  {facility.is_open ? (
                    <><CheckCircle2 className="w-4 h-4" /> Open</>
                  ) : (
                    <><XCircle className="w-4 h-4" /> Closed</>
                  )}
                </span>
              )}
              
              {facility.distance_miles && (
                <span className="flex items-center gap-1.5 text-sm text-slate-600">
                  <Navigation className="w-4 h-4" />
                  {facility.distance_miles.toFixed(1)} miles away
                </span>
              )}
            </div>
          </div>
        </motion.div>

        {/* Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="p-4 bg-white mt-2"
        >
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleGetDirections}
              className="btn-primary flex items-center justify-center gap-2"
            >
              <Navigation className="w-5 h-5" />
              Get Directions
            </button>
            
            <button
              onClick={handleCall}
                            className={`flex items-center justify-center gap-2 font-medium py-3 rounded-xl transition-colors
                       ${facility.phone 
                         ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' 
                         : 'bg-amber-50 text-amber-800 hover:bg-amber-100'}`}
            >
              <Phone className="w-5 h-5" />
              {facility.phone ? 'Call' : 'Find number'}
            </button>
          </div>
        </motion.div>

        {/* Contact Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="p-4 bg-white mt-2"
        >
          <h2 className="font-semibold text-slate-800 mb-4">Contact Information</h2>
          
          <div className="space-y-3">
            {/* Address */}
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-slate-400 mt-0.5" />
              <div>
                <p className="text-slate-700">
                  {facility.location.formatted_address || 
                    [facility.location.address_line_1, facility.location.city, facility.location.postcode]
                      .filter(Boolean)
                      .join(', ')
                  }
                </p>
                {facility.location.postcode_estimated && (
                  <p className="mt-1 text-xs text-slate-500">
                    Postcode is the nearest one to this location on the map. Check the full address with the provider.
                  </p>
                )}
              </div>
            </div>

            {/* Phone */}
            {facility.phone && (
              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-slate-400" />
                <a href={`tel:${facility.phone}`} className="text-brand hover:underline">
                  {facility.phone}
                </a>
              </div>
            )}

            {/* Website */}
            {safeExternalUrl(facility.website) && (
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5 text-slate-400" />
                <a 
                  href={safeExternalUrl(facility.website)} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-brand hover:underline flex items-center gap-1"
                >
                  Visit Website
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            )}
          </div>
        </motion.div>

        {/* Opening Hours: unknown */}
        {!facility.operating_hours && (
          <div className="p-4 bg-white mt-2">
            <h2 className="font-semibold text-slate-800 mb-2 flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Opening Hours
            </h2>
            <p className="text-sm text-slate-600">
              Hours aren't listed for this service. Call before you travel
              {facility.phone ? ` (${facility.phone})` : ''}.
            </p>
          </div>
        )}

        {/* Opening Hours */}
        {facility.operating_hours && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="p-4 bg-white mt-2"
          >
            <h2 className="font-semibold text-slate-800 mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Opening Hours
            </h2>
            
            <div className="space-y-2">
              {(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const).map((day) => {
                const hours = facility.operating_hours?.[day];
                const isToday = new Date().toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Europe/London' }).toLowerCase() === day;
                
                // Format hours display
                const getHoursDisplay = () => {
                  if (!hours) return '-';
                  if (typeof hours === 'string') return hours;
                  if (hours.display) return hours.display;
                  if (hours.is_closed) return 'Closed';
                  if (hours.is_24_hours) return 'Open 24 hours';
                  if (hours.open_time && hours.close_time) {
                    return `${hours.open_time} - ${hours.close_time}`;
                  }
                  return '-';
                };
                
                return (
                  <div 
                    key={day}
                    className={`flex justify-between py-2 px-3 rounded-lg ${isToday ? 'bg-brand/5' : ''}`}
                  >
                    <span className={`capitalize ${isToday ? 'font-semibold text-brand' : 'text-slate-600'}`}>
                      {day}
                    </span>
                    <span className={isToday ? 'font-medium text-slate-800' : 'text-slate-700'}>
                      {getHoursDisplay()}
                    </span>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Services */}
        {facility.services && facility.services.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="p-4 bg-white mt-2"
          >
            <h2 className="font-semibold text-slate-800 mb-4">Services</h2>
            
            <div className="flex flex-wrap gap-2">
              {facility.services.map((service) => (
                <span
                  key={service.id}
                  className="bg-brand/10 text-brand px-3 py-1.5 rounded-lg text-sm"
                >
                  {service.name}
                </span>
              ))}
            </div>
          </motion.div>
        )}

        {/* Accessibility */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="p-4 bg-white mt-2"
        >
          <h2 className="font-semibold text-slate-800 mb-4">Accessibility</h2>
          
          <div className="grid grid-cols-2 gap-3">
            <div className={`flex items-center gap-2 p-3 rounded-xl ${
              facility.wheelchair_accessible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'
            }`}>
              <Accessibility className="w-5 h-5" />
              <span className="text-sm">Wheelchair Access</span>
            </div>
            
            <div className={`flex items-center gap-2 p-3 rounded-xl ${
              facility.parking_available ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-50 text-slate-500'
            }`}>
              <ParkingCircle className="w-5 h-5" />
              <span className="text-sm">Parking</span>
            </div>
          </div>
        </motion.div>

        {/* Reviews */}
        {facility.reviews && facility.reviews.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="p-4 bg-white mt-2"
          >
            <h2 className="font-semibold text-slate-800 mb-4">Reviews</h2>
            
            <div className="space-y-4">
              {facility.reviews.slice(0, 5).map((review, i) => (
                <div key={i} className="border-b border-slate-100 pb-4 last:border-0">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-slate-800">{review.author_name}</span>
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                      <span className="text-sm text-slate-600">{review.rating}</span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600">{review.text}</p>
                  <p className="text-xs text-slate-400 mt-2">{review.relative_time_description}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Back to Search Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="p-4 mt-2 mb-4"
        >
          <button
            onClick={() => navigate('/')}
            className="w-full flex items-center justify-center gap-2 bg-slate-100 text-slate-700
                     font-medium py-3 rounded-xl hover:bg-slate-200 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Search Results
          </button>
        </motion.div>
      </main>
    </div>
  );
}
