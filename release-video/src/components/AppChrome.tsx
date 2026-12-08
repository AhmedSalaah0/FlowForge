import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_FAMILY } from '../theme';
import { BrandMark } from './BrandMark';

/**
 * Exact FlowForge V2 50px sticky flat navbar
 */
export const FlowForgeNavbar: React.FC<{
  activeTab?: 'Projects' | 'Board';
  unreadCount?: number;
  notifHighlighted?: boolean;
  uid?: string;
}> = ({ activeTab = 'Projects', unreadCount = 2, notifHighlighted = false, uid = 'nav' }) => {
  return (
    <div
      style={{
        height: 54,
        background: COLORS.bgApp,
        borderBottom: `1px solid ${COLORS.borderHairline}`,
        padding: '0 22px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontFamily: FONT_FAMILY,
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 9,
            fontSize: 15,
            fontWeight: 600,
            letterSpacing: '-0.02em',
            color: COLORS.textPrimary,
          }}
        >
          <BrandMark size={28} glowIntensity={0.2} uid={uid} />
          <span>FlowForge</span>
        </div>

        <span style={{ width: 1, height: 18, background: COLORS.borderHairline }} />

        <div
          style={{
            fontSize: 13.5,
            fontWeight: 500,
            padding: '5px 10px',
            borderRadius: 6,
            background: activeTab === 'Projects' ? '#171b24' : 'transparent',
            color: activeTab === 'Projects' ? COLORS.textPrimary : COLORS.textSecondary,
          }}
        >
          Projects
        </div>
        {activeTab === 'Board' && (
          <div
            style={{
              fontSize: 13.5,
              fontWeight: 500,
              padding: '5px 10px',
              borderRadius: 6,
              background: '#171b24',
              color: COLORS.textPrimary,
            }}
          >
            Core Platform v2
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            position: 'relative',
            width: 34,
            height: 34,
            borderRadius: 7,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: notifHighlighted ? '#1c2130' : 'transparent',
            border: notifHighlighted
              ? `1px solid ${COLORS.accent}`
              : '1px solid transparent',
            color: notifHighlighted ? COLORS.textPrimary : COLORS.textSecondary,
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
          {unreadCount > 0 && (
            <span
              style={{
                position: 'absolute',
                top: 2,
                right: 2,
                minWidth: 16,
                height: 16,
                borderRadius: 999,
                background: COLORS.accent,
                color: '#fff',
                fontSize: 10,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '0 4px',
                boxShadow: '0 0 0 2px #0b0d10',
              }}
            >
              {unreadCount}
            </span>
          )}
        </div>

        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '4px 10px 4px 5px',
            borderRadius: 999,
            background: '#131720',
            border: `1px solid ${COLORS.borderCard}`,
            color: COLORS.textPrimary,
            fontSize: 12.5,
            fontWeight: 500,
          }}
        >
          <span
            style={{
              width: 24,
              height: 24,
              borderRadius: '50%',
              background: 'rgba(94, 106, 210, 0.22)',
              color: '#c5cef8',
              fontSize: 11,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            AS
          </span>
          <span>Ahmed</span>
        </div>
      </div>
    </div>
  );
};

/**
 * Sleek dark hardware/window frame wrapping FlowForge UI scenes
 */
export const AppWindowFrame: React.FC<{
  children: React.ReactNode;
  url?: string;
  width?: number;
  height?: number;
  style?: React.CSSProperties;
}> = ({
  children,
  url = 'flowforge.runasp.net/Projects',
  width = 1480,
  height = 780,
  style,
}) => {
  return (
    <div
      style={{
        width,
        height,
        borderRadius: 16,
        overflow: 'hidden',
        background: COLORS.bgApp,
        border: '1px solid rgba(110, 122, 226, 0.22)',
        boxShadow:
          '0 45px 110px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255,255,255,0.04) inset, 0 0 80px rgba(94, 106, 210, 0.14)',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        fontFamily: FONT_FAMILY,
        ...style,
      }}
    >
      {/* Minimal browser titlebar */}
      <div
        style={{
          height: 36,
          background: '#080a0d',
          borderBottom: `1px solid ${COLORS.borderHairline}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 14px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', gap: 7 }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#262b36' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#262b36' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#262b36' }} />
        </div>
        <div
          style={{
            fontSize: 11.5,
            color: COLORS.textMuted,
            background: '#101318',
            border: `1px solid ${COLORS.borderHairline}`,
            borderRadius: 6,
            padding: '3px 16px',
            letterSpacing: '0.01em',
          }}
        >
          {url}
        </div>
        <div style={{ width: 44 }} />
      </div>

      {/* App Viewport */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
        {children}
      </div>
    </div>
  );
};

/**
 * Animated crisp pointer cursor with click ripple ring
 */
export const AnimatedCursor: React.FC<{
  x: number;
  y: number;
  clicking?: boolean;
  clickProgress?: number; // 0 to 1 right after click
  opacity?: number;
}> = ({ x, y, clicking = false, clickProgress = 0, opacity = 1 }) => {
  const scale = clicking ? 0.88 : 1;
  const rippleScale = interpolate(clickProgress, [0, 1], [0.2, 2.2], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const rippleOpacity = interpolate(clickProgress, [0, 0.15, 1], [0, 0.7, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        zIndex: 999,
        pointerEvents: 'none',
        opacity,
        transform: `translate(-2px, -2px) scale(${scale})`,
        transformOrigin: 'top left',
      }}
    >
      {clickProgress > 0 && clickProgress < 1 && (
        <div
          style={{
            position: 'absolute',
            left: -14,
            top: -14,
            width: 32,
            height: 32,
            borderRadius: '50%',
            border: `2px solid ${COLORS.accentHover}`,
            background: 'rgba(94, 106, 210, 0.18)',
            transform: `scale(${rippleScale})`,
            opacity: rippleOpacity,
          }}
        />
      )}
      <svg
        width="28"
        height="32"
        viewBox="0 0 24 28"
        fill="none"
        style={{ filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.65))' }}
      >
        <path
          d="M3 2L3 22L8.4 16.9L12.6 25L15.8 23.4L11.6 15.3L18.5 15.3L3 2Z"
          fill="#ffffff"
          stroke="#0b0d10"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

/**
 * Kinetic Minimalist Eyebrow + Headline reveal (Linear/Apple keynote style)
 */
export const KineticBanner: React.FC<{
  eyebrow: string;
  title: string;
  subtitle?: string;
  delay?: number;
  align?: 'center' | 'left';
}> = ({ eyebrow, title, subtitle, delay = 0, align = 'center' }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: { damping: 18, stiffness: 120, mass: 0.9 },
  });

  const y = interpolate(enter, [0, 1], [22, 0]);
  const opacity = interpolate(enter, [0, 0.65], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: align === 'center' ? 'center' : 'flex-start',
        textAlign: align,
        transform: `translateY(${y}px)`,
        opacity,
        fontFamily: FONT_FAMILY,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 7,
          padding: '5px 13px',
          borderRadius: 999,
          background: 'rgba(94, 106, 210, 0.14)',
          border: '1px solid rgba(94, 106, 210, 0.36)',
          color: '#b8c2ff',
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          marginBottom: 12,
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: COLORS.accentHover,
            boxShadow: `0 0 10px ${COLORS.accentHover}`,
          }}
        />
        {eyebrow}
      </div>

      <div
        style={{
          fontSize: 54,
          fontWeight: 700,
          letterSpacing: '-0.035em',
          lineHeight: 1.08,
          background: 'linear-gradient(180deg, #ffffff 10%, #c5cef8 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}
      >
        {title}
      </div>

      {subtitle && (
        <div
          style={{
            marginTop: 8,
            fontSize: 21,
            fontWeight: 400,
            color: COLORS.textSecondary,
            letterSpacing: '-0.01em',
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};

/**
 * Ambient Obsidian Studio Backdrop with soft indigo radial light & fine grid
 */
export const ObsidianStage: React.FC<{
  children: React.ReactNode;
  glowX?: string;
  glowY?: string;
  glowOpacity?: number;
}> = ({ children, glowX = '50%', glowY = '35%', glowOpacity = 0.24 }) => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        backgroundColor: COLORS.bgApp,
        position: 'relative',
        overflow: 'hidden',
        fontFamily: FONT_FAMILY,
        color: COLORS.textPrimary,
      }}
    >
      {/* Radial indigo ambient glow */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(ellipse 68% 54% at ${glowX} ${glowY}, rgba(94, 106, 210, ${glowOpacity}) 0%, rgba(16, 19, 24, 0.35) 52%, rgba(11, 13, 16, 0) 100%)`,
          pointerEvents: 'none',
        }}
      />
      {/* Hairline subtle grid */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'linear-gradient(rgba(94, 106, 210, 0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(94, 106, 210, 0.045) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(ellipse 75% 65% at 50% 45%, black 15%, transparent 80%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 75% 65% at 50% 45%, black 15%, transparent 80%)',
          pointerEvents: 'none',
        }}
      />
      {children}
    </div>
  );
};
