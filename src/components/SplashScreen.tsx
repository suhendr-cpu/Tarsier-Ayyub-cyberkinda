import React, { useEffect } from 'react';
import { CyberClowneLogo } from './CyberClowneLogo';

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  useEffect(() => {
    const timer = window.setTimeout(onFinish, 900);
    return () => window.clearTimeout(timer);
  }, [onFinish]);

  return (
    <div
      onClick={onFinish}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#050505] text-white select-none cursor-pointer px-6"
    >
      <div className="flex flex-col items-center gap-6 animate-fade-in">
        <div className="relative">
          <CyberClowneLogo size={112} />
        </div>
        <div className="text-center space-y-2">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[0.22em] text-white">
            CYBER CLOWNE
          </h1>
          <p className="text-xs sm:text-sm text-neutral-400 tracking-wide">
            Oleh AYYUB KENDA PRATAMA · CYBER CLOWNE SKULL · TARSIER DECK
          </p>
        </div>
        <div className="w-44 h-0.5 bg-neutral-900 overflow-hidden rounded-full mt-2">
          <div className="h-full bg-white animate-[pulse_0.9s_ease-in-out_infinite] w-full origin-left" />
        </div>
      </div>
    </div>
  );
};
