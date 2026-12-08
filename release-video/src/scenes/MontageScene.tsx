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
import { COLORS, FONT_FAMILY } from '../theme';
import { AppWindowFrame, KineticBanner, ObsidianStage } from '../components/AppChrome';
import { FloatingCallout, SpotlightBox } from '../components/SpotlightCallout';

const V2_SUITE_BADGES = [
  { label: 'Interactive Home Page', color: '#7c87eb' },
  { label: 'Bring Your Own AI', color: '#2da44e' },
  { label: 'Live AI Reasoning', color: '#9aa4f5' },
  { label: 'Preview & Apply', color: '#6e7ae2' },
  { label: 'Live Sync & Team Roles', color: '#d99b26' },
];

/**
 * Scene 7: Real Notifications, Team Permissions & Full V2 Ecosystem Sweep (0:58 – 1:06, 480 frames)
 *   Beat 1 (0–160):   Real Notifications Popover (`real_notifications.png`) zoomed smoothly onto live reminders
 *   Beat 2 (160–320): Real Project Members Popover (`real_members.png`) zoomed smoothly onto team roles & +Invite
 *   Beat 3 (320–480): Dramatic 3D multi-screen fan showcasing the full FlowForge V2 platform together
 */
export const MontageScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [452, 480], [1, 0], { extrapolateLeft: 'clamp' });

  const beat = frame < 160 ? 0 : frame < 320 ? 1 : 2;

  const beat1Zoom = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 20, stiffness: 58 },
  });
  const beat2Enter = spring({
    frame: Math.max(0, frame - 160),
    fps,
    config: { damping: 18, stiffness: 68 },
  });
  const beat3Enter = spring({
    frame: Math.max(0, frame - 320),
    fps,
    config: { damping: 18, stiffness: 70 },
  });

  const bannerCopy =
    beat === 0
      ? {
          eyebrow: 'Scheduled Reminders',
          title: 'Never miss a deadline.',
          subtitle:
            'Filter all or unread alerts and jump straight into any task the moment it’s due.',
        }
      : beat === 1
      ? {
          eyebrow: 'Team Roles & Permissions',
          title: 'Built for Real Teams.',
          subtitle:
            'Manage Creator, Moderator, and Member access with instant invites and privacy controls.',
        }
      : {
          eyebrow: 'Complete FlowForge Version 2',
          title: 'Everything in One Focused Flow.',
          subtitle:
            'Focused boards, bring-your-own AI, live reasoning, reminders, and real-time team sync.',
        };

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
      <ObsidianStage
        glowX={beat === 0 ? '68%' : beat === 1 ? '55%' : '50%'}
        glowY="44%"
        glowOpacity={0.32}
      >
        {/* Top Kinetic Callout */}
        <div style={{ position: 'absolute', top: 38, left: 0, right: 0, zIndex: 25 }}>
          <KineticBanner
            key={beat}
            eyebrow={bannerCopy.eyebrow}
            title={bannerCopy.title}
            subtitle={bannerCopy.subtitle}
            delay={beat * 160}
          />
        </div>

        {/* BEAT 1 & BEAT 2: Real Popover Zoom Showcases */}
        {beat < 2 && (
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
                  {beat === 0 ? (
                    <div
                      style={{
                        width: 1440,
                        height: 810,
                        position: 'relative',
                        transform: `translate(${interpolate(beat1Zoom, [0, 1], [0, -255])}px, ${interpolate(beat1Zoom, [0, 1], [0, 120])}px) scale(${interpolate(beat1Zoom, [0, 1], [1.04, 1.38])})`,
                        transformOrigin: 'center center',
                      }}
                    >
                      <Img
                        src={staticFile('captures/real_notifications.png')}
                        style={{ width: 1440, height: 810, display: 'block' }}
                      />
                      <SpotlightBox
                        x={946}
                        y={46}
                        width={374}
                        height={438}
                        startFrame={16}
                        endFrame={156}
                        accent={COLORS.statusAmber}
                        radius={12}
                      />
                    </div>
                  ) : (
                    <div
                      style={{
                        width: 1440,
                        height: 810,
                        position: 'relative',
                        transform: `translate(${interpolate(beat2Enter, [0, 1], [40, -145])}px, ${interpolate(beat2Enter, [0, 1], [20, 110])}px) scale(${interpolate(beat2Enter, [0, 1], [1.06, 1.42])})`,
                        transformOrigin: 'center center',
                      }}
                    >
                      <Img
                        src={staticFile('captures/real_members.png')}
                        style={{ width: 1440, height: 810, display: 'block' }}
                      />
                      <SpotlightBox
                        x={746}
                        y={110}
                        width={306}
                        height={326}
                        startFrame={172}
                        endFrame={316}
                        accent="#2da44e"
                        radius={12}
                      />
                    </div>
                  )}

                  {beat === 0 ? (
                    <FloatingCallout
                      label="Smart Reminders & Alerts"
                      sublabel="Due-date and recurring reminders arrive live with one-click project jump links."
                      x={64}
                      y={605}
                      startFrame={20}
                      endFrame={155}
                      dotColor={COLORS.statusAmber}
                    />
                  ) : (
                    <FloatingCallout
                      label="Built-In Access Control"
                      sublabel="Invite teammates in seconds and manage Creator, Moderator & Member access."
                      x={64}
                      y={605}
                      startFrame={178}
                      endFrame={316}
                      dotColor="#2da44e"
                    />
                  )}
                </div>
              </AppWindowFrame>
            </div>
          </div>
        )}

        {/* BEAT 3: Dramatic 3D Multi-Screen V2 Ecosystem Collage + Full V2 Pillar Bar */}
        {beat === 2 && (
          <>
            <div
              style={{
                position: 'absolute',
                top: 245,
                left: 0,
                right: 0,
                height: 680,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                perspective: 1900,
                fontFamily: FONT_FAMILY,
              }}
            >
              {/* Left Tilted Real Projects Screenshot */}
              <div
                style={{
                  position: 'absolute',
                  width: 710,
                  borderRadius: 14,
                  overflow: 'hidden',
                  border: '1px solid rgba(110, 122, 226, 0.34)',
                  boxShadow: '0 30px 80px rgba(0,0,0,0.78)',
                  transform: `translateX(${interpolate(beat3Enter, [0, 1], [-620, -475])}px) translateY(28px) rotateY(22deg) scale(0.86)`,
                  opacity: interpolate(beat3Enter, [0, 0.6], [0, 0.92], { extrapolateRight: 'clamp' }),
                }}
              >
                <Img
                  src={staticFile('captures/real_projects.png')}
                  style={{ width: '100%', display: 'block' }}
                />
              </div>

              {/* Right Tilted Real AI Preview Screenshot */}
              <div
                style={{
                  position: 'absolute',
                  width: 710,
                  borderRadius: 14,
                  overflow: 'hidden',
                  border: '1px solid rgba(110, 122, 226, 0.34)',
                  boxShadow: '0 30px 80px rgba(0,0,0,0.78)',
                  transform: `translateX(${interpolate(beat3Enter, [0, 1], [620, 475])}px) translateY(28px) rotateY(-22deg) scale(0.86)`,
                  opacity: interpolate(beat3Enter, [0, 0.6], [0, 0.92], { extrapolateRight: 'clamp' }),
                }}
              >
                <Img
                  src={staticFile('captures/real_ai_preview.png')}
                  style={{ width: '100%', display: 'block' }}
                />
              </div>

              {/* Center Hero Real Task Board + Details Screenshot */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 10,
                  width: 940,
                  borderRadius: 16,
                  overflow: 'hidden',
                  border: '1.5px solid rgba(110, 122, 226, 0.62)',
                  boxShadow:
                    '0 42px 110px rgba(0,0,0,0.88), 0 0 60px rgba(94, 106, 210, 0.32)',
                  transform: `translateY(${interpolate(beat3Enter, [0, 1], [44, -18])}px) scale(${interpolate(beat3Enter, [0, 1], [0.92, 1.0])})`,
                  opacity: beat3Enter,
                }}
              >
                <Img
                  src={staticFile('captures/real_board_detail.png')}
                  style={{ width: '100%', display: 'block' }}
                />
              </div>
            </div>

            {/* Bottom V2 Full-Release Capability Strip */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 58,
                display: 'flex',
                justifyContent: 'center',
                gap: 11,
                zIndex: 30,
                fontFamily: FONT_FAMILY,
              }}
            >
              {V2_SUITE_BADGES.map((badge, idx) => {
                const bSpring = spring({
                  frame: Math.max(0, frame - (342 + idx * 8)),
                  fps,
                  config: { damping: 18, stiffness: 125 },
                });
                return (
                  <div
                    key={badge.label}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '8px 14px',
                      borderRadius: 999,
                      background: 'rgba(15, 19, 28, 0.92)',
                      border: '1px solid rgba(110, 122, 226, 0.3)',
                      boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
                      fontSize: 13,
                      fontWeight: 500,
                      color: '#dde3f0',
                      opacity: bSpring,
                      transform: `translateY(${interpolate(bSpring, [0, 1], [14, 0])}px)`,
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: badge.color,
                        boxShadow: `0 0 10px ${badge.color}`,
                      }}
                    />
                    {badge.label}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </ObsidianStage>
    </AbsoluteFill>
  );
};
