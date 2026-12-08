import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONT_FAMILY } from '../theme';

/**
 * Luminous focus ring drawn cleanly around a real UI region inside a 1440x810 capture
 */
export const SpotlightBox: React.FC<{
  x: number;
  y: number;
  width: number;
  height: number;
  startFrame: number;
  endFrame: number;
  accent?: string;
  radius?: number;
}> = ({
  x,
  y,
  width,
  height,
  startFrame,
  endFrame,
  accent = COLORS.accentHover,
  radius = 12,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(
    frame,
    [startFrame, startFrame + 18, endFrame - 18, endFrame],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  if (opacity <= 0.01) return null;

  const pulse = 0.85 + 0.15 * Math.sin((frame - startFrame) / 10);

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width,
        height,
        borderRadius: radius,
        border: `2px solid ${accent}`,
        boxShadow: `0 0 ${28 * pulse}px rgba(94, 106, 210, 0.55), inset 0 0 18px rgba(94, 106, 210, 0.16)`,
        opacity,
        pointerEvents: 'none',
        zIndex: 60,
      }}
    />
  );
};

/**
 * Frosted glass floating feature callout pill overlaid over real app captures
 */
export const FloatingCallout: React.FC<{
  label: string;
  sublabel?: string;
  x: number;
  y: number;
  startFrame: number;
  endFrame: number;
  dotColor?: string;
  maxWidth?: number;
}> = ({
  label,
  sublabel,
  x,
  y,
  startFrame,
  endFrame,
  dotColor = COLORS.accentHover,
  maxWidth = 360,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: { damping: 18, stiffness: 120 },
  });
  const exitOpacity = interpolate(frame, [endFrame - 18, endFrame], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = enter * exitOpacity;

  if (frame < startFrame || opacity <= 0.01) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        zIndex: 120,
        opacity,
        transform: `translateY(${interpolate(enter, [0, 1], [14, 0])}px) scale(${interpolate(enter, [0, 1], [0.95, 1])})`,
        background: 'rgba(14, 18, 27, 0.9)',
        border: '1px solid rgba(110, 122, 226, 0.52)',
        borderRadius: 12,
        padding: '11px 16px',
        boxShadow: '0 18px 46px rgba(0, 0, 0, 0.72), 0 0 26px rgba(94, 106, 210, 0.28)',
        backdropFilter: 'blur(12px)',
        fontFamily: FONT_FAMILY,
        pointerEvents: 'none',
        maxWidth,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: dotColor,
            boxShadow: `0 0 12px ${dotColor}`,
            flexShrink: 0,
          }}
        />
        <span style={{ fontSize: 15, fontWeight: 700, color: '#ffffff', letterSpacing: '-0.015em' }}>
          {label}
        </span>
      </div>
      {sublabel && (
        <div
          style={{
            marginTop: 4,
            marginLeft: 17,
            fontSize: 12.5,
            color: '#a9b3c4',
            lineHeight: 1.35,
          }}
        >
          {sublabel}
        </div>
      )}
    </div>
  );
};
