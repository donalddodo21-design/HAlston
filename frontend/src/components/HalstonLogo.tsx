import React from 'react';

interface HalstonLogoProps {
  variant?: 'dark' | 'light';
  height?: number;
  onClick?: () => void;
}

/**
 * Bespoke SVG recreation of the Halston signature monogram from HALSTON 2.pdf:
 * Sweeping calligraphic "H." mark completed cleanly by script "alston" (no second h).
 */
const HalstonLogo: React.FC<HalstonLogoProps> = ({
  variant = 'dark',
  height = 44,
  onClick,
}) => {
  const strokeColor = variant === 'light' ? 'var(--accent-text)' : 'var(--accent)';

  const svg = (
    <svg
      height={height}
      viewBox="0 0 170 92"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ display: 'block', overflow: 'visible' }}
    >
      <path
        d="M15 24 C24 10, 48 6, 54 14 C57 19, 44 43, 28 73 C25 79, 21 84, 18 85"
        stroke={strokeColor}
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 54 C38 45, 76 38, 108 16 C115 11, 118 11, 114 19 C103 40, 84 64, 67 84"
        stroke={strokeColor}
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="96" cy="76" r="3.4" fill={strokeColor} />
      <text
        x="97"
        y="50"
        fill={strokeColor}
        style={{
          fontFamily: 'var(--font-script)',
          fontSize: '29px',
          fontWeight: 400,
          letterSpacing: '0.4px',
        }}
      >
        alston
      </text>
    </svg>
  );

  if (!onClick) {
    return (
      <span aria-label="Halston" style={{ display: 'inline-flex', alignItems: 'center' }}>
        {svg}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Halston home"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        minHeight: '44px',
        padding: '2px 4px',
        background: 'none',
        border: 'none',
        cursor: 'pointer',
      }}
    >
      {svg}
    </button>
  );
};

export default HalstonLogo;
