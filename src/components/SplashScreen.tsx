import React, { useEffect, useState } from 'react';
import { Logo } from './Logo';

export const SplashScreen: React.FC = () => {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 600);
    const hideTimer = setTimeout(() => setVisible(false), 950);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-950 text-white transition-opacity duration-350 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center text-center space-y-4 px-6">
        <div className="p-4 rounded-3xl bg-white shadow-2xl border-4 border-amber-400">
          <Logo size="lg" />
        </div>
        <div className="space-y-1">
          <p className="text-xs sm:text-sm font-bold tracking-widest uppercase text-amber-300">
            Play Group to Class 8
          </p>
          <p className="text-xs text-blue-200">
            Hemra Chauk, Begusarai, Bihar • Founder: Aryan Raj (Sonu)
          </p>
        </div>
        <div className="w-32 h-1 bg-white/20 rounded-full overflow-hidden mt-2">
          <div className="h-full w-2/3 bg-amber-400 rounded-full animate-pulse" />
        </div>
      </div>
    </div>
  );
};
