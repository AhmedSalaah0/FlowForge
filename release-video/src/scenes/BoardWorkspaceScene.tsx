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
 * Scene 3: Real Task Board & Slide-In Task Details Drawer (0:14 – 0:26, 720 frames)
 * Uses real 1440x810 captures (`real_board.png` & `real_board_detail.png`) from flowforge.runasp.net:
 *   Beat 1 (0–230):   Full board entry -> smooth zoom onto Left Sidebar (Smart Views + Sections progress)
 *   Beat 2 (230–425): Pan across real task rows -> cursor clicks "Write Unit & Integration Tests"
 *   Beat 3 (425–720): Cross-dissolve into `real_board_detail.png` -> macro zoom onto real Task Details & Schedule panel
 */
export const BoardWorkspaceScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 22], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [692, 720], [1, 0], { extrapolateLeft: 'clamp' });

  // Beat transitions
  const sidebarZoom = spring({
    frame: Math.max(0, frame - 55),
    fps,
    config: { damping: 20, stiffness: 55 },
  });
  const panToTasks = spring({
    frame: Math.max(0, frame - 225),
    fps,
    config: { damping: 20, stiffness: 58 },
  });
  const detailOpen = spring({
    frame: Math.max(0, frame - 418),
    fps,
    config: { damping: 18, stiffness: 72 },
  });
  const zoomToInspector = spring({
    frame: Math.max(0, frame - 465),
    fps,
    config: { damping: 20, stiffness: 52 },
  });

  // Camera rig inside 1440x810 real captures
  const camScale =
    1.0 +
    interpolate(sidebarZoom, [0, 1], [0, 0.24]) -
    interpolate(panToTasks, [0, 1], [0, 0.12]) +
    interpolate(zoomToInspector, [0, 1], [0, 0.18]);

  const camTx =
    interpolate(sidebarZoom, [0, 1], [0, 255]) -
    interpolate(panToTasks, [0, 1], [0, 240]) -
    interpolate(zoomToInspector, [0, 1], [0, 220]);

  const camTy =
    interpolate(sidebarZoom, [0, 1], [0, 45]) +
    interpolate(panToTasks, [0, 1], [0, 40]) -
    interpolate(zoomToInspector, [0, 1], [0, 75]);

  // Smooth crossfade from real_board.png -> real_board_detail.png when clicking the task at frame 415
  const detailImageOpacity = interpolate(detailOpen, [0, 0.7], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Cursor moves onto the real task "Write Unit & Integration Tests" (x=475, y=257) and clicks at frame 412
  const cursorMove = spring({
    frame: Math.max(0, frame - 315),
    fps,
    config: { damping: 18, stiffness: 78 },
  });
  const cursorX = interpolate(cursorMove, [0, 1], [230, 475]);
  const cursorY = interpolate(cursorMove, [0, 1], [410, 257]);
  const cursorOpacity =
    interpolate(frame, [295, 320], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) *
    interpolate(frame, [450, 480], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const isClicking = frame >= 408 && frame <= 420;
  const clickProgress = interpolate(frame, [410, 446], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const showDetailBanner = frame >= 415;

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
      <ObsidianStage glowX={showDetailBanner ? '65%' : '35%'} glowY="30%" glowOpacity={0.26}>
        {/* Top Kinetic Callout */}
        <div style={{ position: 'absolute', top: 36, left: 0, right: 0, zIndex: 20 }}>
          {!showDetailBanner ? (
            <KineticBanner
              eyebrow="Focused Task Board"
              title="Focused Workspace."
              subtitle="Smart views, live section progress, drag-and-drop ordering, and instant filtering."
              delay={4}
            />
          ) : (
            <KineticBanner
              eyebrow="Task Details Panel"
              title="Details without context-switching."
              subtitle="Edit status, assignee, recurring reminders, and schedule presets right alongside your board."
              delay={416}
            />
          )}
        </div>

        {/* Browser Window framing the REAL 1440x810 board captures */}
        <div
          style={{
            position: 'absolute',
            top: 230,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <div style={{ transform: 'scale(0.95)', transformOrigin: 'top center' }}>
            <AppWindowFrame
              url="flowforge.runasp.net/Tasks?projectId=transportation-hub"
              width={1440}
              height={846}
            >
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
                    transform: `translate(${camTx}px, ${camTy}px) scale(${camScale})`,
                    transformOrigin: 'center center',
                  }}
                >
                  {/* Base Layer: Real Board Capture */}
                  <Img
                    src={staticFile('captures/real_board.png')}
                    style={{ width: 1440, height: 810, display: 'block' }}
                  />

                  {/* Revealed Layer: Real Board + Task Details Panel Open */}
                  <Img
                    src={staticFile('captures/real_board_detail.png')}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: 1440,
                      height: 810,
                      opacity: detailImageOpacity,
                    }}
                  />

                  {/* Spotlight 1: Left Sidebar Smart Views & Section Progress Bars */}
                  <SpotlightBox
                    x={80}
                    y={64}
                    width={240}
                    height={395}
                    startFrame={65}
                    endFrame={235}
                    radius={11}
                  />

                  {/* Spotlight 2: Active Task List & Status Rings */}
                  <SpotlightBox
                    x={330}
                    y={122}
                    width={1030}
                    height={190}
                    startFrame={240}
                    endFrame={408}
                    radius={11}
                  />

                  {/* Spotlight 3: Right-Hand Task Details & Schedule Presets */}
                  <SpotlightBox
                    x={1052}
                    y={64}
                    width={308}
                    height={724}
                    startFrame={445}
                    endFrame={695}
                    radius={11}
                  />

                  <AnimatedCursor
                    x={cursorX}
                    y={cursorY}
                    clicking={isClicking}
                    clickProgress={clickProgress}
                    opacity={cursorOpacity}
                  />
                </div>

                {/* Floating Feature Callouts */}
                <FloatingCallout
                  label="Smart Views & Live Progress"
                  sublabel="Jump straight to Overdue or Scheduled tasks across every section."
                  x={615}
                  y={520}
                  startFrame={72}
                  endFrame={235}
                />

                <FloatingCallout
                  label="One-Click Schedule Presets"
                  sublabel="Later today · Tomorrow 9am · Next Monday — plus recurring schedules."
                  x={125}
                  y={560}
                  startFrame={470}
                  endFrame={695}
                  dotColor="#2da44e"
                />
              </div>
            </AppWindowFrame>
          </div>
        </div>
      </ObsidianStage>
    </AbsoluteFill>
  );
};
