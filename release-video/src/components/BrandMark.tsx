import React from 'react';

interface BrandMarkProps {
  size?: number;
  drawProgress?: number; // 0 to 1 animates the ribbon strokes forging in
  glowIntensity?: number; // 0 to 1
  uid?: string;
}

/**
 * Exact FlowForge V2 geometric ribbon monogram from FlowForge.UI/wwwroot/favicon.svg
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 120,
  drawProgress = 1,
  glowIntensity = 0.6,
  uid = 'ff',
}) => {
  const clamped = Math.max(0, Math.min(1, drawProgress));
  // Approximate path lengths for stroke-dasharray animation
  const len1 = 760;
  const len2 = 620;
  const p1 = Math.min(1, clamped * 1.25);
  const p2 = Math.max(0, Math.min(1, (clamped - 0.2) * 1.25));

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      style={{
        display: 'block',
        filter:
          glowIntensity > 0
            ? `drop-shadow(0 14px 40px rgba(94, 106, 210, ${0.38 * glowIntensity})) drop-shadow(0 0 18px rgba(110, 122, 226, ${0.22 * glowIntensity}))`
            : undefined,
      }}
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor="#171c28" />
          <stop offset="55%" stopColor="#101318" />
          <stop offset="100%" stopColor="#0b0d10" />
        </linearGradient>
        <radialGradient id={`${uid}-sheen`} cx="45%" cy="18%" r="72%">
          <stop offset="0%" stopColor="#5e6ad2" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#5e6ad2" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}-rim`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5c678d" />
          <stop offset="50%" stopColor="#2c3347" />
          <stop offset="100%" stopColor="#1a1f2b" />
        </linearGradient>
        <linearGradient
          id={`${uid}-stroke`}
          gradientUnits="userSpaceOnUse"
          x1="130"
          y1="114"
          x2="392"
          y2="404"
        >
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="48%" stopColor="#c5cef8" />
          <stop offset="100%" stopColor="#6e7ae2" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="496" height="496" rx="116" fill={`url(#${uid}-bg)`} />
      <rect x="8" y="8" width="496" height="496" rx="116" fill={`url(#${uid}-sheen)`} />
      <rect
        x="11"
        y="11"
        width="490"
        height="490"
        rx="113"
        fill="none"
        stroke={`url(#${uid}-rim)`}
        strokeWidth="6"
      />
      <g
        fill="none"
        stroke={`url(#${uid}-stroke)`}
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M 130 178 L 194 114 L 392 114 L 328 178 L 216 178 L 130 264 Z"
          strokeDasharray={len1}
          strokeDashoffset={len1 * (1 - p1)}
        />
        <path
          d="M 130 264 L 130 336 L 198 404 L 198 276 L 236 238 L 336 238 L 280 294 L 248 294"
          strokeDasharray={len2}
          strokeDashoffset={len2 * (1 - p2)}
        />
      </g>
    </svg>
  );
};

export const StatusRing: React.FC<{
  status: 'Pending' | 'In_Progress' | 'Completed';
  size?: number;
}> = ({ status, size = 18 }) => {
  if (status === 'Completed') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" fill="#2da44e" />
        <polyline
          points="8.5 12.5 11 15 15.5 9.5"
          stroke="#0b0d10"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (status === 'In_Progress') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="#5e6ad2" strokeWidth="2" />
        <path d="M12 3a9 9 0 0 1 0 18z" fill="#5e6ad2" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="#8a93a2" strokeWidth="1.8" />
    </svg>
  );
};
