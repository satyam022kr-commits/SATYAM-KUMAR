import React from 'react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSubtitle?: boolean;
  lightMode?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ size = 'md', showSubtitle = true, lightMode = false }) => {
  const getDims = () => {
    switch (size) {
      case 'sm':
        return { w: 32, h: 32, text: 'text-sm', sub: 'text-[9px]' };
      case 'lg':
        return { w: 56, h: 56, text: 'text-xl', sub: 'text-xs' };
      case 'xl':
        return { w: 72, h: 72, text: 'text-2xl', sub: 'text-sm' };
      default:
        return { w: 42, h: 42, text: 'text-base', sub: 'text-[11px]' };
    }
  };

  const dims = getDims();

  return (
    <div className="flex items-center gap-3">
      {/* SVG Crest */}
      <div className="relative shrink-0 flex items-center justify-center">
        <svg
          width={dims.w}
          height={dims.h}
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-sm transition-transform hover:scale-105"
        >
          {/* Shield Outline */}
          <path
            d="M50 5 L88 20 C88 58 50 92 50 95 C50 92 12 58 12 20 Z"
            fill="#0f2b5c"
            stroke="#d97706"
            strokeWidth="3.5"
          />

          {/* Inner Accent Crest */}
          <path
            d="M50 12 L80 24 C80 54 50 82 50 85 C50 82 20 54 20 24 Z"
            fill="#1e3a8a"
          />

          {/* Stepping Stones Pattern (Rising Steps) */}
          <rect x="32" y="62" width="36" height="5" rx="2" fill="#f59e0b" />
          <rect x="38" y="53" width="24" height="5" rx="2" fill="#fbbf24" />
          <rect x="44" y="44" width="12" height="5" rx="2" fill="#fef08a" />

          {/* Open Book of Knowledge */}
          <path
            d="M32 36 C38 33 46 33 50 35 C54 33 62 33 68 36 L68 44 C62 41 54 41 50 43 C46 41 38 41 32 44 Z"
            fill="#ffffff"
          />
          <line x1="50" y1="35" x2="50" y2="44" stroke="#0f2b5c" strokeWidth="1.5" />

          {/* Torch Flame (Top) */}
          <path
            d="M50 20 C47 25 45 27 48 30 C51 32 53 29 53 27 C55 29 55 31 52 33 C49 35 44 31 50 20 Z"
            fill="#f59e0b"
          />
          {/* Star of Excellence */}
          <circle cx="50" cy="18" r="2" fill="#ffffff" />
        </svg>
      </div>

      <div>
        <div
          className={`font-extrabold tracking-tight leading-none ${
            lightMode ? 'text-white' : 'text-slate-900'
          } ${dims.text}`}
        >
          STEPPING STONE ACADEMY
        </div>
        {showSubtitle && (
          <div
            className={`font-medium tracking-wide flex items-center gap-1.5 mt-1 ${
              lightMode ? 'text-blue-200' : 'text-blue-700'
            } ${dims.sub}`}
          >
            <span>Begusarai, Bihar</span>
            <span className="opacity-60">•</span>
            <span className="font-semibold">Aryan Raj (Sonu)</span>
          </div>
        )}
      </div>
    </div>
  );
};
