/**
 * MyCareLocator logo (mycarelocator.com): teal tile with a map pin,
 * "My" + bold "CareLocator" wordmark, "UK" beneath.
 */
interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  /** Hide the wordmark and show the tile only */
  iconOnly?: boolean;
  /** Light text for dark backgrounds */
  inverted?: boolean;
}

const SIZES = {
  sm: { tile: 'w-8 h-8 rounded-lg', pin: 'w-[18px] h-[18px]', name: 'text-base', sub: 'text-[10px]' },
  md: { tile: 'w-10 h-10 rounded-xl', pin: 'w-[22px] h-[22px]', name: 'text-lg', sub: 'text-xs' },
  lg: { tile: 'w-12 h-12 rounded-xl', pin: 'w-[26px] h-[26px]', name: 'text-2xl', sub: 'text-sm' },
};

export function LogoMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21.5s-7-6.6-7-12a7 7 0 0 1 14 0c0 5.4-7 12-7 12z" />
      <circle cx="12" cy="9.5" r="2.6" />
    </svg>
  );
}

export default function Logo({ size = 'md', iconOnly = false, inverted = false }: LogoProps) {
  const s = SIZES[size];
  return (
    <span className="inline-flex items-center gap-2.5" aria-label="MyCareLocator UK">
      <span className={`${s.tile} bg-brand flex items-center justify-center shadow-md shadow-brand/25 shrink-0`}>
        <LogoMark className={`${s.pin} text-white`} />
      </span>
      {!iconOnly && (
        <span className="flex flex-col leading-none">
          <span className={`${s.name} tracking-tight ${inverted ? 'text-white' : 'text-brand-dark'}`}>
            <span className={`font-medium ${inverted ? 'text-brand-light' : 'text-brand'}`}>My</span>
            <span className="font-bold">CareLocator</span>
          </span>
          <span className={`${s.sub} font-semibold mt-0.5 ${inverted ? 'text-brand-light' : 'text-brand'}`}>UK</span>
        </span>
      )}
    </span>
  );
}
