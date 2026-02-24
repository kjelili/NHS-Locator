import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, Trash2, Download, ChevronRight } from 'lucide-react';
import { useFavorites } from '../../hooks/useFavorites';
import { FACILITY_TYPES, FacilityType } from '../../types/facility';
import Header from '../common/Header';

export default function FavoritesPage() {
  const { favorites, removeFavorite, exportFavorites } = useFavorites();

  return (
    <div className="min-h-screen bg-slate-50">
      <Header showBack title="Favorites" />

      <main className="max-w-3xl mx-auto p-4">
        {favorites.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-16"
          >
            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <Heart className="w-10 h-10 text-slate-300" />
            </div>
            <h2 className="text-xl font-semibold text-slate-800 mb-2">
              No favorites yet
            </h2>
            <p className="text-slate-500 mb-6">
              Save your preferred healthcare facilities for quick access
            </p>
            <Link
              to="/"
              className="btn-primary inline-flex items-center gap-2"
            >
              Find Facilities
              <ChevronRight className="w-4 h-4" />
            </Link>
          </motion.div>
        ) : (
          <>
            {/* Header Actions */}
            <div className="flex items-center justify-between mb-6">
              <p className="text-slate-600">
                {favorites.length} {favorites.length === 1 ? 'facility' : 'facilities'} saved
              </p>
              <button
                onClick={exportFavorites}
                className="flex items-center gap-2 text-sm text-nhs-blue hover:underline"
              >
                <Download className="w-4 h-4" />
                Export
              </button>
            </div>

            {/* Favorites List */}
            <motion.div
              initial="hidden"
              animate="visible"
              variants={{
                visible: { transition: { staggerChildren: 0.05 } },
              }}
              className="space-y-3"
            >
              {favorites.map((favorite) => {
                const typeInfo = FACILITY_TYPES[favorite.facilityType as FacilityType] || {
                  icon: '🏥',
                  label: 'Healthcare',
                  color: '#005EB8',
                };

                return (
                  <motion.div
                    key={favorite.facilityId}
                    variants={{
                      hidden: { opacity: 0, y: 20 },
                      visible: { opacity: 1, y: 0 },
                    }}
                    className="card p-4"
                  >
                    <div className="flex items-center gap-4">
                      <div 
                        className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl shrink-0"
                        style={{ backgroundColor: `${typeInfo.color}15` }}
                      >
                        {typeInfo.icon}
                      </div>

                      <Link 
                        to={`/facility/${favorite.facilityId}`}
                        className="flex-1 min-w-0"
                      >
                        <h3 className="font-semibold text-slate-800 truncate hover:text-nhs-blue">
                          {favorite.facilityName}
                        </h3>
                        <p className="text-sm text-slate-500">{typeInfo.label}</p>
                      </Link>

                      <button
                        onClick={() => removeFavorite(favorite.facilityId)}
                        className="p-2 text-slate-400 hover:text-red-500 
                                 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-400 mt-3">
                      Added {new Date(favorite.addedAt).toLocaleDateString()}
                    </p>
                  </motion.div>
                );
              })}
            </motion.div>
          </>
        )}
      </main>
    </div>
  );
}
