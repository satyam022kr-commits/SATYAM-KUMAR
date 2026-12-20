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
        return { w: 36, h: 36, text: 'text-sm', sub: 'text-[9px]' };
      case 'lg':
        return { w: 60, h: 60, text: 'text-xl', sub: 'text-xs' };
      case 'xl':
        return { w: 80, h: 80, text: 'text-2xl', sub: 'text-sm' };
      default:
        return { w: 46, h: 46, text: 'text-base', sub: 'text-[11px]' };
    }
  };

  const dims = getDims();

  return (
    <div className="flex items-center gap-3">
      {/* SVG Crest with School Name centered inside the emblem */}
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
            d="M50 11 L81 23 C81 55 50 83 50 86 C50 83 19 55 19 23 Z"
            fill="#1e3a8a"
          />

          {/* Star of Excellence & Torch Flame (Top) */}
          <circle cx="50" cy="16" r="1.8" fill="#ffffff" />
          <path
            d="M50 18 C47.5 22 46 24 48.5 26.5 C51 28 52.5 25.5 52.5 24 C54 25.5 54 27.5 51.5 29 C49 30.5 45 27.5 50 18 Z"
            fill="#f59e0b"
          />

          {/* Open Book of Knowledge */}
          <path
            d="M36 32 C41 29.8 47 29.8 50 31.3 C53 29.8 59 29.8 64 32 L64 37.5 C59 35.3 53 35.3 50 36.8 C47 35.3 41 35.3 36 37.5 Z"
            fill="#ffffff"
          />
          <line x1="50" y1="31.3" x2="50" y2="37.5" stroke="#0f2b5c" strokeWidth="1.2" />

          {/* Center Emblem Ribbon with School Name */}
          <rect
            x="9"
            y="40"
            width="82"
            height="21"
            rx="4"
            fill="#0a1f44"
            stroke="#fbbf24"
            strokeWidth="1.6"
          />
          <text
            x="50"
            y="49"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="7.4"
            fontWeight="800"
            letterSpacing="0.55"
            style={{ fontFamily: "'Cinzel', Georgia, serif" }}
          >
            STEPPING STONE
          </text>
          <text
            x="50"
            y="57.5"
            textAnchor="middle"
            fill="#fbbf24"
            fontSize="6.8"
            fontWeight="800"
            letterSpacing="1.35"
            style={{ fontFamily: "'Cinzel', Georgia, serif" }}
          >
            ACADEMY
          </text>

          {/* Stepping Stones Pattern (Lower Crest) */}
          <rect x="38" y="65" width="24" height="4" rx="1.8" fill="#fef08a" />
          <rect x="34" y="71" width="32" height="4" rx="1.8" fill="#fbbf24" />
          <rect x="41" y="77" width="18" height="3.5" rx="1.5" fill="#f59e0b" />
        </svg>
      </div>

      <div>
        <div
          className={`font-extrabold tracking-wide leading-none ${
            lightMode ? 'text-white' : 'text-slate-900'
          } ${dims.text}`}
          style={{ fontFamily: "'Cinzel', Georgia, serif" }}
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
