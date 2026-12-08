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

const PILLARS = [
  { label: 'Dark Slate Design', color: '#6e7ae2' },
  { label: 'Bring Your Own AI', color: '#2da44e' },
  { label: 'Live AI Reasoning', color: '#9aa4f5' },
  { label: 'Real-Time Team Sync', color: '#d99b26' },
];

// Deterministic floating micro-particles for atmospheric depth
const PARTICLES = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2 + (i % 3) * 0.27;
  const dist = 160 + (i % 5) * 95;
  const size = 2 + (i % 3) * 1.4;
  const speed = 0.45 + (i % 4) * 0.22;
  const color = i % 5 === 0 ? '#7ee787' : i % 2 === 0 ? '#c5cef8' : '#5e6ad2';
  return { angle, dist, size, speed, color };
});

/**
 * Scene 1: Bespoke 60fps Kinetic Blueprint Intro (0:00 – 0:08, 480 frames)
 *   Act 1 (0–118):   Kinetic hook — "Task management, re-forged." on obsidian studio grid
 *   Act 2 (110–264): Precision geometric blueprint crosshairs + stroke-forged FlowForge emblem
 *   Act 3 (252–480): Hero FlowForge V2 lockup with specular sheen & 4 V2 capability pills
 */
export const IntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Global entry & smooth radial handoff to Scene 2
  const fadeIn = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [450, 480], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const exitScale = interpolate(frame, [448, 480], [1, 1.045], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.cubic),
  });

  // Subtle architectural grid & aurora breath
  const gridOpacity = interpolate(frame, [0, 35, 445, 480], [0, 0.9, 0.85, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const ambientGlow = interpolate(frame, [0, 60, 220, 360], [0.12, 0.24, 0.42, 0.3], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // --- ACT 1: Kinetic Hook ("Task management," -> "re-forged.") ---
  const hookRuleWidth = interpolate(frame, [4, 34, 98, 122], [0, 160, 160, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const line1Spring = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 20, stiffness: 135, mass: 0.85 },
  });
  const line2Spring = spring({
    frame: Math.max(0, frame - 46),
    fps,
    config: { damping: 18, stiffness: 125, mass: 0.9 },
  });
  const hookExit = interpolate(frame, [96, 122], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const hookScale = interpolate(frame, [96, 122], [1, 1.07], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.in(Easing.quad),
  });
  const hookFlare = interpolate(frame, [46, 66, 108], [0, 0.52, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // --- ACT 2: Precision Geometric Blueprint -> Monogram Forge ---
  const blueprintOpacity = interpolate(frame, [108, 134, 232, 275], [0, 0.88, 0.72, 0.16], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const blueprintScale = spring({
    frame: Math.max(0, frame - 110),
    fps,
    config: { damping: 20, stiffness: 86 },
  });
  const forgeProgress = interpolate(frame, [122, 224], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const emblemEnter = spring({
    frame: Math.max(0, frame - 118),
    fps,
    config: { damping: 18, stiffness: 90, mass: 1.0 },
  });
  const emblemOpacity = interpolate(frame, [118, 146], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const forgeFlash = interpolate(frame, [206, 228, 278], [0, 0.52, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const emblemSheenX = interpolate(frame, [214, 266], [-140, 290], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.quad),
  });

  // --- ACT 3: Hero Title Lockup + V2 Pillar Pills ---
  const lockupSpring = spring({
    frame: Math.max(0, frame - 248),
    fps,
    config: { damping: 19, stiffness: 105, mass: 0.9 },
  });
  const emblemShiftY = interpolate(lockupSpring, [0, 1], [0, -158]);
  const emblemFinalScale =
    interpolate(emblemEnter, [0, 1], [0.76, 1.0]) * interpolate(lockupSpring, [0, 1], [1.0, 0.78]);

  const titleOpacity = interpolate(frame, [252, 280], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const titleY = interpolate(lockupSpring, [0, 1], [34, 0]);
  const titleTracking = interpolate(lockupSpring, [0, 1], [0.02, -0.04]);

  const subSpring = spring({
    frame: Math.max(0, frame - 282),
    fps,
    config: { damping: 20, stiffness: 112 },
  });
  const subY = interpolate(subSpring, [0, 1], [18, 0]);

  // Specular light glint across the FlowForge title
  const wordmarkSheen = interpolate(frame, [306, 372], [-30, 130], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  const glowPulse = 0.76 + 0.24 * Math.sin(frame / 16);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgApp,
        opacity: fadeIn * fadeOut,
        overflow: 'hidden',
        fontFamily: FONT_FAMILY,
        transform: `scale(${exitScale})`,
      }}
    >
      {/* Layered Obsidian Aurora Lighting */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse 68% 52% at 50% 42%, rgba(94, 106, 210, ${ambientGlow}) 0%, rgba(20, 25, 38, 0.34) 48%, rgba(11, 13, 16, 0) 78%)`,
          pointerEvents: 'none',
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 42% 30% at 72% 72%, rgba(45, 164, 78, 0.085) 0%, rgba(11, 13, 16, 0) 72%)',
          pointerEvents: 'none',
        }}
      />

      {/* Precision Architectural Grid */}
      <AbsoluteFill
        style={{
          opacity: gridOpacity,
          backgroundImage:
            'linear-gradient(rgba(110, 122, 226, 0.055) 1px, transparent 1px), linear-gradient(90deg, rgba(110, 122, 226, 0.055) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 74% 66% at 50% 48%, black 18%, transparent 82%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 74% 66% at 50% 48%, black 18%, transparent 82%)',
          pointerEvents: 'none',
        }}
      />

      {/* Deterministic Atmospheric Micro-Motes */}
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        {PARTICLES.map((p, idx) => {
          const drift = Math.max(0, frame - 110) * p.speed * 0.55;
          const x = 960 + Math.cos(p.angle) * (p.dist + drift);
          const y = 500 + Math.sin(p.angle) * (p.dist * 0.62 + drift * 0.5) + emblemShiftY * 0.35;
          const pOpacity =
            interpolate(frame, [115, 175, 430, 475], [0, 0.48, 0.32, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }) *
            (0.65 + 0.35 * Math.sin(frame / 14 + idx));
          return (
            <div
              key={idx}
              style={{
                position: 'absolute',
                left: x,
                top: y,
                width: p.size,
                height: p.size,
                borderRadius: '50%',
                background: p.color,
                boxShadow: `0 0 10px ${p.color}`,
                opacity: pOpacity,
              }}
            />
          );
        })}
      </AbsoluteFill>

      {/* ACT 1: Kinetic 2-Beat Typography Hook */}
      {frame < 126 && (
        <AbsoluteFill
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: hookExit,
            transform: `scale(${hookScale})`,
            pointerEvents: 'none',
          }}
        >
          {/* Tight Indigo Bloom Behind "re-forged." */}
          <div
            style={{
              position: 'absolute',
              width: 760,
              height: 260,
              borderRadius: '50%',
              background:
                'radial-gradient(ellipse at center, rgba(110, 122, 226, 0.42) 0%, rgba(94, 106, 210, 0) 70%)',
              opacity: hookFlare,
              filter: 'blur(24px)',
            }}
          />

          <div
            style={{
              width: hookRuleWidth,
              height: 2,
              borderRadius: 999,
              background:
                'linear-gradient(90deg, rgba(94,106,210,0) 0%, #9aa4f5 50%, rgba(94,106,210,0) 100%)',
              boxShadow: '0 0 16px rgba(110, 122, 226, 0.75)',
              marginBottom: 28,
            }}
          />

          <div style={{ display: 'flex', alignItems: 'baseline', gap: 22 }}>
            <span
              style={{
                fontSize: 72,
                fontWeight: 600,
                letterSpacing: `${interpolate(line1Spring, [0, 1], [0.02, -0.035])}em`,
                color: '#cfd5e2',
                opacity: line1Spring,
                transform: `translateY(${interpolate(line1Spring, [0, 1], [28, 0])}px)`,
              }}
            >
              Task management,
            </span>
            <span
              style={{
                fontSize: 76,
                fontWeight: 700,
                letterSpacing: `${interpolate(line2Spring, [0, 1], [0.02, -0.04])}em`,
                background: 'linear-gradient(125deg, #ffffff 10%, #c5cef8 52%, #7c87eb 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                opacity: line2Spring,
                transform: `translateY(${interpolate(line2Spring, [0, 1], [32, 0])}px)`,
              }}
            >
              re-forged.
            </span>
          </div>
        </AbsoluteFill>
      )}

      {/* ACT 2 & 3: Geometric Blueprint Calibration + Stroke-Forged BrandMark */}
      {frame >= 106 && (
        <AbsoluteFill
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `translateY(${emblemShiftY}px)`,
            pointerEvents: 'none',
          }}
        >
          {/* Architectural Blueprint Rings & 45° Vector Guides */}
          <svg
            width="640"
            height="640"
            viewBox="0 0 640 640"
            style={{
              position: 'absolute',
              opacity: blueprintOpacity,
              transform: `scale(${interpolate(blueprintScale, [0, 1], [0.8, 1])})`,
            }}
          >
            {/* Outer dashed orbital ring */}
            <circle
              cx="320"
              cy="320"
              r="248"
              fill="none"
              stroke="rgba(110, 122, 226, 0.24)"
              strokeWidth="1"
              strokeDasharray="6 10"
              transform={`rotate(${frame * 0.22} 320 320)`}
            />
            {/* Inner precision calibration ring */}
            <circle
              cx="320"
              cy="320"
              r="186"
              fill="none"
              stroke="rgba(197, 206, 248, 0.22)"
              strokeWidth="1"
              strokeDasharray="18 14"
              transform={`rotate(${-frame * 0.34} 320 320)`}
            />
            {/* Horizontal & Vertical Hairline Axes */}
            <line
              x1="44"
              y1="320"
              x2="596"
              y2="320"
              stroke="rgba(110, 122, 226, 0.16)"
              strokeWidth="1"
            />
            <line
              x1="320"
              y1="44"
              x2="320"
              y2="596"
              stroke="rgba(110, 122, 226, 0.16)"
              strokeWidth="1"
            />
            {/* 45° Chamfer Guides matching the FlowForge ribbon geometry */}
            <line
              x1="128"
              y1="512"
              x2="512"
              y2="128"
              stroke="rgba(140, 150, 239, 0.2)"
              strokeWidth="1"
              strokeDasharray="4 8"
            />
            {/* Blueprint Corner Reticles */}
            <path
              d="M 186 206 L 186 186 L 206 186 M 434 186 L 454 186 L 454 206 M 186 434 L 186 454 L 206 454 M 434 454 L 454 454 L 454 434"
              fill="none"
              stroke="rgba(197, 206, 248, 0.42)"
              strokeWidth="1.5"
            />
            <text
              x="466"
              y="194"
              fill="rgba(165, 177, 232, 0.55)"
              fontSize="11"
              fontFamily={MONO_FAMILY}
              letterSpacing="0.08em"
            >
              V2.0 · 45°
            </text>
          </svg>

          {/* Forged BrandMark with Specular Glass Sweep */}
          <div
            style={{
              position: 'relative',
              opacity: emblemOpacity,
              transform: `scale(${emblemFinalScale})`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Volumetric Radial Halo */}
            <div
              style={{
                position: 'absolute',
                width: 420,
                height: 420,
                borderRadius: '50%',
                background:
                  'radial-gradient(circle, rgba(94, 106, 210, 0.36) 0%, rgba(94, 106, 210, 0.08) 45%, rgba(11, 13, 16, 0) 72%)',
              }}
            />
            <div style={{ position: 'relative', borderRadius: 56, overflow: 'hidden' }}>
              <BrandMark
                size={236}
                drawProgress={forgeProgress}
                glowIntensity={glowPulse}
                uid="intro-v2-forge"
              />
              {/* Specular Glass Glint Sweeping Across Squircle */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: `linear-gradient(118deg, transparent ${emblemSheenX - 32}%, rgba(255,255,255,0.28) ${emblemSheenX}%, transparent ${emblemSheenX + 32}%)`,
                  mixBlendMode: 'screen',
                  pointerEvents: 'none',
                }}
              />
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Volumetric Indigo Forge Flash on Lock-In */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(124, 135, 235, 0.7) 0%, rgba(94, 106, 210, 0.18) 32%, rgba(11, 13, 16, 0) 64%)',
          opacity: forgeFlash,
          mixBlendMode: 'screen',
          pointerEvents: 'none',
        }}
      />

      {/* ACT 3: Hero Title Lockup + V2 Pillar Strip */}
      {frame >= 244 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 526,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              opacity: titleOpacity,
              transform: `translateY(${titleY}px)`,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 15px',
                borderRadius: 999,
                background: 'rgba(18, 22, 32, 0.88)',
                border: '1px solid rgba(110, 122, 226, 0.44)',
                color: '#c5cef8',
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: '0.13em',
                textTransform: 'uppercase',
                marginBottom: 20,
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: COLORS.accentHover,
                  boxShadow: `0 0 12px ${COLORS.accentHover}`,
                }}
              />
              Introducing · Full Release
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              <span
                style={{
                  fontSize: 88,
                  fontWeight: 700,
                  letterSpacing: `${titleTracking}em`,
                  lineHeight: 1,
                  backgroundImage: `linear-gradient(108deg, #ffffff ${wordmarkSheen - 26}%, #eef1ff ${wordmarkSheen}%, #b7c2f9 ${wordmarkSheen + 26}%, #ffffff 100%)`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                FlowForge
              </span>
              <span
                style={{
                  fontSize: 34,
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  padding: '8px 19px',
                  borderRadius: 13,
                  background: 'linear-gradient(135deg, #6e7ae2 0%, #4853be 100%)',
                  color: '#ffffff',
                  boxShadow:
                    '0 10px 32px rgba(94, 106, 210, 0.52), 0 0 0 1px rgba(255,255,255,0.22) inset',
                }}
              >
                V2
              </span>
            </div>
          </div>

          <div
            style={{
              marginTop: 20,
              fontSize: 25,
              fontWeight: 400,
              color: '#aeb7c7',
              letterSpacing: '-0.015em',
              opacity: subSpring,
              transform: `translateY(${subY}px)`,
            }}
          >
            Rebuilt from the ground up — faster boards, your own AI, and live reasoning.
          </div>

          {/* 4 Staggered V2 Release Pillar Pills */}
          <div
            style={{
              marginTop: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
            }}
          >
            {PILLARS.map((pillar, idx) => {
              const pSpring = spring({
                frame: Math.max(0, frame - (312 + idx * 10)),
                fps,
                config: { damping: 18, stiffness: 125 },
              });
              return (
                <div
                  key={pillar.label}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 15px',
                    borderRadius: 999,
                    background: 'rgba(18, 22, 31, 0.88)',
                    border: '1px solid rgba(110, 122, 226, 0.24)',
                    color: '#d9dfeb',
                    fontSize: 13.5,
                    fontWeight: 500,
                    letterSpacing: '-0.01em',
                    opacity: pSpring,
                    transform: `translateY(${interpolate(pSpring, [0, 1], [16, 0])}px)`,
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: pillar.color,
                      boxShadow: `0 0 10px ${pillar.color}`,
                    }}
                  />
                  {pillar.label}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
