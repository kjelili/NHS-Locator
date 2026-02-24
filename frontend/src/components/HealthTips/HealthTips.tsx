import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Lightbulb, X, ChevronRight, ExternalLink, 
  Pill, Stethoscope, Heart, Brain,
  Baby, Siren, Shield, Calendar, Clock
} from 'lucide-react';

interface HealthTip {
  id: string;
  title: string;
  summary: string;
  content: string[];
  icon: React.ElementType;
  color: string;
  nhsLink?: string;
  category: string;
}

const healthTips: HealthTip[] = [
  {
    id: 'gp-registration',
    title: 'Registering with a GP',
    summary: 'Everyone in England can register with a GP for free',
    content: [
      'You don\'t need proof of address or ID to register',
      'You can register at any GP surgery that accepts patients from your area',
      'Ask at reception for a registration form (GMS1)',
      'You can register even if you\'re homeless or have no fixed address',
      'Asylum seekers and refugees can also register',
    ],
    icon: Stethoscope,
    color: '#005EB8',
    nhsLink: 'https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/',
    category: 'GP Services',
  },
  {
    id: 'pharmacy-services',
    title: 'Free Pharmacy Services',
    summary: 'Pharmacies offer many free NHS services',
    content: [
      'Free advice on minor illnesses without appointment',
      'Emergency contraception (morning after pill)',
      'Flu vaccinations for eligible groups',
      'Blood pressure checks',
      'Stop smoking support and nicotine replacement',
      'Medication reviews and advice',
    ],
    icon: Pill,
    color: '#007F3B',
    nhsLink: 'https://www.nhs.uk/nhs-services/prescriptions-and-pharmacies/',
    category: 'Pharmacy',
  },
  {
    id: 'when-to-call-999',
    title: 'When to Call 999',
    summary: 'Know when to call emergency services',
    content: [
      'Chest pain or difficulty breathing',
      'Loss of consciousness',
      'Severe allergic reaction',
      'Severe bleeding that won\'t stop',
      'Suspected stroke (FAST: Face, Arms, Speech, Time)',
      'Choking',
      'Fitting/seizure (if first time or lasts more than 5 mins)',
    ],
    icon: Siren,
    color: '#DA291C',
    nhsLink: 'https://www.nhs.uk/nhs-services/urgent-and-emergency-care-services/when-to-call-999/',
    category: 'Emergency',
  },
  {
    id: 'nhs-111',
    title: 'When to Use NHS 111',
    summary: 'NHS 111 can help when it\'s not an emergency',
    content: [
      'You need medical help but it\'s not life-threatening',
      'You\'re not sure which NHS service to use',
      'You need health information or reassurance',
      'Available 24/7 by phone (111) or online (111.nhs.uk)',
      'Can book GP appointments and A&E slots',
      'Interpreters available for over 100 languages',
    ],
    icon: Clock,
    color: '#005EB8',
    nhsLink: 'https://111.nhs.uk',
    category: 'Urgent Care',
  },
  {
    id: 'mental-health',
    title: 'Mental Health Support',
    summary: 'You don\'t have to struggle alone',
    content: [
      'Talk to your GP about mental health concerns',
      'Self-refer to NHS talking therapies (IAPT)',
      'Crisis? Call Samaritans 24/7: 116 123 (free)',
      'Text SHOUT to 85258 for crisis text support',
      'Mind Infoline: 0300 123 3393 (Mon-Fri 9am-6pm)',
      'Young people: Childline 0800 1111',
    ],
    icon: Brain,
    color: '#AE2573',
    nhsLink: 'https://www.nhs.uk/mental-health/',
    category: 'Mental Health',
  },
  {
    id: 'vaccinations',
    title: 'NHS Vaccinations',
    summary: 'Free vaccinations protect you and others',
    content: [
      'Childhood immunisations are free on the NHS',
      'Flu jab: free for over 65s, pregnant women, and those with health conditions',
      'COVID boosters for eligible groups',
      'Travel vaccinations: some free, some charged',
      'HPV vaccine for 12-13 year olds',
      'Shingles vaccine for 70-79 year olds',
    ],
    icon: Shield,
    color: '#00A499',
    nhsLink: 'https://www.nhs.uk/conditions/vaccinations/',
    category: 'Prevention',
  },
  {
    id: 'dental-care',
    title: 'NHS Dental Care',
    summary: 'Understanding NHS dental charges',
    content: [
      'Band 1 (£25.80): Check-up, X-rays, scale and polish',
      'Band 2 (£70.70): Fillings, extractions, root canal',
      'Band 3 (£306.80): Crowns, bridges, dentures',
      'Free dental care for: under 18s, pregnant women, those on certain benefits',
      'HC2 certificate provides free treatment if on low income',
    ],
    icon: Calendar,
    color: '#41B6E6',
    nhsLink: 'https://www.nhs.uk/nhs-services/dentists/',
    category: 'Dental',
  },
  {
    id: 'pregnancy',
    title: 'Pregnancy & Maternity',
    summary: 'NHS maternity services are free',
    content: [
      'All antenatal care is free on the NHS',
      'Contact GP or midwife as soon as you know you\'re pregnant',
      'Free prescriptions and dental care during pregnancy and for 12 months after',
      'Healthy Start vouchers for vitamins and food',
      'Maternity Exemption Certificate (MatEx) for free prescriptions',
    ],
    icon: Baby,
    color: '#ED8B00',
    nhsLink: 'https://www.nhs.uk/pregnancy/',
    category: 'Maternity',
  },
  {
    id: 'prescriptions',
    title: 'Prescription Charges',
    summary: 'Many people qualify for free prescriptions',
    content: [
      'Current charge: £9.90 per item',
      'Free if: over 60, under 16 (or 16-18 in education)',
      'Free if: pregnant or had a baby in past 12 months',
      'Free if: certain medical conditions (diabetes, cancer, etc.)',
      'Free if: on certain benefits or low income',
      'Prepayment Certificate (PPC): saves money if you need 4+ items in 3 months',
    ],
    icon: Pill,
    color: '#007F3B',
    nhsLink: 'https://www.nhs.uk/nhs-services/prescriptions-and-pharmacies/who-can-get-free-prescriptions/',
    category: 'Prescriptions',
  },
  {
    id: 'heart-health',
    title: 'Know Your Heart Health',
    summary: 'Free NHS Health Check for 40-74 year olds',
    content: [
      'NHS Health Check: free check-up for 40-74 year olds',
      'Checks blood pressure, cholesterol, BMI, diabetes risk',
      'You\'ll be invited every 5 years',
      'Can request through your GP if not invited',
      'Know the signs of heart attack: chest pain, arm pain, breathlessness',
    ],
    icon: Heart,
    color: '#DA291C',
    nhsLink: 'https://www.nhs.uk/conditions/nhs-health-check/',
    category: 'Prevention',
  },
];

