import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  MapPin, Search, Heart, Shield, ChevronRight, Loader2, 
  Pill, Stethoscope, Clock, Navigation, Sparkles, CheckCircle,
  Building2, Users, Zap, Smile, Eye, Brain, Check
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { useLocation } from '../../hooks/useLocation';
import { locationApi } from '../../services/api';
import { realDataService } from '../../services/realData';

// Feature cards with descriptions
const features = [
  {
    icon: Search,
    title: 'Smart Search',
    description: 'AI-powered natural language search finds exactly what you need',
    gradient: 'from-blue-500 to-cyan-500',
  },
  {
    icon: MapPin,
    title: 'Location Based',
    description: 'Discover healthcare services closest to your current location',
    gradient: 'from-emerald-500 to-teal-500',
  },
  {
    icon: Clock,
    title: 'Opening Hours',
    description: 'See opening hours and whether a service is open now',
    gradient: 'from-amber-500 to-orange-500',
  },
  {
    icon: Heart,
    title: 'Save Favorites',
    description: 'Quick access to your preferred healthcare facilities',
    gradient: 'from-pink-500 to-rose-500',
  },
];

// Stats for credibility
const stats = [
  { value: '8', label: 'Service types' },
  { value: 'UK-wide', label: 'Coverage' },
  { value: '100%', label: 'Free to Use' },
];

// Service types the user can pick; `type` is passed to the search
const serviceTypes = [
  { type: 'pharmacy', icon: Pill, label: 'Pharmacies', color: 'bg-emerald-50 text-emerald-700' },
  { type: 'gp_surgery', icon: Stethoscope, label: 'GP Surgeries', color: 'bg-blue-50 text-blue-700' },
  { type: 'dental', icon: Smile, label: 'Dentists', color: 'bg-cyan-50 text-cyan-700' },
  { type: 'hospital', icon: Building2, label: 'Hospitals', color: 'bg-amber-50 text-amber-700' },
  { type: 'walk_in_centre', icon: Users, label: 'Walk-in Centres', color: 'bg-purple-50 text-purple-700' },
  { type: 'urgent_care', icon: Zap, label: 'Urgent Care', color: 'bg-red-50 text-red-700' },
  { type: 'optician', icon: Eye, label: 'Opticians', color: 'bg-indigo-50 text-indigo-700' },
  { type: 'mental_health', icon: Brain, label: 'Mental Health', color: 'bg-pink-50 text-pink-700' },
];

const UK_POSTCODE = /^[A-Z]{1,2}[0-9][0-9A-Z]?\s?[0-9][A-Z]{2}$/i;

