import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, Stethoscope, AlertTriangle, ChevronRight, Check,
  Phone, Clock, MapPin, Heart, Thermometer, Brain,
  Eye, Ear, Bone, Pill, Baby, Activity
} from 'lucide-react';

interface SymptomCheckerProps {
  isOpen: boolean;
  onClose: () => void;
  onServiceSelect: (searchTerm: string) => void;
}

interface Symptom {
  id: string;
  label: string;
  icon: React.ElementType;
  urgency: 'emergency' | 'urgent' | 'routine';
  recommendation: {
    service: string;
    searchTerm: string;
    message: string;
    action: string;
  };
}

const symptomCategories = [
  {
    id: 'emergency',
    label: 'Emergency Symptoms',
    description: 'Call 999 immediately',
    color: 'bg-red-500',
    symptoms: [
      { id: 'chest_pain', label: 'Chest pain or pressure', icon: Heart, urgency: 'emergency' as const,
        recommendation: { service: '999', searchTerm: '', message: 'This could be a heart attack. Call 999 immediately.', action: 'Call 999' }},
      { id: 'breathing', label: 'Severe difficulty breathing', icon: Activity, urgency: 'emergency' as const,
        recommendation: { service: '999', searchTerm: '', message: 'Severe breathing problems need emergency care.', action: 'Call 999' }},
      { id: 'stroke', label: 'Face drooping, arm weakness, speech difficulty', icon: Brain, urgency: 'emergency' as const,
        recommendation: { service: '999', searchTerm: '', message: 'These are signs of a stroke. Act FAST - call 999.', action: 'Call 999' }},
      { id: 'bleeding', label: 'Severe bleeding that won\'t stop', icon: Heart, urgency: 'emergency' as const,
        recommendation: { service: '999', searchTerm: '', message: 'Uncontrolled bleeding is an emergency.', action: 'Call 999' }},
      { id: 'unconscious', label: 'Loss of consciousness', icon: Brain, urgency: 'emergency' as const,
        recommendation: { service: '999', searchTerm: '', message: 'If someone is unconscious, call 999 immediately.', action: 'Call 999' }},
    ]
  },
  {
    id: 'urgent',
    label: 'Urgent Symptoms',
    description: 'Need same-day care',
    color: 'bg-orange-500',
    symptoms: [
      { id: 'fever_high', label: 'High fever (over 39°C)', icon: Thermometer, urgency: 'urgent' as const,
        recommendation: { service: 'NHS 111', searchTerm: 'urgent care', message: 'A high fever needs assessment. Call NHS 111 or visit urgent care.', action: 'Find Urgent Care' }},
      { id: 'injury', label: 'Injury - possible broken bone', icon: Bone, urgency: 'urgent' as const,
        recommendation: { service: 'Minor Injuries Unit', searchTerm: 'minor injuries', message: 'Visit a Minor Injuries Unit for X-ray and treatment.', action: 'Find Minor Injuries Unit' }},
      { id: 'eye_injury', label: 'Eye injury or sudden vision changes', icon: Eye, urgency: 'urgent' as const,
        recommendation: { service: 'A&E or Eye Hospital', searchTerm: 'accident emergency', message: 'Eye emergencies need specialist care. Go to A&E or Eye Casualty.', action: 'Find A&E' }},
      { id: 'ear_pain', label: 'Severe ear pain', icon: Ear, urgency: 'urgent' as const,
        recommendation: { service: 'Walk-in Centre', searchTerm: 'walk in centre', message: 'Ear infections can worsen quickly. Visit a walk-in centre today.', action: 'Find Walk-in Centre' }},
      { id: 'mental_crisis', label: 'Mental health crisis', icon: Brain, urgency: 'urgent' as const,
        recommendation: { service: 'NHS 111 Mental Health', searchTerm: 'mental health', message: 'You\'re not alone. Call NHS 111 (option 2) or Samaritans 116 123.', action: 'Find Mental Health Support' }},
      { id: 'child_unwell', label: 'Child under 5 very unwell', icon: Baby, urgency: 'urgent' as const,
        recommendation: { service: 'NHS 111', searchTerm: 'urgent care', message: 'Sick children need quick assessment. Call NHS 111 for advice.', action: 'Call NHS 111' }},
    ]
  },
  {
    id: 'routine',
    label: 'Non-Urgent Symptoms',
    description: 'Can wait for GP appointment',
    color: 'bg-nhs-blue',
    symptoms: [
      { id: 'cold', label: 'Cold, cough, or flu symptoms', icon: Thermometer, urgency: 'routine' as const,
        recommendation: { service: 'Pharmacy', searchTerm: 'pharmacy', message: 'Pharmacists can advise on cold remedies. Rest and fluids help most colds.', action: 'Find Pharmacy' }},
      { id: 'skin', label: 'Skin rash or irritation', icon: Activity, urgency: 'routine' as const,
        recommendation: { service: 'GP or Pharmacy', searchTerm: 'pharmacy', message: 'Try a pharmacy first. Book a GP if it doesn\'t improve.', action: 'Find Pharmacy' }},
      { id: 'headache', label: 'Headache (not sudden or severe)', icon: Brain, urgency: 'routine' as const,
        recommendation: { service: 'Pharmacy', searchTerm: 'pharmacy', message: 'Pharmacists can recommend pain relief. See GP if persistent.', action: 'Find Pharmacy' }},
      { id: 'back_pain', label: 'Back pain', icon: Bone, urgency: 'routine' as const,
        recommendation: { service: 'GP or Physiotherapy', searchTerm: 'gp', message: 'Most back pain improves with movement. See GP if it persists.', action: 'Find GP' }},
      { id: 'prescription', label: 'Need a repeat prescription', icon: Pill, urgency: 'routine' as const,
        recommendation: { service: 'GP (online)', searchTerm: 'pharmacy', message: 'Request repeats via NHS App or GP website. Collect from pharmacy.', action: 'Find Pharmacy' }},
      { id: 'dental', label: 'Toothache (not severe)', icon: Stethoscope, urgency: 'routine' as const,
        recommendation: { service: 'Dentist', searchTerm: 'dental', message: 'Book a dental appointment. Use painkillers meanwhile.', action: 'Find Dentist' }},
      { id: 'eyes', label: 'Need an eye test', icon: Eye, urgency: 'routine' as const,
        recommendation: { service: 'Optician', searchTerm: 'optician', message: 'Book a free NHS eye test at your local optician.', action: 'Find Optician' }},
    ]
  }
];