interface HealthTipsProps {
  searchTerm?: string; // Optional: show relevant tips based on search
}

export default function HealthTips({ searchTerm }: HealthTipsProps) {
  const [selectedTip, setSelectedTip] = useState<HealthTip | null>(null);

  // Filter tips based on search term
  const relevantTips = searchTerm
    ? healthTips.filter(tip => 
        tip.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tip.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tip.summary.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : healthTips.slice(0, 4); // Show first 4 by default

  if (relevantTips.length === 0) return null;

  return (
    <div className="mt-6">
      <div className="flex items-center gap-2 mb-3">
        <Lightbulb className="w-4 h-4 text-amber-500" />
        <h3 className="text-sm font-medium text-slate-700">NHS Health Tips</h3>
      </div>

      <div className="space-y-2">
        {relevantTips.map((tip) => {
          const Icon = tip.icon;
          return (
            <motion.button
              key={tip.id}
              onClick={() => setSelectedTip(tip)}
              whileHover={{ scale: 1.01 }}
              className="w-full flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100 
                       rounded-xl transition-colors text-left"
            >
              <div 
                className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: `${tip.color}15` }}
              >
                <Icon className="w-5 h-5" style={{ color: tip.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-800 text-sm">{tip.title}</p>
                <p className="text-xs text-slate-500 truncate">{tip.summary}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </motion.button>
          );
        })}
      </div>

      {/* Tip Detail Modal */}
      <AnimatePresence>
        {selectedTip && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedTip(null)}
              className="fixed inset-0 bg-black/50 z-50"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-4 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 
                       sm:-translate-y-1/2 sm:w-full sm:max-w-md z-50"
            >
              <div className="bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
                {/* Header */}
                <div 
                  className="px-6 py-4 flex items-center justify-between shrink-0"
                  style={{ backgroundColor: `${selectedTip.color}10` }}
                >
                  <div className="flex items-center gap-3">
                    <div 
                      className="w-10 h-10 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${selectedTip.color}20` }}
                    >
                      <selectedTip.icon className="w-5 h-5" style={{ color: selectedTip.color }} />
                    </div>
                    <div>
                      <h2 className="font-semibold text-slate-800">{selectedTip.title}</h2>
                      <p className="text-xs text-slate-500">{selectedTip.category}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedTip(null)}
                    className="p-2 hover:bg-black/5 rounded-lg transition-colors"
                  >
                    <X className="w-5 h-5 text-slate-400" />
                  </button>
                </div>

                {/* Content */}
                <div className="p-6 overflow-y-auto">
                  <p className="text-slate-600 mb-4">{selectedTip.summary}</p>
                  
                  <ul className="space-y-3">
                    {selectedTip.content.map((item, index) => (
                      <li key={index} className="flex items-start gap-3">
                        <div 
                          className="w-5 h-5 rounded-full flex items-center justify-center text-xs 
                                   font-medium text-white shrink-0 mt-0.5"
                          style={{ backgroundColor: selectedTip.color }}
                        >
                          {index + 1}
                        </div>
                        <span className="text-slate-700 text-sm">{item}</span>
                      </li>
                    ))}
                  </ul>

                  {/* NHS Link */}
                  {selectedTip.nhsLink && (
                    <a
                      href={selectedTip.nhsLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-6 flex items-center justify-center gap-2 w-full py-3 
                               bg-nhs-blue hover:bg-nhs-dark-blue text-white font-medium 
                               rounded-xl transition-colors"
                    >
                      <span>Learn More on NHS Website</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// Standalone modal version
interface HealthTipsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HealthTipsModal({ isOpen, onClose }: HealthTipsModalProps) {
  const [selectedTip, setSelectedTip] = useState<HealthTip | null>(null);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 z-50"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed right-0 top-0 bottom-0 w-full sm:w-96 bg-white shadow-2xl z-50 overflow-y-auto"
          >
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Lightbulb className="w-5 h-5 text-amber-500" />
                <h2 className="font-semibold text-lg text-slate-800">NHS Health Tips</h2>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {healthTips.map((tip) => {
                const Icon = tip.icon;
                return (
                  <button
                    key={tip.id}
                    onClick={() => setSelectedTip(tip)}
                    className="w-full flex items-center gap-3 p-4 bg-slate-50 hover:bg-slate-100 
                             rounded-xl transition-colors text-left"
                  >
                    <div 
                      className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${tip.color}15` }}
                    >
                      <Icon className="w-6 h-6" style={{ color: tip.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-800">{tip.title}</p>
                      <p className="text-sm text-slate-500 line-clamp-2">{tip.summary}</p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </motion.div>

          {/* Detail overlay */}
          <AnimatePresence>
            {selectedTip && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[60] flex items-center justify-center p-4"
              >
                <div className="absolute inset-0 bg-black/30" onClick={() => setSelectedTip(null)} />
                <motion.div
                  initial={{ scale: 0.95, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.95, y: 20 }}
                  className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[80vh] overflow-y-auto relative"
                >
                  <div 
                    className="px-6 py-4 flex items-center justify-between sticky top-0"
                    style={{ backgroundColor: `${selectedTip.color}10` }}
                  >
                    <h3 className="font-semibold text-slate-800">{selectedTip.title}</h3>
                    <button
                      onClick={() => setSelectedTip(null)}
                      className="p-2 hover:bg-black/5 rounded-lg"
                    >
                      <X className="w-5 h-5 text-slate-400" />
                    </button>
                  </div>
                  <div className="p-6">
                    <ul className="space-y-3">
                      {selectedTip.content.map((item, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <div 
                            className="w-5 h-5 rounded-full flex items-center justify-center text-xs 
                                     font-medium text-white shrink-0 mt-0.5"
                            style={{ backgroundColor: selectedTip.color }}
                          >
                            {i + 1}
                          </div>
                          <span className="text-slate-700 text-sm">{item}</span>
                        </li>
                      ))}
                    </ul>
                    {selectedTip.nhsLink && (
                      <a
                        href={selectedTip.nhsLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-6 flex items-center justify-center gap-2 w-full py-3 
                                 bg-nhs-blue hover:bg-nhs-dark-blue text-white font-medium 
                                 rounded-xl transition-colors"
                      >
                        <span>Learn More</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </AnimatePresence>
  );
}