export default function Welcome() {
  const navigate = useNavigate();
  const { setHasSeenWelcome, setUserLocation } = useAppStore();
  const { requestLocation, isLoading, error } = useLocation();
  const [step, setStep] = useState<'landing' | 'location'>('landing');
  const [isVisible, setIsVisible] = useState(false);
  const [postcode, setPostcode] = useState('');
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [isFinding, setIsFinding] = useState(false);

  const toggleService = (type: string) => {
    setFormError(null);
    setSelectedServices((current) =>
      current.includes(type) ? current.filter((t) => t !== type) : [...current, type]
    );
  };

  const handleFindServices = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedServices.length === 0) {
      setFormError('Choose at least one service.');
      return;
    }
    const trimmed = postcode.trim();
    if (trimmed && !UK_POSTCODE.test(trimmed)) {
      setFormError('That doesn\'t look like a UK postcode. Try something like NE1 8ST.');
      return;
    }

    setIsFinding(true);
    setFormError(null);
    try {
      if (trimmed) {
        const result = await locationApi.lookupPostcode(trimmed);
        if (!result) {
          setFormError('Postcode not found. Please check it and try again.');
          return;
        }
        realDataService.clearCache();
        setUserLocation({
          latitude: result.latitude,
          longitude: result.longitude,
          name: result.name,
          timestamp: Date.now(),
        });
      } else {
        await requestLocation();
        if (!useAppStore.getState().userLocation) {
          setFormError('We couldn\'t get your location. Enter a postcode instead.');
          return;
        }
      }
      setHasSeenWelcome(true);
      navigate('/', { state: { services: selectedServices } });
    } finally {
      setIsFinding(false);
    }
  };

  useEffect(() => {
    setIsVisible(true);
  }, []);

  const handleGetStarted = () => {
    setStep('location');
  };

  const handleEnableLocation = async () => {
    await requestLocation();
    setHasSeenWelcome(true);
    navigate('/');
  };

  const handleSkipLocation = () => {
    setHasSeenWelcome(true);
    navigate('/');
  };

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { type: 'spring', stiffness: 100 }
    },
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-cyan-50 overflow-hidden">
      <AnimatePresence mode="wait">
        {step === 'landing' ? (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, x: -100 }}
            transition={{ duration: 0.4 }}
            className="min-h-screen"
          >
            {/* Hero Section */}
            <div className="relative overflow-hidden">
              {/* Background Pattern */}
              <div className="absolute inset-0 bg-grid-slate-100 [mask-image:linear-gradient(0deg,transparent,black)] opacity-50" />
              
              {/* Animated Background Circles */}
              <motion.div 
                className="absolute -top-40 -right-40 w-80 h-80 bg-nhs-blue/10 rounded-full blur-3xl"
                animate={{ scale: [1, 1.2, 1], rotate: [0, 90, 0] }}
                transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
              />
              <motion.div 
                className="absolute -bottom-40 -left-40 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl"
                animate={{ scale: [1.2, 1, 1.2], rotate: [0, -90, 0] }}
                transition={{ duration: 25, repeat: Infinity, ease: 'linear' }}
              />

              {/* Navigation Bar */}
              <motion.nav 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="relative z-10 px-4 sm:px-6 lg:px-8 py-4"
              >
                <div className="max-w-7xl mx-auto flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {/* Modern Logo Icon */}
                    <div className="relative w-10 h-10 sm:w-12 sm:h-12">
                      <div className="absolute inset-0 bg-gradient-to-br from-nhs-blue via-nhs-bright-blue to-nhs-light-blue 
                                    rounded-xl shadow-lg shadow-nhs-blue/25"></div>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <svg 
                          viewBox="0 0 24 24" 
                          className="w-5 h-5 sm:w-6 sm:h-6 text-white"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                          <path d="M12 6v6M9 9h6" />
                        </svg>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-extrabold text-xl sm:text-2xl tracking-tight text-nhs-blue">NHS</span>
                      <span className="font-bold text-xl sm:text-2xl tracking-tight text-nhs-blue">Locator</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="hidden sm:flex items-center gap-1 text-sm text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full">
                      <Shield className="w-4 h-4" />
                      <span className="font-medium">Free &amp; independent</span>
                    </div>
                  </div>
                </div>
              </motion.nav>

              {/* Hero Content */}
              <div className="relative z-10 px-4 sm:px-6 lg:px-8 pt-8 sm:pt-16 pb-12 sm:pb-24">
                <div className="max-w-7xl mx-auto">
                  <motion.div
                    variants={containerVariants}
                    initial="hidden"
                    animate={isVisible ? "visible" : "hidden"}
                    className="text-center max-w-4xl mx-auto"
                  >
                    {/* Badge */}
                    <motion.div 
                      variants={itemVariants}
                      className="inline-flex items-center gap-2 bg-white/80 backdrop-blur-sm px-4 py-2 rounded-full shadow-sm border border-slate-200/50 mb-6 sm:mb-8"
                    >
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      <span className="text-sm font-medium text-slate-700">AI-Powered Healthcare Search</span>
                    </motion.div>

                    {/* Main Heading */}
                    <motion.h1 
                      variants={itemVariants}
                      className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-slate-900 leading-tight tracking-tight"
                    >
                      Find NHS Care
                      <br />
                      <span className="bg-gradient-to-r from-nhs-blue via-nhs-bright-blue to-nhs-aqua bg-clip-text text-transparent">
                        Near You
                      </span>
                    </motion.h1>

                    {/* Subtitle */}
                    <motion.p 
                      variants={itemVariants}
                      className="mt-4 sm:mt-6 text-lg sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed"
                    >
                      Instantly locate pharmacies, GP surgeries, hospitals, and walk-in centres. 
                      Get directions, opening hours, and contact details all in one place.
                    </motion.p>

                    {/* Search card: postcode -> pick services -> search */}
                    <motion.form
                      variants={itemVariants}
                      onSubmit={handleFindServices}
                      className="mt-8 sm:mt-10 mx-auto max-w-3xl bg-white/90 backdrop-blur-sm rounded-3xl shadow-xl
                               border border-slate-200/60 p-5 sm:p-8 text-left"
                      noValidate
                    >
                      {/* 1. Postcode */}
                      <label htmlFor="welcome-postcode" className="block text-sm font-semibold text-slate-800">
                        1. Your postcode
                      </label>
                      <div className="mt-2 relative">
                        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" aria-hidden="true" />
                        <input
                          id="welcome-postcode"
                          type="text"
                          inputMode="text"
                          autoComplete="postal-code"
                          placeholder="e.g. NE1 8ST"
                          value={postcode}
                          onChange={(e) => { setPostcode(e.target.value); setFormError(null); }}
                          className="w-full pl-12 pr-4 py-4 rounded-2xl border-2 border-slate-200 text-lg uppercase
                                   placeholder:normal-case focus:border-nhs-blue focus:outline-none"
                        />
                      </div>
                      <p className="mt-2 text-sm text-slate-500">Leave blank to use your current location.</p>

                      {/* 2. Services */}
                      <fieldset className="mt-6">
                        <legend className="block text-sm font-semibold text-slate-800">
                          2. Choose the services you need
                        </legend>
                        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
                          {serviceTypes.map((service) => {
                            const isSelected = selectedServices.includes(service.type);
                            return (
                              <button
                                key={service.type}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => toggleService(service.type)}
                                className={`flex items-center gap-2 px-3 py-3 rounded-2xl border-2 text-sm font-medium transition-all
                                  ${isSelected
                                    ? 'border-nhs-blue bg-nhs-blue/10 text-nhs-blue'
                                    : `border-transparent ${service.color} hover:border-slate-300`}`}
                              >
                                {isSelected
                                  ? <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  : <service.icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
                                <span>{service.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>

                      {(formError || error) && (
                        <p role="alert" className="mt-4 text-sm font-medium text-red-600">{formError || error}</p>
                      )}

                      {/* 3. Search */}
                      <button
                        type="submit"
                        disabled={isFinding}
                        className="group mt-6 w-full bg-gradient-to-r from-nhs-blue to-nhs-dark-blue text-white
                                 font-semibold px-8 py-4 rounded-2xl flex items-center justify-center gap-2
                                 shadow-xl shadow-nhs-blue/25 hover:shadow-2xl hover:shadow-nhs-blue/30
                                 disabled:opacity-70 transition-all duration-200"
                      >
                        {isFinding
                          ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                          : <Search className="w-5 h-5" aria-hidden="true" />}
                        Find Services Near Me
                        {selectedServices.length > 0 && !isFinding && (
                          <span className="ml-1 text-sm font-normal opacity-80">({selectedServices.length} selected)</span>
                        )}
                      </button>
                    </motion.form>
                  </motion.div>
                </div>
              </div>
            </div>

            {/* Stats Section */}
            <div className="bg-white/60 backdrop-blur-sm border-y border-slate-200/50 py-8 sm:py-12">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-3 gap-4 sm:gap-8">
                  {stats.map((stat, index) => (
                    <motion.div
                      key={stat.label}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 + index * 0.1 }}
                      className="text-center"
                    >
                      <div className="text-2xl sm:text-4xl font-bold text-nhs-blue">{stat.value}</div>
                      <div className="text-xs sm:text-sm text-slate-500 mt-1">{stat.label}</div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>

            {/* Features Section */}
            <div className="py-12 sm:py-20 px-4 sm:px-6 lg:px-8">
              <div className="max-w-7xl mx-auto">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  className="text-center mb-10 sm:mb-16"
                >
                  <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900">
                    Everything you need,
                    <span className="text-nhs-blue"> one search away</span>
                  </h2>
                  <p className="mt-3 sm:mt-4 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
                    Our intelligent search understands what you're looking for and finds the best matches nearby.
                  </p>
                </motion.div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                  {features.map((feature, index) => (
                    <motion.div
                      key={feature.title}
                      initial={{ opacity: 0, y: 30 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: index * 0.1 }}
                      whileHover={{ y: -5 }}
                      className="group bg-white rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100
                               hover:shadow-xl hover:border-slate-200 transition-all duration-300"
                    >
                      <div className={`w-12 h-12 sm:w-14 sm:h-14 bg-gradient-to-br ${feature.gradient} rounded-xl sm:rounded-2xl 
                                    flex items-center justify-center shadow-lg mb-4 sm:mb-6
                                    group-hover:scale-110 transition-transform duration-300`}>
                        <feature.icon className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
                      </div>
                      <h3 className="text-lg sm:text-xl font-semibold text-slate-900 mb-2">
                        {feature.title}
                      </h3>
                      <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                        {feature.description}
                      </p>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bottom CTA */}
            <div className="bg-gradient-to-br from-nhs-blue to-nhs-dark-blue py-12 sm:py-20">
              <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                >
                  <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-4 sm:mb-6">
                    Ready to find care near you?
                  </h2>
                  <p className="text-base sm:text-lg text-white/80 mb-6 sm:mb-8 max-w-2xl mx-auto">
                    Start searching now and get instant access to healthcare facilities in your area.
                  </p>
                  <button
                    onClick={handleGetStarted}
                    className="group bg-white text-nhs-blue font-semibold px-8 sm:px-10 py-4 rounded-2xl
                             inline-flex items-center gap-2 shadow-xl hover:shadow-2xl
                             transform hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                  >
                    Get Started Free
                    <Zap className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                  </button>
                </motion.div>
              </div>
            </div>

            {/* Footer */}
            <footer className="bg-slate-900 py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
              <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 text-slate-400">
                  <div className="w-7 h-7 bg-gradient-to-br from-nhs-blue to-nhs-bright-blue rounded-lg flex items-center justify-center">
                    <svg 
                      viewBox="0 0 24 24" 
                      className="w-4 h-4 text-white"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
                      <path d="M12 6v6M9 9h6" />
                    </svg>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-semibold text-slate-300">NHS</span>
                    <span className="font-medium text-slate-300">Locator</span>
                  </div>
                </div>
                <p className="text-sm text-slate-500 text-center sm:text-right">
                  Built with care for the NHS. Data from NHS Digital.
                </p>
              </div>
            </footer>
          </motion.div>
        ) : (
          /* Location Permission Step */
          <motion.div
            key="location"
            initial={{ opacity: 0, x: 100 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -100 }}
            transition={{ duration: 0.4 }}
            className="min-h-screen flex flex-col items-center justify-center px-4 sm:px-6 py-12"
          >
            {/* Background Elements */}
            <div className="absolute inset-0 bg-gradient-to-br from-nhs-blue via-nhs-dark-blue to-nhs-blue opacity-95" />
            <motion.div 
              className="absolute top-20 right-20 w-60 h-60 bg-white/10 rounded-full blur-3xl"
              animate={{ scale: [1, 1.2, 1] }}
              transition={{ duration: 8, repeat: Infinity }}
            />
            <motion.div 
              className="absolute bottom-20 left-20 w-80 h-80 bg-nhs-aqua/20 rounded-full blur-3xl"
              animate={{ scale: [1.2, 1, 1.2] }}
              transition={{ duration: 10, repeat: Infinity }}
            />

            <div className="relative z-10 max-w-md w-full">
              {/* Back Button */}
              <button
                onClick={() => setStep('landing')}
                className="mb-8 text-white/70 hover:text-white flex items-center gap-2 transition-colors"
              >
                <ChevronRight className="w-5 h-5 rotate-180" />
                Back
              </button>

              {/* Location Card */}
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-white rounded-3xl p-6 sm:p-10 shadow-2xl"
              >
                {/* Icon */}
                <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gradient-to-br from-nhs-blue to-nhs-bright-blue 
                              rounded-full flex items-center justify-center mx-auto mb-6 sm:mb-8
                              shadow-lg shadow-nhs-blue/30">
                  <motion.div
                    animate={{ y: [0, -8, 0] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                  >
                    <MapPin className="w-10 h-10 sm:w-12 sm:h-12 text-white" />
                  </motion.div>
                </div>

                {/* Title */}
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 text-center mb-3 sm:mb-4">
                  Enable Location
                </h2>

                <p className="text-base sm:text-lg text-slate-600 text-center mb-6 sm:mb-8 leading-relaxed">
                  Allow location access to find healthcare facilities near you instantly.
                </p>

                {/* Benefits */}
                <div className="space-y-3 mb-6 sm:mb-8">
                  {[
                    'Find the nearest pharmacies and GPs',
                    'Get accurate distance estimates',
                    'See real-time availability',
                  ].map((benefit, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.4 + i * 0.1 }}
                      className="flex items-center gap-3"
                    >
                      <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />
                      <span className="text-sm sm:text-base text-slate-700">{benefit}</span>
                    </motion.div>
                  ))}
                </div>

                {/* Error Message */}
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-red-50 text-red-700 px-4 py-3 rounded-xl mb-6 text-center text-sm sm:text-base"
                  >
                    {error}
                  </motion.div>
                )}

                {/* Buttons */}
                <div className="space-y-3">
                  <button
                    onClick={handleEnableLocation}
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-nhs-blue to-nhs-dark-blue text-white 
                             font-semibold px-6 py-4 rounded-xl flex items-center justify-center gap-2 
                             shadow-lg shadow-nhs-blue/25 hover:shadow-xl disabled:opacity-70
                             transform hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Getting Location...
                      </>
                    ) : (
                      <>
                        <Navigation className="w-5 h-5" />
                        Enable Location
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleSkipLocation}
                    disabled={isLoading}
                    className="w-full text-slate-500 hover:text-slate-700 font-medium py-3 transition-colors"
                  >
                    Skip and enter postcode manually
                  </button>
                </div>

                {/* Privacy Note */}
                <p className="text-xs sm:text-sm text-slate-400 text-center mt-6 sm:mt-8">
                  <Shield className="w-4 h-4 inline mr-1" />
                  Your location is only used locally and never stored on our servers.
                </p>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
