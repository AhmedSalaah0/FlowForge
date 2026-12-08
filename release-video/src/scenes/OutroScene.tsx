import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONT_FAMILY, MONO_FAMILY } from '../theme';
import { BrandMark } from '../components/BrandMark';

const ROW_1_FEATURES = [
  { label: 'New Home Experience', color: '#7c87eb' },
  { label: 'Dark Slate Design', color: '#6e7ae2' },
  { label: 'Focused Task Boards', color: '#9aa4f5' },
  { label: 'Real-Time Team Sync', color: '#2da44e' },
];

const ROW_2_FEATURES = [
  { label: 'Bring Your Own AI', color: '#2da44e' },
  { label: 'Live Model Picker', color: '#7c87eb' },
  { label: 'Live AI Reasoning', color: '#9aa4f5' },
  { label: 'Preview & Apply', color: '#d99b26' },
];

const AMBIENT_MOTES = Array.from({ length: 20 }, (_, i) => {
  const x = 140 + ((i * 97) % 1640);
  const y = 120 + ((i * 173) % 820);
  const size = 2 + (i % 3) * 1.2;
  const color = i % 4 === 0 ? '#7ee787' : '#9aa4f5';
  return { x, y, size, color };
});

/**
 * Scene 8: Bespoke 60fps Obsidian Studio Outro & Full V2 CTA (1:06 – 1:14, 480 frames)
 * Clean visual bookend to IntroScene — architectural obsidian grid, volumetric indigo/emerald
 * aurora rays, specular BrandMark + kinetic wordmark, glowing live URL CTA, and full V2 feature strip.
 */
