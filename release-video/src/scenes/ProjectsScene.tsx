import React from 'react';
import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {
  AnimatedCursor,
  AppWindowFrame,
  KineticBanner,
  ObsidianStage,
} from '../components/AppChrome';
import { FloatingCallout, SpotlightBox } from '../components/SpotlightCallout';

/**
 * Scene 2: Real FlowForge V2 Projects Dashboard (0:08 – 0:14, 360 frames)
 * Showcases the real captured /Projects screenshot from flowforge.runasp.net
 * with 3D perspective studio entry, spotlight on the workspaces grid, and cursor clicking "Open Board".
 */
export const ProjectsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 22], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [332, 360], [1, 0], { extrapolateLeft: 'clamp' });

  // 3D hardware-keynote perspective glide settling flat
  const winEnter = spring({
    frame: Math.max(0, frame - 14),
    fps,
    config: { damping: 18, stiffness: 82, mass: 1.0 },
  });

  // Camera glides smoothly toward the top-left workspace card ("Transportation hub")
  const focusGlide = spring({
    frame: Math.max(0, frame - 145),
    fps,
    config: { damping: 20, stiffness: 58 },
  });

  // Dramatic push-in transition right after clicking "Open Board" at frame 280
  const clickPush = spring({
    frame: Math.max(0, frame - 290),
    fps,
    config: { damping: 18, stiffness: 88 },
  });

  const rotateX = interpolate(winEnter, [0, 1], [15, 0]);
  const rotateY = interpolate(winEnter, [0, 1], [-9, 0]);
  const winY = interpolate(winEnter, [0, 1], [85, 0]);

  // Subtle macro zoom inside the 1440x810 real screenshot toward Transportation hub
  const innerScale =
    1.0 +
    interpolate(focusGlide, [0, 1], [0, 0.22]) +
    interpolate(clickPush, [0, 1], [0, 0.16]);
  const innerTx = interpolate(focusGlide, [0, 1], [0, 130]);
  const innerTy = interpolate(focusGlide, [0, 1], [0, 105]);

  // Cursor moves smoothly onto the real "Open Board" button of Transportation hub (x=272, y=248 in 1440x810)
  const cursorMove = spring({
    frame: Math.max(0, frame - 180),
    fps,
    config: { damping: 19, stiffness: 75 },
  });
  const cursorX = interpolate(cursorMove, [0, 1], [980, 272]);
  const cursorY = interpolate(cursorMove, [0, 1], [540, 248]);
  const cursorOpacity = interpolate(frame, [165, 190], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const isClicking = frame >= 276 && frame <= 288;
  const clickProgress = interpolate(frame, [278, 314], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
      <ObsidianStage glowX="50%" glowY="24%" glowOpacity={0.28}>
        {/* Kinetic Header */}
        <div
          style={{
            position: 'absolute',
            top: 40,
            left: 0,
            right: 0,
            zIndex: 20,
            opacity: interpolate(clickPush, [0, 0.55], [1, 0], { extrapolateRight: 'clamp' }),
          }}
        >
          <KineticBanner
            eyebrow="Clean Workspaces"
            title="Zero clutter. Pure focus."
            subtitle="All your projects at a glance — color-coded workspaces, privacy controls, and clear team roles."
            delay={4}
          />
        </div>

        {/* 3D Browser Window containing the REAL 1440x810 screenshot */}
        <div
          style={{
            position: 'absolute',
            top: 232,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            perspective: 1800,
          }}
        >
          <div
            style={{
              transform: `translateY(${winY}px) scale(0.95) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
              transformOrigin: 'center 35%',
            }}
          >
            <AppWindowFrame url="flowforge.runasp.net/Projects" width={1440} height={846}>
              {/* 1440x810 exact-proportion live screenshot canvas with smooth camera rig */}
              <div
                style={{
                  width: 1440,
                  height: 810,
                  position: 'relative',
                  overflow: 'hidden',
                  background: '#0b0d10',
                }}
              >
                <div
                  style={{
                    width: 1440,
                    height: 810,
                    position: 'relative',
                    transform: `translate(${innerTx}px, ${innerTy}px) scale(${innerScale})`,
                    transformOrigin: 'center center',
                  }}
                >
                  <Img
                    src={staticFile('captures/real_projects.png')}
                    style={{ width: 1440, height: 810, display: 'block' }}
                  />

                  {/* Subtle luminous highlight around the real "Transportation hub" workspace card */}
                  <SpotlightBox
                    x={208}
                    y={140}
                    width={338}
                    height={142}
                    startFrame={195}
                    endFrame={345}
                    radius={12}
                  />

                  {/* Animated Cursor clicking the real "Open Board" button */}
                  <AnimatedCursor
                    x={cursorX}
                    y={cursorY}
                    clicking={isClicking}
                    clickProgress={clickProgress}
                    opacity={cursorOpacity}
                  />
                </div>

                {/* Floating Feature Annotation Pill */}
                <FloatingCallout
                  label="Organized Workspaces"
                  sublabel="Color-coded cards, Public & Private visibility, and clear Creator & Member roles."
                  x={890}
                  y={525}
                  startFrame={78}
                  endFrame={280}
                />
              </div>
            </AppWindowFrame>
          </div>
        </div>
      </ObsidianStage>
    </AbsoluteFill>
  );
};
