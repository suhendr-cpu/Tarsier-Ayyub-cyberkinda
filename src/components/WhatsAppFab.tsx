import React, { useState } from 'react';
import type { PublicSettings } from '../types';

interface WhatsAppFabProps {
  settings: PublicSettings;
}

export const WhatsAppFab: React.FC<WhatsAppFabProps> = ({ settings }) => {
  const [hovered, setHovered] = useState(false);

  const cleanNumber = (settings.whatsappNumber || '6285776540859').replace(/\D/g, '');
  const message = encodeURIComponent(
    settings.whatsappMessage ||
      'Halo Customer Service CYBER CLOWNE, saya membutuhkan bantuan.'
  );
  const waUrl = `https://wa.me/${cleanNumber}?text=${message}`;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 flex items-center gap-2.5">
      <div
        className={`pointer-events-none transition-all duration-150 ${
          hovered ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-2'
        }`}
      >
        <span className="inline-block whitespace-nowrap rounded-lg border border-neutral-700 bg-[#0d0d0d] px-3 py-1.5 text-xs font-medium text-white shadow-lg">
          Customer Service CYBER CLOWNE
        </span>
      </div>

      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Customer Service CYBER CLOWNE"
        title="Customer Service CYBER CLOWNE"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        onTouchStart={() => setHovered(true)}
        className="flex h-13 w-13 min-h-[48px] min-w-[48px] items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-black/60 ring-2 ring-white/15 transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        {/* Official WhatsApp SVG Mark */}
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.766.469 3.484 1.344 5l-1.406 5.156 5.281-1.375c1.469.797 3.109 1.219 4.75 1.219 5.516 0 9.969-4.453 9.969-9.969S17.547 2 12.031 2zm5.813 14.125c-.25.703-1.438 1.344-2 1.422-.516.078-1.188.109-1.906-.125-.438-.141-1-.328-1.734-.641-3.047-1.313-5.031-4.391-5.188-4.594-.156-.203-1.234-1.641-1.234-3.125 0-1.484.781-2.219 1.063-2.516.281-.297.609-.375.813-.375.203 0 .406.016.578.016.188 0 .438-.078.688.516.25.609.859 2.094.938 2.25.078.156.125.344.031.547-.094.203-.141.328-.281.5-.141.172-.297.375-.422.5-.141.141-.297.297-.125.594.172.297.766 1.266 1.641 2.047 1.125 1 2.078 1.313 2.375 1.469.297.156.469.125.641-.078.172-.203.75-.875.953-1.172.203-.297.406-.25.672-.156.266.094 1.719.813 2.016.953.297.141.484.219.563.344.078.125.078.734-.172 1.438z" />
        </svg>
      </a>
    </div>
  );
};
