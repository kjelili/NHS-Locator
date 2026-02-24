import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Search, X, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { locationApi } from '../../services/api';
import { realDataService } from '../../services/realData';

interface PostcodeSearchProps {
  onLocationSet: (lat: number, lng: number, name: string) => void;
  onClose: () => void;
  isOpen: boolean;
}

export default function PostcodeSearch({ onLocationSet, onClose, isOpen }: PostcodeSearchProps) {
  const [postcode, setPostcode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!postcode.trim()) {
      setError('Please enter a postcode');
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccess(false);

    try {
      // Validate and lookup postcode
      const result = await locationApi.lookupPostcode(postcode.trim());
      
      if (result) {
        setSuccess(true);
        console.log('📍 Postcode lookup successful:', result.name, result.latitude, result.longitude);
        
        // Clear search cache for fresh results at new location
        realDataService.clearCache();
        
        // Brief delay to show success, then set location
        setTimeout(() => {
          onLocationSet(result.latitude, result.longitude, result.name);
          onClose();
          setPostcode('');
          setSuccess(false);
        }, 500);
      } else {
        setError('Postcode not found. Please check and try again.');
      }
    } catch (err) {
      console.error('Postcode lookup error:', err);
      setError('Could not find postcode. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setPostcode('');
    setError(null);
    setSuccess(false);
    onClose();
  };

  // Common UK postcodes for quick selection
  const quickPostcodes = [
    { code: 'NE1 4LP', name: 'Newcastle' },
    { code: 'M1 1AE', name: 'Manchester' },
    { code: 'B1 1AA', name: 'Birmingham' },
    { code: 'LS1 1UR', name: 'Leeds' },
    { code: 'L1 1JQ', name: 'Liverpool' },
    { code: 'SW1A 1AA', name: 'London' },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/50 z-50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-x-4 top-[20%] sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 
                     sm:w-full sm:max-w-md z-50"
          >
            <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="bg-gradient-to-r from-nhs-blue to-nhs-dark-blue px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                    <MapPin className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="text-white font-semibold text-lg">Search by Postcode</h2>
                    <p className="text-white/70 text-sm">Find healthcare near any UK location</p>
                  </div>
                </div>
                <button
                  onClick={handleClose}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
              </div>

              {/* Content */}
              <div className="p-6">
                <form onSubmit={handleSubmit}>
                  {/* Postcode Input */}
                  <div className="relative">
                    <input
                      type="text"
                      value={postcode}
                      onChange={(e) => {
                        setPostcode(e.target.value.toUpperCase());
                        setError(null);
                      }}
                      placeholder="Enter postcode (e.g., NE1 4LP)"
                      className="w-full px-4 py-4 pr-12 border-2 border-slate-200 rounded-xl
                               text-lg font-medium text-center tracking-wider
                               focus:border-nhs-blue focus:ring-2 focus:ring-nhs-blue/20
                               outline-none transition-all placeholder:text-slate-400
                               placeholder:tracking-normal placeholder:font-normal"
                      autoFocus
                      maxLength={10}
                    />
                    {postcode && !isLoading && (
                      <button
                        type="button"
                        onClick={() => {
                          setPostcode('');
                          setError(null);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 
                                 hover:bg-slate-100 rounded-lg transition-colors"
                      >
                        <X className="w-4 h-4 text-slate-400" />
                      </button>
                    )}
                  </div>

                  {/* Error Message */}
                  <AnimatePresence>
                    {error && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="flex items-center gap-2 mt-3 text-red-600 text-sm"
                      >
                        <AlertCircle className="w-4 h-4" />
                        {error}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Success Message */}
                  <AnimatePresence>
                    {success && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="flex items-center gap-2 mt-3 text-emerald-600 text-sm"
                      >
                        <CheckCircle className="w-4 h-4" />
                        Location found! Searching nearby...
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isLoading || !postcode.trim()}
                    className="w-full mt-4 bg-nhs-blue text-white font-semibold py-4 rounded-xl
                             hover:bg-nhs-dark-blue transition-colors flex items-center justify-center gap-2
                             disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Looking up postcode...
                      </>
                    ) : success ? (
                      <>
                        <CheckCircle className="w-5 h-5" />
                        Found!
                      </>
                    ) : (
                      <>
                        <Search className="w-5 h-5" />
                        Search This Area
                      </>
                    )}
                  </button>
                </form>

                {/* Quick Postcodes */}
                <div className="mt-6">
                  <p className="text-sm text-slate-500 mb-3">Or try a popular location:</p>
                  <div className="flex flex-wrap gap-2">
                    {quickPostcodes.map((item) => (
                      <button
                        key={item.code}
                        onClick={() => setPostcode(item.code)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700
                                 rounded-lg text-sm transition-colors"
                      >
                        {item.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Help Text */}
                <p className="mt-6 text-xs text-slate-400 text-center">
                  Enter a full UK postcode to search for healthcare facilities in that area
                </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
