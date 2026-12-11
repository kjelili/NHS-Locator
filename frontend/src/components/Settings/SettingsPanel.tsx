import { motion, AnimatePresence } from 'framer-motion';
import { 
  Settings, X, Moon, Sun, Type,
  Accessibility, Contrast, Bell, BellOff, Globe
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';

interface SettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsPanel({ isOpen, onClose }: SettingsPanelProps) {
  const { 
    settings, 
    setDarkMode, 
    setFontSize, 
    setHighContrast,
    setReducedMotion,
    setNotifications 
  } = useAppStore();

  const fontSizes = [
    { value: 'small', label: 'Small', size: 'text-sm' },
    { value: 'medium', label: 'Medium', size: 'text-base' },
    { value: 'large', label: 'Large', size: 'text-lg' },
    { value: 'xlarge', label: 'Extra Large', size: 'text-xl' },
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
                <Settings className="w-5 h-5 text-brand" />
                <h2 className="font-semibold text-lg text-slate-800">Settings</h2>
              </div>
              <button
                onClick={onClose}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Appearance */}
              <section>
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
                  Appearance
                </h3>
                
                {/* Dark Mode */}
                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    {settings?.darkMode ? (
                      <Moon className="w-5 h-5 text-slate-600" />
                    ) : (
                      <Sun className="w-5 h-5 text-amber-500" />
                    )}
                    <div>
                      <p className="font-medium text-slate-800">Dark Mode</p>
                      <p className="text-sm text-slate-500">Reduce eye strain at night</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setDarkMode?.(!settings?.darkMode)}
                    className={`relative w-12 h-7 rounded-full transition-colors ${
                      settings?.darkMode ? 'bg-brand' : 'bg-slate-200'
                    }`}
                  >
                    <motion.div
                      layout
                      className="absolute top-1 w-5 h-5 bg-white rounded-full shadow"
                      style={{ left: settings?.darkMode ? '1.5rem' : '0.25rem' }}
                    />
                  </button>
                </div>

                {/* High Contrast */}
                <div className="flex items-center justify-between py-3 border-t border-slate-100">
                  <div className="flex items-center gap-3">
                    <Contrast className="w-5 h-5 text-slate-600" />
                    <div>
                      <p className="font-medium text-slate-800">High Contrast</p>
                      <p className="text-sm text-slate-500">Improve readability</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setHighContrast?.(!settings?.highContrast)}
                    className={`relative w-12 h-7 rounded-full transition-colors ${
                      settings?.highContrast ? 'bg-brand' : 'bg-slate-200'
                    }`}
                  >
                    <motion.div
                      layout
                      className="absolute top-1 w-5 h-5 bg-white rounded-full shadow"
                      style={{ left: settings?.highContrast ? '1.5rem' : '0.25rem' }}
                    />
                  </button>
                </div>
              </section>

              {/* Text Size */}
              <section>
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
                  <div className="flex items-center gap-2">
                    <Type className="w-4 h-4" />
                    Text Size
                  </div>
                </h3>
                <div className="grid grid-cols-4 gap-2">
                  {fontSizes.map((size) => (
                    <button
                      key={size.value}
                      onClick={() => setFontSize?.(size.value as any)}
                      className={`py-3 rounded-xl font-medium transition-colors ${
                        settings?.fontSize === size.value
                          ? 'bg-brand text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <span className={size.size}>A</span>
                    </button>
                  ))}
                </div>
                <p className="text-sm text-slate-500 mt-2">
                  Current: {fontSizes.find(s => s.value === settings?.fontSize)?.label || 'Medium'}
                </p>
              </section>

              {/* Accessibility */}
              <section>
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
                  <div className="flex items-center gap-2">
                    <Accessibility className="w-4 h-4" />
                    Accessibility
                  </div>
                </h3>

                {/* Reduced Motion */}
                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <Globe className="w-5 h-5 text-slate-600" />
                    <div>
                      <p className="font-medium text-slate-800">Reduced Motion</p>
                      <p className="text-sm text-slate-500">Minimize animations</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setReducedMotion?.(!settings?.reducedMotion)}
                    className={`relative w-12 h-7 rounded-full transition-colors ${
                      settings?.reducedMotion ? 'bg-brand' : 'bg-slate-200'
                    }`}
                  >
                    <motion.div
                      layout
                      className="absolute top-1 w-5 h-5 bg-white rounded-full shadow"
                      style={{ left: settings?.reducedMotion ? '1.5rem' : '0.25rem' }}
                    />
                  </button>
                </div>
              </section>

              {/* Notifications */}
              <section>
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
                  Notifications
                </h3>

                <div className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    {settings?.notifications ? (
                      <Bell className="w-5 h-5 text-slate-600" />
                    ) : (
                      <BellOff className="w-5 h-5 text-slate-400" />
                    )}
                    <div>
                      <p className="font-medium text-slate-800">Push Notifications</p>
                      <p className="text-sm text-slate-500">Get updates about favorites</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setNotifications?.(!settings?.notifications)}
                    className={`relative w-12 h-7 rounded-full transition-colors ${
                      settings?.notifications ? 'bg-brand' : 'bg-slate-200'
                    }`}
                  >
                    <motion.div
                      layout
                      className="absolute top-1 w-5 h-5 bg-white rounded-full shadow"
                      style={{ left: settings?.notifications ? '1.5rem' : '0.25rem' }}
                    />
                  </button>
                </div>
              </section>

              {/* Official health resources */}
              <section>
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">
                  Official Health Resources
                </h3>
                <div className="space-y-2">
                  <a
                    href="https://111.nhs.uk"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-4 py-3 bg-brand/5 hover:bg-brand/10 rounded-xl transition-colors"
                  >
                    <p className="font-medium text-brand">NHS 111 Online</p>
                    <p className="text-sm text-slate-500">Get medical help and advice</p>
                  </a>
                  <a
                    href="https://www.nhs.uk/nhs-services/gps/how-to-register-with-a-gp-surgery/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    <p className="font-medium text-slate-800">Register with a GP</p>
                    <p className="text-sm text-slate-500">How to find and join a GP practice</p>
                  </a>
                  <a
                    href="https://www.nhs.uk/nhs-services/prescriptions-and-pharmacies/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block px-4 py-3 bg-slate-50 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    <p className="font-medium text-slate-800">Prescriptions & Pharmacies</p>
                    <p className="text-sm text-slate-500">Ordering and collecting prescriptions</p>
                  </a>
                </div>
              </section>

              {/* App Info */}
              <section className="pt-4 border-t border-slate-200">
                <p className="text-sm text-slate-400 text-center">
                  MyCareLocator v1.1.0
                  <br />
                  Independent service, not affiliated with the NHS
                </p>
                <p className="mt-2 text-sm text-center">
                  <a href="/privacy" className="text-brand underline">Privacy</a>
                  <span className="text-slate-400" aria-hidden="true"> · </span>
                  <a href="/terms" className="text-brand underline">Terms</a>
                </p>
              </section>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
