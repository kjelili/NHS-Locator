/**
 * MyCareLocator logo (mycarelocator.com): teal tile with a monogram pin (an "m" inside a map pin),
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
  sm: { tile: 'w-8 h-8 rounded-lg', pin: 'w-[24px] h-[24px]', name: 'text-base', sub: 'text-[10px]' },
  md: { tile: 'w-10 h-10 rounded-xl', pin: 'w-[30px] h-[30px]', name: 'text-lg', sub: 'text-xs' },
  lg: { tile: 'w-12 h-12 rounded-xl', pin: 'w-[36px] h-[36px]', name: 'text-2xl', sub: 'text-sm' },
};

/** Monogram pin: a white map pin carrying a lowercase "m" for "My". */
export function LogoMark({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="16 14 78 84" className={className} aria-hidden="true">
      <path d="M55 92C40 76 28 62 28 46a27 27 0 0 1 54 0c0 16-12 30-27 46z" fill="#FFFFFF" />
      <path
        d="M42 57V44m0 3q0-9 6.5-9T55 47v10m0-10q0-9 6.5-9T68 47v10"
        fill="none" stroke="#0E7C6B" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo({ size = 'md', iconOnly = false, inverted = false }: LogoProps) {
  const s = SIZES[size];
  return (
    <span className="inline-flex items-center gap-2.5" aria-label="MyCareLocator UK">
      <span className={`${s.tile} bg-brand flex items-center justify-center shadow-md shadow-brand/25 shrink-0`}>
        <LogoMark className={s.pin} />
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
