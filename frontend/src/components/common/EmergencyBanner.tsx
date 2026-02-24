import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Phone, AlertTriangle, X, Heart, Brain, Siren, Info } from 'lucide-react';

interface EmergencyBannerProps {
  compact?: boolean;
}

export default function EmergencyBanner({ compact = false }: EmergencyBannerProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  if (isDismissed && compact) return null;

  const emergencyServices = [
    {
      number: '999',
      label: 'Emergency',
      description: 'Life-threatening emergencies',
      icon: Siren,
      color: 'bg-red-600 hover:bg-red-700',
      examples: ['Chest pain', 'Difficulty breathing', 'Severe bleeding', 'Unconscious'],
    },
    {
      number: '111',
      label: 'NHS 111',
      description: 'Urgent but not emergency',
      icon: Heart,
      color: 'bg-nhs-blue hover:bg-nhs-dark-blue',
      examples: ['Feeling unwell', 'Need advice', 'Not sure what to do', 'Mental health crisis'],
    },
    {
      number: '116 123',
      label: 'Samaritans',
      description: '24/7 emotional support',
      icon: Brain,
      color: 'bg-purple-600 hover:bg-purple-700',
      examples: ['Feeling distressed', 'Need to talk', 'Struggling to cope'],
    },
  ];

  const handleCall = (number: string) => {
    window.location.href = `tel:${number.replace(/\s/g, '')}`;
  };

  if (compact) {
    return (
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-red-600 to-red-500 text-white px-4 py-2 flex items-center justify-between"
      >
        <div className="flex items-center gap-2 text-sm">
          <AlertTriangle className="w-4 h-4" />
          <span className="font-medium">Emergency?</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleCall('999')}
            className="bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full text-sm font-bold transition-colors"
          >
            Call 999
          </button>
          <button
            onClick={() => handleCall('111')}
            className="bg-white/10 hover:bg-white/20 px-3 py-1 rounded-full text-sm font-medium transition-colors"
          >
            NHS 111
          </button>
          <button
            onClick={() => setIsDismissed(true)}
            className="p-1 hover:bg-white/10 rounded-full transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 flex items-center justify-between bg-gradient-to-r from-red-50 to-orange-50 hover:from-red-100 hover:to-orange-100 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <div className="text-left">
            <h3 className="font-semibold text-slate-800">Need Urgent Help?</h3>
            <p className="text-sm text-slate-500">Emergency & support services</p>
          </div>
        </div>
        <motion.div
          animate={{ rotate: isExpanded ? 180 : 0 }}
          className="w-8 h-8 flex items-center justify-center"
        >
          <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </motion.div>
      </button>

      {/* Quick Actions - Always visible */}
      <div className="px-4 py-3 flex gap-2 border-t border-slate-100">
        <button
          onClick={() => handleCall('999')}
          className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors"
        >
          <Phone className="w-5 h-5" />
          <span>999</span>
        </button>
        <button
          onClick={() => handleCall('111')}
          className="flex-1 bg-nhs-blue hover:bg-nhs-dark-blue text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors"
        >
          <Phone className="w-5 h-5" />
          <span>NHS 111</span>
        </button>
      </div>

      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {emergencyServices.map((service) => {
                const Icon = service.icon;
                return (
                  <div
                    key={service.number}
                    className="bg-slate-50 rounded-xl p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className={`w-12 h-12 ${service.color} rounded-xl flex items-center justify-center text-white`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-bold text-slate-800">{service.label}</h4>
                            <p className="text-sm text-slate-500">{service.description}</p>
                          </div>
                          <button
                            onClick={() => handleCall(service.number)}
                            className={`${service.color} text-white font-bold px-4 py-2 rounded-lg transition-colors`}
                          >
                            {service.number}
                          </button>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {service.examples.map((example, i) => (
                            <span
                              key={i}
                              className="text-xs bg-white px-2 py-1 rounded-md text-slate-600"
                            >
                              {example}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* NHS 111 Online */}
              <a
                href="https://111.nhs.uk"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 bg-nhs-blue/5 hover:bg-nhs-blue/10 rounded-xl p-4 transition-colors"
              >
                <div className="w-10 h-10 bg-nhs-blue/10 rounded-lg flex items-center justify-center">
                  <Info className="w-5 h-5 text-nhs-blue" />
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold text-nhs-blue">NHS 111 Online</h4>
                  <p className="text-sm text-slate-500">Get help online without waiting on the phone</p>
                </div>
                <svg className="w-5 h-5 text-nhs-blue" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
