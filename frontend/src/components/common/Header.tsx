import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, ArrowLeft, X, Home, Settings } from 'lucide-react';
import { useState } from 'react';
import { useAppStore } from '../../store/appStore';
import SettingsPanel from '../Settings/SettingsPanel';

interface HeaderProps {
  showBack?: boolean;
  title?: string;
  transparent?: boolean;
}

export default function Header({ showBack = false, title, transparent = false }: HeaderProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { favorites } = useAppStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  
  const isHome = location.pathname === '/';
  const isFavorites = location.pathname === '/favorites';

  const headerClasses = transparent
    ? 'bg-transparent'
    : 'bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-sm';

  return (
    <>
      <header className={`${headerClasses} sticky top-0 z-40 safe-area-top`}>
        <div className="max-w-6xl mx-auto px-4 h-14 sm:h-16 flex items-center justify-between">
          {/* Left Section */}
          <div className="flex items-center gap-2 sm:gap-3">
            {showBack ? (
              <button
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 hover:bg-slate-100 rounded-xl transition-colors touch-target"
                aria-label="Go back"
              >
                <ArrowLeft className="w-5 h-5 text-slate-700" />
              </button>
            ) : null}
            
            <Link to="/" className="flex items-center gap-2.5 sm:gap-3">
              {/* Modern Logo Icon */}
              <div className="relative w-9 h-9 sm:w-10 sm:h-10">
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
              {(isHome || title) && (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-baseline gap-1"
                >
                  {title ? (
                    <span className="font-bold text-base sm:text-lg text-slate-800 truncate max-w-[150px] sm:max-w-none">
                      {title}
                    </span>
                  ) : (
                    <>
                      <span className="font-extrabold text-base sm:text-lg tracking-tight text-nhs-blue">NHS</span>
                      <span className="font-bold text-base sm:text-lg tracking-tight text-nhs-blue">Locator</span>
                    </>
                  )}
                </motion.div>
              )}
            </Link>
          </div>

          {/* Right Section - Desktop */}
          <div className="hidden sm:flex items-center gap-2">
            {!isHome && (
              <Link
                to="/"
                className="flex items-center gap-2 px-3 py-2 text-sm text-slate-600 
                         hover:bg-slate-100 rounded-xl transition-colors"
              >
                <Home className="w-4 h-4" />
                <span>Home</span>
              </Link>
            )}
            
            <Link
              to="/favorites"
              className={`relative flex items-center gap-2 px-3 py-2 rounded-xl transition-colors
                       ${isFavorites 
                         ? 'bg-red-50 text-red-600' 
                         : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <Heart 
                className={`w-5 h-5 ${
                  favorites.length > 0 || isFavorites ? 'text-red-500 fill-red-500' : ''
                }`} 
              />
              <span className="text-sm font-medium">Favorites</span>
              {favorites.length > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white 
                               text-xs font-bold rounded-full flex items-center justify-center">
                  {favorites.length > 9 ? '9+' : favorites.length}
                </span>
              )}
            </Link>
            
            <button
              onClick={() => setSettingsOpen(true)}
              className="p-2 hover:bg-slate-100 rounded-xl transition-colors"
              aria-label="Settings"
            >
              <Settings className="w-5 h-5 text-slate-600" />
            </button>
          </div>

          {/* Right Section - Mobile */}
          <div className="flex sm:hidden items-center gap-1">
            {/* Home button - show when not on home page */}
            {!isHome && (
              <Link
                to="/"
                className="p-2 hover:bg-slate-100 rounded-xl transition-colors touch-target"
                aria-label="Go to Home"
              >
                <Home className="w-5 h-5 text-slate-600" />
              </Link>
            )}
            
            <Link
              to="/favorites"
              className="relative p-2 hover:bg-slate-100 rounded-xl transition-colors touch-target"
              aria-label={`Favorites (${favorites.length})`}
            >
              <Heart 
                className={`w-5 h-5 ${
                  favorites.length > 0 ? 'text-red-500 fill-red-500' : 'text-slate-600'
                }`} 
              />
              {favorites.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white 
                               text-[10px] font-bold rounded-full flex items-center justify-center">
                  {favorites.length > 9 ? '9+' : favorites.length}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 z-50 sm:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            className="absolute right-0 top-0 bottom-0 w-64 bg-white shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <span className="font-semibold text-slate-800">Menu</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 hover:bg-slate-100 rounded-lg"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <nav className="p-4 space-y-2">
              <Link
                to="/"
                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-slate-50"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Home className="w-5 h-5 text-slate-600" />
                <span className="text-slate-700 font-medium">Home</span>
              </Link>
              <Link
                to="/favorites"
                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-slate-50"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Heart className={`w-5 h-5 ${favorites.length > 0 ? 'text-red-500 fill-red-500' : 'text-slate-600'}`} />
                <span className="text-slate-700 font-medium">Favorites</span>
                {favorites.length > 0 && (
                  <span className="ml-auto bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                    {favorites.length}
                  </span>
                )}
              </Link>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="flex items-center gap-3 px-4 py-3 rounded-xl hover:bg-slate-50 w-full"
              >
                <Settings className="w-5 h-5 text-slate-600" />
                <span className="text-slate-700 font-medium">Settings</span>
              </button>
            </nav>
          </motion.div>
        </motion.div>
      )}
      
      {/* Settings Panel */}
      <SettingsPanel isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
