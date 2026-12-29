import React from 'react';

export const SOLVEE_LOGO_URL =
  '/assets/aistudio/657598141_18068192345329923_5030073759804539373_n_d2ccba4f.jpg';

interface BullScopeLogoProps {
  brandName?: string;
  collapsed?: boolean;
  subtitle?: string;
  size?: 'sm' | 'md';
  onClick?: () => void;
}

const IMG_BLEND_FILTER =
  'brightness-[1.08] contrast-[1.35] dark:grayscale dark:invert dark:brightness-[1.15] dark:contrast-[1.6]';

export const BullScopeLogo: React.FC<BullScopeLogoProps> = ({
  brandName = 'Solvee',
  collapsed = false,
  subtitle = 'QUANT TERMINAL',
  size = 'md',
  onClick,
}) => {
  const resolvedBrand =
    brandName && !/bullscope/i.test(brandName.trim()) ? brandName.trim() : 'Solvee';
  const showWordmarkImage = resolvedBrand.toLowerCase() === 'solvee';

  const iconBoxSize = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const wordmarkBoxSize = size === 'sm' ? 'h-6 w-[84px]' : 'h-7 w-[96px]';

  // Transparent blend wrapper: zero white box/border; mix-blend knocks out pure white (light) or pure black after invert (dark)
  const collapsedMark = (
    <div
      className={`${iconBoxSize} relative shrink-0 overflow-hidden bg-transparent mix-blend-multiply dark:mix-blend-screen`}
      title={resolvedBrand}
    >
      <img
        src={SOLVEE_LOGO_URL}
        alt={resolvedBrand}
        className={`absolute left-1/2 top-1/2 w-[500%] max-w-none h-auto -translate-x-[35.5%] -translate-y-[51%] select-none pointer-events-none ${IMG_BLEND_FILTER}`}
      />
    </div>
  );

  const expandedLogo = showWordmarkImage ? (
    <div className="flex flex-col items-start min-w-0 leading-none gap-0.5">
      <div
        className={`${wordmarkBoxSize} relative shrink-0 overflow-hidden bg-transparent mix-blend-multiply dark:mix-blend-screen`}
      >
        <img
          src={SOLVEE_LOGO_URL}
          alt={resolvedBrand}
          className={`absolute left-1/2 top-1/2 w-[212%] max-w-none h-auto -translate-x-[49.7%] -translate-y-[51%] select-none pointer-events-none ${IMG_BLEND_FILTER}`}
        />
      </div>
      {subtitle && (
        <div className="text-[8.5px] font-mono font-semibold tracking-[0.2em] text-slate-500 dark:text-slate-400 uppercase pl-0.5 truncate max-w-[140px]">
          {subtitle}
        </div>
      )}
    </div>
  ) : (
    <div className="flex items-center gap-2 min-w-0">
      {collapsedMark}
      <div className="min-w-0 text-left leading-none">
        <div className="flex items-center gap-1.5">
          <span className="text-[15px] font-extrabold tracking-tight text-slate-900 dark:text-white font-display truncate">
            {resolvedBrand}
          </span>
          <span
            className="w-1.5 h-1.5 rounded-full shrink-0"
            style={{ backgroundColor: 'var(--bs-accent, #10b981)' }}
          />
        </div>
        {subtitle && (
          <div className="text-[9px] font-mono font-semibold tracking-[0.2em] text-slate-500 dark:text-slate-400 uppercase mt-0.5 truncate">
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );

  const inner = collapsed ? collapsedMark : expandedLogo;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="group flex items-center min-w-0 text-left rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition-opacity hover:opacity-85 cursor-pointer"
        title={resolvedBrand}
      >
        {inner}
      </button>
    );
  }

  return inner;
};

export const SolveeLogo = BullScopeLogo;
