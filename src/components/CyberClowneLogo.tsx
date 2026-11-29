import React from 'react';

interface CyberClowneLogoProps {
  size?: number;
  className?: string;
}

/**
 * Inverted Monochrome CYBER CLOWNE Emblem:
 * Pure black (#000000) circular background with crisp white (#FFFFFF) ring border
 * and stylized white circuit-skull vector illustration.
 */
export const CyberClowneLogo: React.FC<CyberClowneLogoProps> = ({
  size = 48,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      role="img"
      aria-label="Logo CYBER CLOWNE"
    >
      {/* Pure black circular backdrop with crisp white outer ring */}
      <circle cx="60" cy="60" r="57" fill="#000000" stroke="#FFFFFF" strokeWidth="3.5" />
      <circle cx="60" cy="60" r="51" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1" />

      {/* Outer circuit traces radiating inside ring */}
      <path
        d="M60 9V18M60 102V111M9 60H18M102 60H111M24 24L31 31M89 89L96 96M96 24L89 31M31 89L24 96"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
      <circle cx="24" cy="24" r="2.2" fill="#FFFFFF" />
      <circle cx="96" cy="24" r="2.2" fill="#FFFFFF" />
      <circle cx="24" cy="96" r="2.2" fill="#FFFFFF" />
      <circle cx="96" cy="96" r="2.2" fill="#FFFFFF" />

      {/* Skull Cranium Silhouette (pure white) */}
      <path
        d="M60 22C40.5 22 27 35.5 27 53.5C27 63.8 32 72.4 39 77.6V89.5C39 92.2 41.2 94.5 44 94.5H76C78.8 94.5 81 92.2 81 89.5V77.6C88 72.4 93 63.8 93 53.5C93 35.5 79.5 22 60 22Z"
        fill="#FFFFFF"
      />

      {/* Cranium PCB Circuit Traces (cutout black lines on white skull) */}
      <path
        d="M60 23V37M60 37L51 44M60 37L69 44M42 32L46 39V45M78 32L74 39V45"
        stroke="#000000"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="51" cy="44" r="2" fill="#000000" />
      <circle cx="69" cy="44" r="2" fill="#000000" />
      <circle cx="60" cy="30" r="2.1" fill="#000000" />

      {/* Cyber-Clowne Diamond Eye Sockets */}
      <path
        d="M36 53L46 47L54 55L45 63L36 53Z"
        fill="#000000"
      />
      <path
        d="M84 53L74 47L66 55L75 63L84 53Z"
        fill="#000000"
      />
      {/* Glowing white optical pupils */}
      <circle cx="45.5" cy="54.5" r="2.6" fill="#FFFFFF" />
      <circle cx="74.5" cy="54.5" r="2.6" fill="#FFFFFF" />

      {/* Sharp Clowne Cheek Circuit Marks */}
      <path
        d="M33 65L39 70M87 65L81 70"
        stroke="#000000"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Nasal Cavity */}
      <path d="M60 58L55.5 68H64.5L60 58Z" fill="#000000" />

      {/* Cybernetic Jaw / Grin Teeth Grid */}
      <rect x="44" y="76" width="32" height="12" rx="2.5" fill="#000000" />
      <path
        d="M50 76V88M56.5 76V88M63.5 76V88M70 76V88M44 82H76"
        stroke="#FFFFFF"
        strokeWidth="1.6"
      />
    </svg>
  );
};