export const OutroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 24], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [428, 480], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Immediate confident brand reveal (no dead frames)
  const markSpring = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: { damping: 18, stiffness: 92, mass: 0.95 },
  });
  const markDraw = interpolate(frame, [14, 78], [0.25, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const markSheen = interpolate(frame, [82, 140], [-120, 260], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const titleSpring = spring({
    frame: Math.max(0, frame - 42),
    fps,
    config: { damping: 19, stiffness: 100 },
  });
  const titleTracking = interpolate(titleSpring, [0, 1], [0.025, -0.04]);

  const taglineSpring = spring({
    frame: Math.max(0, frame - 78),
    fps,
    config: { damping: 20, stiffness: 108 },
  });

  const ctaSpring = spring({
    frame: Math.max(0, frame - 122),
    fps,
    config: { damping: 18, stiffness: 105 },
  });
  const ctaShimmer = interpolate(frame, [205, 290], [-40, 140], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  const footerOpacity = interpolate(frame, [215, 250], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const glowPulse = 0.74 + 0.24 * Math.sin(frame / 18);
  const ringExpand = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 22, stiffness: 62 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgApp,
        opacity: fadeIn * fadeOut,
        overflow: 'hidden',
        fontFamily: FONT_FAMILY,
      }}
    >
      {/* Volumetric Obsidian Aurora Backdrop */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 64% 52% at 50% 34%, rgba(94, 106, 210, ${0.26 * glowPulse}) 0%, rgba(16, 19, 28, 0.4) 50%, rgba(11, 13, 16, 0) 80%)`,
          pointerEvents: 'none',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 46% 34% at 68% 72%, rgba(45, 164, 78, 0.1) 0%, rgba(11, 13, 16, 0) 70%)',
          pointerEvents: 'none',
        }}
      />

      {/* Precision Architectural Grid */}
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(110, 122, 226, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(110, 122, 226, 0.05) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 74% 66% at 50% 45%, black 15%, transparent 82%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 74% 66% at 50% 45%, black 15%, transparent 82%)',
          pointerEvents: 'none',
        }}
      />

      {/* Concentric Subtle Orbital Rings Centered Behind BrandMark */}
      <svg
        width="900"
        height="900"
        viewBox="0 0 900 900"
        style={{
          position: 'absolute',
          left: 510,
          top: -90,
          opacity: 0.42 * ringExpand,
          transform: `scale(${interpolate(ringExpand, [0, 1], [0.84, 1])})`,
          pointerEvents: 'none',
        }}
      >
        <circle
          cx="450"
          cy="450"
          r="210"
          fill="none"
          stroke="rgba(110, 122, 226, 0.22)"
          strokeWidth="1"
        />
        <circle
          cx="450"
          cy="450"
          r="315"
          fill="none"
          stroke="rgba(110, 122, 226, 0.14)"
          strokeWidth="1"
          strokeDasharray="6 12"
          transform={`rotate(${frame * 0.14} 450 450)`}
        />
        <circle
          cx="450"
          cy="450"
          r="418"
          fill="none"
          stroke="rgba(45, 164, 78, 0.1)"
          strokeWidth="1"
          strokeDasharray="14 18"
          transform={`rotate(${-frame * 0.1} 450 450)`}
        />
      </svg>

      {/* Subtle Floating Dust Motes */}
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        {AMBIENT_MOTES.map((m, idx) => (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: m.x,
              top: m.y - frame * 0.08 * (1 + (idx % 3) * 0.35),
              width: m.size,
              height: m.size,
              borderRadius: '50%',
              background: m.color,
              boxShadow: `0 0 8px ${m.color}`,
              opacity: 0.18 + 0.16 * Math.sin(frame / 18 + idx),
            }}
          />
        ))}
      </AbsoluteFill>

      {/* Main Centered Brand Lockup, Live CTA & Full V2 Feature Grid */}
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '0 80px',
        }}
      >
        {/* Forged Emblem */}
        <div
          style={{
            position: 'relative',
            borderRadius: 34,
            overflow: 'hidden',
            opacity: markSpring,
            transform: `translateY(${interpolate(markSpring, [0, 1], [28, 0])}px) scale(${interpolate(markSpring, [0, 1], [0.88, 1])})`,
          }}
        >
          <BrandMark
            size={134}
            drawProgress={markDraw}
            glowIntensity={glowPulse}
            uid="outro-v2-logo"
          />
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(118deg, transparent ${markSheen - 32}%, rgba(255,255,255,0.28) ${markSheen}%, transparent ${markSheen + 32}%)`,
              mixBlendMode: 'screen',
              pointerEvents: 'none',
            }}
          />
        </div>

        {/* FlowForge V2 Wordmark */}
        <div
          style={{
            marginTop: 28,
            display: 'flex',
            alignItems: 'center',
            gap: 18,
            opacity: titleSpring,
            transform: `translateY(${interpolate(titleSpring, [0, 1], [26, 0])}px)`,
          }}
        >
          <span
            style={{
              fontSize: 84,
              fontWeight: 700,
              letterSpacing: `${titleTracking}em`,
              lineHeight: 1,
              background: 'linear-gradient(180deg, #ffffff 14%, #c5cef8 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            FlowForge
          </span>
          <span
            style={{
              fontSize: 32,
              fontWeight: 700,
              padding: '7px 18px',
              borderRadius: 12,
              background: 'linear-gradient(135deg, #6e7ae2 0%, #4550ba 100%)',
              color: '#ffffff',
              boxShadow:
                '0 10px 32px rgba(94, 106, 210, 0.52), 0 0 0 1px rgba(255,255,255,0.22) inset',
            }}
          >
            V2
          </span>
        </div>

        {/* Tagline */}
        <div
          style={{
            marginTop: 18,
            fontSize: 28,
            fontWeight: 400,
            color: '#b4bcc9',
            letterSpacing: '-0.015em',
            opacity: taglineSpring,
            transform: `translateY(${interpolate(taglineSpring, [0, 1], [18, 0])}px)`,
          }}
        >
          Plan projects at the speed of thought.
        </div>

        {/* Glowing Live URL CTA Pill */}
        <div
          style={{
            marginTop: 36,
            position: 'relative',
            overflow: 'hidden',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 14,
            padding: '13px 18px 13px 26px',
            borderRadius: 999,
            background: 'rgba(18, 22, 32, 0.92)',
            border: '1px solid rgba(110, 122, 226, 0.56)',
            boxShadow:
              '0 16px 46px rgba(0, 0, 0, 0.65), 0 0 36px rgba(94, 106, 210, 0.28)',
            opacity: ctaSpring,
            transform: `translateY(${interpolate(ctaSpring, [0, 1], [22, 0])}px) scale(${interpolate(ctaSpring, [0, 1], [0.95, 1])})`,
          }}
        >
          {/* Specular Sweep Across CTA */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: `linear-gradient(110deg, transparent ${ctaShimmer - 20}%, rgba(255,255,255,0.14) ${ctaShimmer}%, transparent ${ctaShimmer + 20}%)`,
              pointerEvents: 'none',
            }}
          />
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: '#2da44e',
              boxShadow: `0 0 ${10 + 6 * Math.sin(frame / 10)}px #2da44e`,
            }}
          />
          <span
            style={{
              fontFamily: MONO_FAMILY,
              fontSize: 21,
              fontWeight: 600,
              color: '#ffffff',
              letterSpacing: '0.01em',
            }}
          >
            flowforge.runasp.net
          </span>
          <span
            style={{
              width: 1,
              height: 20,
              background: 'rgba(140, 150, 239, 0.28)',
            }}
          />
          <span
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: '#ffffff',
              background: 'linear-gradient(135deg, #5e6ad2 0%, #4b56c2 100%)',
              padding: '6px 14px',
              borderRadius: 999,
              letterSpacing: '-0.01em',
            }}
          >
            Get Started Free →
          </span>
        </div>

        {/* Full Version 2 Feature Recap Pills (2 Balanced Rows) */}
        <div
          style={{
            marginTop: 34,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          {[ROW_1_FEATURES, ROW_2_FEATURES].map((row, rIdx) => (
            <div key={rIdx} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {row.map((item, cIdx) => {
                const idx = rIdx * 4 + cIdx;
                const pillSpring = spring({
                  frame: Math.max(0, frame - (164 + idx * 7)),
                  fps,
                  config: { damping: 18, stiffness: 125 },
                });
                return (
                  <div
                    key={item.label}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '6px 13px',
                      borderRadius: 999,
                      background: 'rgba(17, 21, 30, 0.86)',
                      border: '1px solid rgba(110, 122, 226, 0.22)',
                      color: '#c9d1e0',
                      fontSize: 13,
                      fontWeight: 500,
                      opacity: pillSpring,
                      transform: `translateY(${interpolate(pillSpring, [0, 1], [12, 0])}px)`,
                    }}
                  >
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: item.color,
                        boxShadow: `0 0 8px ${item.color}`,
                      }}
                    />
                    {item.label}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Release Edition Caption */}
        <div
          style={{
            marginTop: 28,
            fontFamily: MONO_FAMILY,
            fontSize: 12.5,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: COLORS.textMuted,
            fontWeight: 600,
            opacity: footerOpacity,
          }}
        >
          FLOWFORGE VERSION 2.0 · AVAILABLE NOW
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