export default function SymptomChecker({ isOpen, onClose, onServiceSelect }: SymptomCheckerProps) {
  const [selectedSymptom, setSelectedSymptom] = useState<Symptom | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>('urgent');

  const handleSymptomSelect = (symptom: Symptom) => {
    setSelectedSymptom(symptom);
  };

  const handleAction = () => {
    if (!selectedSymptom) return;

    if (selectedSymptom.recommendation.service === '999') {
      window.location.href = 'tel:999';
    } else if (selectedSymptom.recommendation.service === 'NHS 111') {
      window.location.href = 'tel:111';
    } else if (selectedSymptom.recommendation.searchTerm) {
      onServiceSelect(selectedSymptom.recommendation.searchTerm);
      onClose();
    }
  };

  const resetSelection = () => {
    setSelectedSymptom(null);
  };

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

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-4 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 
                     sm:w-full sm:max-w-lg sm:max-h-[85vh] z-50 flex flex-col"
          >
            <div className="bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-full">
              {/* Header */}
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-nhs-blue/10 rounded-full flex items-center justify-center">
                    <Stethoscope className="w-5 h-5 text-nhs-blue" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-slate-800">Symptom Checker</h2>
                    <p className="text-xs text-slate-500">Find the right NHS service</p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto">
                <AnimatePresence mode="wait">
                  {!selectedSymptom ? (
                    <motion.div
                      key="symptoms"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      className="p-4 space-y-4"
                    >
                      {/* Warning */}
                      <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex gap-3">
                        <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                        <div className="text-sm">
                          <p className="font-medium text-red-800">For life-threatening emergencies</p>
                          <p className="text-red-600">Always call 999 or go to A&E</p>
                        </div>
                      </div>

                      {/* Symptom Categories */}
                      {symptomCategories.map((category) => (
                        <div key={category.id} className="border border-slate-200 rounded-xl overflow-hidden">
                          <button
                            onClick={() => setExpandedCategory(
                              expandedCategory === category.id ? null : category.id
                            )}
                            className="w-full px-4 py-3 flex items-center justify-between hover:bg-slate-50 transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-3 h-3 rounded-full ${category.color}`} />
                              <div className="text-left">
                                <p className="font-medium text-slate-800">{category.label}</p>
                                <p className="text-xs text-slate-500">{category.description}</p>
                              </div>
                            </div>
                            <ChevronRight className={`w-5 h-5 text-slate-400 transition-transform ${
                              expandedCategory === category.id ? 'rotate-90' : ''
                            }`} />
                          </button>

                          <AnimatePresence>
                            {expandedCategory === category.id && (
                              <motion.div
                                initial={{ height: 0 }}
                                animate={{ height: 'auto' }}
                                exit={{ height: 0 }}
                                className="overflow-hidden"
                              >
                                <div className="px-4 pb-3 space-y-2">
                                  {category.symptoms.map((symptom) => {
                                    const Icon = symptom.icon;
                                    return (
                                      <button
                                        key={symptom.id}
                                        onClick={() => handleSymptomSelect(symptom)}
                                        className="w-full flex items-center gap-3 p-3 bg-slate-50 hover:bg-slate-100 
                                                 rounded-lg transition-colors text-left"
                                      >
                                        <Icon className="w-5 h-5 text-slate-500" />
                                        <span className="text-sm text-slate-700">{symptom.label}</span>
                                        <ChevronRight className="w-4 h-4 text-slate-400 ml-auto" />
                                      </button>
                                    );
                                  })}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      ))}
                    </motion.div>
                  ) : (
                    <motion.div
                      key="recommendation"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      className="p-6"
                    >
                      {/* Selected Symptom */}
                      <div className="text-center mb-6">
                        <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-4 ${
                          selectedSymptom.urgency === 'emergency' ? 'bg-red-100' :
                          selectedSymptom.urgency === 'urgent' ? 'bg-orange-100' : 'bg-nhs-blue/10'
                        }`}>
                          {selectedSymptom.urgency === 'emergency' ? (
                            <AlertTriangle className="w-8 h-8 text-red-500" />
                          ) : selectedSymptom.urgency === 'urgent' ? (
                            <Clock className="w-8 h-8 text-orange-500" />
                          ) : (
                            <Check className="w-8 h-8 text-nhs-blue" />
                          )}
                        </div>
                        <h3 className="font-semibold text-lg text-slate-800 mb-2">
                          {selectedSymptom.label}
                        </h3>
                        <p className="text-slate-600">
                          {selectedSymptom.recommendation.message}
                        </p>
                      </div>

                      {/* Recommended Service */}
                      <div className={`rounded-xl p-4 mb-4 ${
                        selectedSymptom.urgency === 'emergency' ? 'bg-red-50 border border-red-200' :
                        selectedSymptom.urgency === 'urgent' ? 'bg-orange-50 border border-orange-200' :
                        'bg-nhs-blue/5 border border-nhs-blue/20'
                      }`}>
                        <div className="flex items-center gap-3 mb-3">
                          <MapPin className={`w-5 h-5 ${
                            selectedSymptom.urgency === 'emergency' ? 'text-red-500' :
                            selectedSymptom.urgency === 'urgent' ? 'text-orange-500' : 'text-nhs-blue'
                          }`} />
                          <span className="font-medium text-slate-800">
                            Recommended: {selectedSymptom.recommendation.service}
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="space-y-3">
                        <button
                          onClick={handleAction}
                          className={`w-full py-3.5 rounded-xl font-semibold text-white transition-colors flex items-center justify-center gap-2 ${
                            selectedSymptom.urgency === 'emergency' 
                              ? 'bg-red-500 hover:bg-red-600' 
                              : selectedSymptom.urgency === 'urgent'
                              ? 'bg-orange-500 hover:bg-orange-600'
                              : 'bg-nhs-blue hover:bg-nhs-dark-blue'
                          }`}
                        >
                          {selectedSymptom.recommendation.service === '999' && (
                            <Phone className="w-5 h-5" />
                          )}
                          {selectedSymptom.recommendation.action}
                        </button>

                        <button
                          onClick={resetSelection}
                          className="w-full py-3 rounded-xl font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                        >
                          Check different symptom
                        </button>
                      </div>

                      {/* Disclaimer */}
                      <p className="text-xs text-slate-400 text-center mt-4">
                        This is not a medical diagnosis. Always seek professional medical advice if unsure.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
