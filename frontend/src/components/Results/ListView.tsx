import { motion } from 'framer-motion';
import { Facility } from '../../types/facility';
import FacilityCard from './FacilityCard';

interface ListViewProps {
  facilities: Facility[];
  isLoading: boolean;
}

// Skeleton loader for cards
function CardSkeleton() {
  return (
    <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-100">
      <div className="flex gap-3 sm:gap-4">
        <div className="w-12 h-12 sm:w-14 sm:h-14 bg-slate-200 rounded-xl skeleton" />
        <div className="flex-1 space-y-3">
          <div className="h-5 bg-slate-200 rounded-lg w-3/4 skeleton" />
          <div className="h-4 bg-slate-200 rounded w-1/3 skeleton" />
          <div className="flex gap-2">
            <div className="h-6 bg-slate-200 rounded-full w-16 skeleton" />
            <div className="h-6 bg-slate-200 rounded-full w-20 skeleton" />
          </div>
          <div className="h-4 bg-slate-200 rounded w-2/3 skeleton" />
        </div>
      </div>
      <div className="flex gap-2 mt-4 pt-4 border-t border-slate-100">
        <div className="h-10 bg-slate-200 rounded-xl flex-1 skeleton" />
        <div className="h-10 bg-slate-200 rounded-xl flex-1 skeleton" />
      </div>
    </div>
  );
}

export default function ListView({ facilities, isLoading }: ListViewProps) {
  // Loading state
  if (isLoading && facilities.length === 0) {
    return (
      <div className="p-4 sm:p-6 space-y-4 max-w-3xl mx-auto">
        {[1, 2, 3, 4].map((i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    );
  }

  // Empty state
  if (!isLoading && facilities.length === 0) {
    return (
      <div className="p-6 sm:p-8 text-center max-w-md mx-auto">
        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <span className="text-3xl">🔍</span>
        </div>
        <h3 className="text-lg font-semibold text-slate-800 mb-2">No results found</h3>
        <p className="text-sm text-slate-500">
          Try adjusting your search or filters to find what you're looking for.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto pb-24">
      <motion.div
        initial="hidden"
        animate="visible"
        variants={{
          visible: {
            transition: {
              staggerChildren: 0.05,
            },
          },
        }}
        className="space-y-3 sm:space-y-4"
      >
        {facilities.map((facility) => (
          <motion.div
            key={facility.id}
            variants={{
              hidden: { opacity: 0, y: 20 },
              visible: { 
                opacity: 1, 
                y: 0,
                transition: {
                  type: 'spring',
                  stiffness: 100,
                  damping: 15,
                }
              },
            }}
          >
            <FacilityCard facility={facility} />
          </motion.div>
        ))}
      </motion.div>

      {/* Loading more indicator */}
      {isLoading && facilities.length > 0 && (
        <div className="mt-6 text-center">
          <div className="inline-flex items-center gap-2 text-sm text-slate-500">
            <div className="w-4 h-4 border-2 border-nhs-blue border-t-transparent rounded-full animate-spin" />
            Loading more...
          </div>
        </div>
      )}

      {/* End of results */}
      {!isLoading && facilities.length > 0 && (
        <div className="mt-8 text-center">
          <p className="text-sm text-slate-400">
            Showing {facilities.length} {facilities.length === 1 ? 'facility' : 'facilities'}
          </p>
        </div>
      )}
    </div>
  );
}
