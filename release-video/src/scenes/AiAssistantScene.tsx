import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONT_FAMILY, MONO_FAMILY } from '../theme';
import {
  AnimatedCursor,
  AppWindowFrame,
  KineticBanner,
  ObsidianStage,
} from '../components/AppChrome';
import { FloatingCallout, SpotlightBox } from '../components/SpotlightCallout';

const REASONING_STEPS = [
  {
    num: '01',
    appearFrame: 170,
    text: 'Inspecting Backend Implementation section, existing tasks, and 7 project members.',
  },
  {
    num: '02',
    appearFrame: 224,
    text: 'Scheduling QA sign-off for @Sara (Dec 11, 10:00 AM) and configuring a weekly recurring sync.',
  },
  {
    num: '03',
    appearFrame: 280,
    text: 'Flagging legacy mock stub task as an opt-in deletion (unchecked by default for safety).',
  },
];

/**
 * Scene 6 (HERO): Upgraded FlowForge V2 AI Task Assistant (0:44 – 0:58, 840 frames)
 * Layers the authentic V2 AI modal (Tasks.cshtml + AiChat.js + StyleSheet.css) right over the real
 * `real_board.png` capture:
 *   0–95:    Cursor glides to real `✦ AI Assistant` button (1198, 93) and clicks
 *   95–355:  Modal opens with green BYOK Provider Pill -> user prompt -> LIVE SSE Streaming Reasoning
 *            card (`Thinking · 3 steps (2.3s)` with pulsing dot, timer, sanitized numbered steps)
 *   355–660: Reasoning collapses cleanly -> Proposed Changes diff (`~ EDIT`, `+ CREATE` with @Sara &
 *            `↻ Weekly` recurring schedule, unchecked `- DELETE` safety!)
 *   660–840: Cursor clicks `Apply Selected` -> emerald `Applied ✓` + atomic summary + SignalR toast
 */
export const AiAssistantScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 22], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [812, 840], [1, 0], { extrapolateLeft: 'clamp' });

  // Cursor click 1 on real `✦ AI Assistant` button (1198, 93) at frame 80
  const cursorToAi = spring({
    frame: Math.max(0, frame - 16),
    fps,
    config: { damping: 18, stiffness: 84 },
  });

  // Modal opens cleanly at frame 90
  const modalAppear = spring({
    frame: Math.max(0, frame - 90),
    fps,
    config: { damping: 18, stiffness: 98 },
  });

  // Macro studio zoom onto the AI modal centered at (720, 405)
  const macroZoom = spring({
    frame: Math.max(0, frame - 122),
    fps,
    config: { damping: 20, stiffness: 52 },
  });
  const camScale = 1.0 + interpolate(macroZoom, [0, 1], [0, 0.25]);
  const camTy = interpolate(macroZoom, [0, 1], [0, 8]);

  // Live SSE Streaming Reasoning timing
  const promptAppear = spring({
    frame: Math.max(0, frame - 114),
    fps,
    config: { damping: 18, stiffness: 115 },
  });
  const thinkingAppear = spring({
    frame: Math.max(0, frame - 138),
    fps,
    config: { damping: 18, stiffness: 110 },
  });
  const thinkingDone = frame >= 338;
  const thinkingExpanded = frame >= 150 && frame < 366;

  const visibleStepCount = REASONING_STEPS.filter((s) => frame >= s.appearFrame).length;
  const elapsedSec = interpolate(frame, [138, 338], [0.1, 2.3], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }).toFixed(1);

  const thinkingLabel = thinkingDone
    ? 'Thinking · 3 steps (2.3s)'
    : visibleStepCount === 0
    ? 'Connecting...'
    : `Streaming reasoning · ${visibleStepCount} step${visibleStepCount === 1 ? '' : 's'}`;

  // Proposed Changes diff enters cleanly at frame 370 after thinking collapses
  const diffAppear = spring({
    frame: Math.max(0, frame - 370),
    fps,
    config: { damping: 18, stiffness: 96 },
  });

  // Cursor click 2 on `Apply Selected` button at (999, 287) at frame 676
  const cursorToApply = spring({
    frame: Math.max(0, frame - 604),
    fps,
    config: { damping: 18, stiffness: 80 },
  });
  const isApplied = frame >= 682;
  const appliedSpring = spring({
    frame: Math.max(0, frame - 682),
    fps,
    config: { damping: 17, stiffness: 115 },
  });

  // Cursor path across the 2 real button targets
  let cursorX = interpolate(cursorToAi, [0, 1], [780, 1198]);
  let cursorY = interpolate(cursorToAi, [0, 1], [340, 93]);
  let clicking = frame >= 76 && frame <= 88;
  let clickProgress =
    frame >= 78 && frame < 130
      ? interpolate(frame, [78, 114], [0, 1], { extrapolateRight: 'clamp' })
      : 0;
  let cursorOpacity = 1;

  if (frame >= 128 && frame < 592) {
    cursorOpacity = interpolate(frame, [128, 150], [1, 0], { extrapolateRight: 'clamp' });
  } else if (frame >= 592) {
    cursorOpacity = interpolate(frame, [592, 612], [0, 1], { extrapolateRight: 'clamp' });
    cursorX = interpolate(cursorToApply, [0, 1], [760, 999]);
    cursorY = interpolate(cursorToApply, [0, 1], [540, 287]);
    clicking = frame >= 672 && frame <= 684;
    if (frame >= 674) {
      clickProgress = interpolate(frame, [674, 712], [0, 1], { extrapolateRight: 'clamp' });
    }
  }

  // Pulsing live dot for active reasoning
  const liveDotScale = thinkingDone ? 1 : 0.85 + 0.18 * Math.sin(frame / 6);
  const liveDotOpacity = thinkingDone ? 1 : 0.55 + 0.45 * Math.sin(frame / 6);

  const bannerPhase = frame < 135 ? 0 : frame < 370 ? 1 : 2;
  const banner =
    bannerPhase === 0
      ? {
          eyebrow: '✦ AI Task Assistant',
          title: 'Plan directly on your board.',
          subtitle:
            'Describe what you need in plain English — aware of your sections, tasks, and teammates.',
        }
      : bannerPhase === 1
      ? {
          eyebrow: 'Live AI Reasoning',
          title: 'Watch the assistant think.',
          subtitle:
            'Follow clear, step-by-step reasoning in real time as the assistant builds your plan.',
        }
      : {
          eyebrow: 'Preview & Apply',
          title: 'Preview first. Stay in control.',
          subtitle:
            'Review every new task, edit, assignee, and recurring schedule — deletions stay unchecked until you approve.',
        };

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
      <ObsidianStage
        glowX="50%"
        glowY={bannerPhase === 1 ? '36%' : '42%'}
        glowOpacity={0.34}
      >
        {/* Top Kinetic Callout */}
        <div style={{ position: 'absolute', top: 36, left: 0, right: 0, zIndex: 25 }}>
          <KineticBanner
            key={bannerPhase}
            eyebrow={banner.eyebrow}
            title={banner.title}
            subtitle={banner.subtitle}
            delay={bannerPhase === 0 ? 4 : bannerPhase === 1 ? 136 : 372}
          />
        </div>

        {/* Browser Window framing REAL board + upgraded V2 AI Task Assistant modal */}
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
                  fontFamily: FONT_FAMILY,
                }}
              >
                <div
                  style={{
                    width: 1440,
                    height: 810,
                    position: 'relative',
                    transform: `translateY(${camTy}px) scale(${camScale})`,
                    transformOrigin: 'center center',
                  }}
                >
                  {/* Base: Real Captured Board */}
                  <Img
                    src={staticFile('captures/real_board.png')}
                    style={{ width: 1440, height: 810, display: 'block' }}
                  />

                  {/* Highlight on real ✦ AI Assistant button right before click */}
                  <SpotlightBox
                    x={1144}
                    y={74}
                    width={108}
                    height={38}
                    startFrame={24}
                    endFrame={94}
                    radius={8}
                  />

                  {/* Modal Backdrop */}
                  {frame >= 88 && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        background: 'rgba(6, 8, 12, 0.72)',
                        opacity: modalAppear,
                      }}
                    />
                  )}

                  {/* Upgraded V2 AI Task Assistant Modal (exact 720px wide, left: 360, top: 110) */}
                  {frame >= 90 && (
                    <div
                      style={{
                        position: 'absolute',
                        left: 360,
                        top: 110,
                        width: 720,
                        borderRadius: 12,
                        background: '#11151d',
                        border: `1px solid ${COLORS.borderModal}`,
                        boxShadow:
                          '0 32px 84px rgba(0, 0, 0, 0.82), 0 0 0 1px rgba(255,255,255,0.03) inset',
                        overflow: 'hidden',
                        opacity: modalAppear,
                        transform: `scale(${interpolate(modalAppear, [0, 1], [0.95, 1])})`,
                      }}
                    >
                      {/* Modal Header (48px) with NEW Green BYOK Provider Pill */}
                      <div
                        style={{
                          height: 48,
                          padding: '0 16px',
                          borderBottom: `1px solid ${COLORS.borderHairline}`,
                          background: '#131721',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span
                            style={{
                              fontSize: 13.5,
                              fontWeight: 600,
                              color: COLORS.textPrimary,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 7,
                            }}
                          >
                            <span style={{ color: COLORS.accent }}>✦</span> AI Task Assistant
                          </span>

                          {/* NEW V2 BYOK Provider Badge (.ff-ai-provider-pill.is-byok) */}
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              padding: '2px 10px',
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 500,
                              color: '#8ee5a4',
                              background: 'rgba(45, 164, 78, 0.11)',
                              border: '1px solid rgba(45, 164, 78, 0.4)',
                            }}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: '50%',
                                background: '#2da44e',
                              }}
                            />
                            OpenRouter · claude-sonnet-4
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            style={{
                              fontSize: 11.5,
                              fontWeight: 500,
                              color: COLORS.textSecondary,
                              padding: '3px 9px',
                              borderRadius: 6,
                              border: `1px solid ${COLORS.borderCard}`,
                              background: '#171c28',
                            }}
                          >
                            Clear
                          </span>
                          <span style={{ fontSize: 16, color: COLORS.textMuted, padding: '0 4px' }}>
                            ×
                          </span>
                        </div>
                      </div>

                      {/* Modal Chat Body */}
                      <div
                        style={{
                          padding: '14px 16px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                          minHeight: 432,
                          background: '#0f131a',
                        }}
                      >
                        {/* User Prompt Bubble (height ~38px) */}
                        {frame >= 114 && (
                          <div
                            style={{
                              alignSelf: 'flex-end',
                              maxWidth: '88%',
                              padding: '9px 13px',
                              borderRadius: 8,
                              fontSize: 12,
                              lineHeight: 1.4,
                              background: '#1a1f2c',
                              border: `1px solid ${COLORS.borderCard}`,
                              color: COLORS.textPrimary,
                              opacity: promptAppear,
                              transform: `translateY(${interpolate(promptAppear, [0, 1], [10, 0])}px)`,
                            }}
                          >
                            Add QA sign-off for @Sara due Fri 10am, a weekly release sync, and
                            remove the legacy stub task
                          </div>
                        )}

                        {/* NEW V2 LIVE SSE STREAMING REASONING CARD (.ff-ai-thinking) */}
                        {frame >= 138 && (
                          <div
                            style={{
                              borderRadius: 8,
                              border: `1px solid ${thinkingDone ? COLORS.borderCard : 'rgba(94, 106, 210, 0.5)'}`,
                              background: '#0d1016',
                              overflow: 'hidden',
                              opacity: thinkingAppear,
                              boxShadow: thinkingDone
                                ? 'none'
                                : '0 0 22px rgba(94, 106, 210, 0.2)',
                            }}
                          >
                            {/* Thinking Summary Header (height 36px) */}
                            <div
                              style={{
                                height: 36,
                                padding: '0 12px',
                                background: '#121621',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: 12,
                                fontWeight: 500,
                                color: thinkingDone ? COLORS.textSecondary : '#c5cef8',
                              }}
                            >
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                <span
                                  style={{
                                    width: 7,
                                    height: 7,
                                    borderRadius: '50%',
                                    background: thinkingDone ? '#2da44e' : COLORS.accent,
                                    opacity: liveDotOpacity,
                                    transform: `scale(${liveDotScale})`,
                                    boxShadow: thinkingDone
                                      ? '0 0 8px rgba(45,164,78,0.6)'
                                      : '0 0 10px rgba(94,106,210,0.8)',
                                  }}
                                />
                                <span>{thinkingLabel}</span>
                              </span>
                              <span
                                style={{
                                  fontFamily: MONO_FAMILY,
                                  fontSize: 11,
                                  color: COLORS.textMuted,
                                }}
                              >
                                {thinkingDone
                                  ? thinkingExpanded
                                    ? 'Hide steps ⌃'
                                    : 'Show steps ⌄'
                                  : `${elapsedSec}s`}
                              </span>
                            </div>

                            {/* Expanded Sanitized Reasoning Steps */}
                            {thinkingExpanded && (
                              <div
                                style={{
                                  borderTop: `1px solid ${COLORS.borderHairline}`,
                                  padding: '10px 12px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 8,
                                }}
                              >
                                {visibleStepCount === 0 ? (
                                  <div
                                    style={{
                                      fontSize: 11.5,
                                      color: COLORS.textMuted,
                                      fontStyle: 'italic',
                                    }}
                                  >
                                    Planning high-level steps...
                                  </div>
                                ) : (
                                  REASONING_STEPS.filter((s) => frame >= s.appearFrame).map((step) => {
                                    const sSpring = spring({
                                      frame: Math.max(0, frame - step.appearFrame),
                                      fps,
                                      config: { damping: 18, stiffness: 120 },
                                    });
                                    return (
                                      <div
                                        key={step.num}
                                        style={{
                                          display: 'flex',
                                          alignItems: 'flex-start',
                                          gap: 9,
                                          fontSize: 11.5,
                                          lineHeight: 1.45,
                                          color: '#b4bcc9',
                                          opacity: sSpring,
                                          transform: `translateY(${interpolate(sSpring, [0, 1], [6, 0])}px)`,
                                        }}
                                      >
                                        <span
                                          style={{
                                            fontFamily: MONO_FAMILY,
                                            fontSize: 10,
                                            fontWeight: 600,
                                            color: '#9aa4f5',
                                            background: 'rgba(94, 106, 210, 0.14)',
                                            border: '1px solid rgba(94, 106, 210, 0.3)',
                                            borderRadius: 4,
                                            padding: '1px 5px',
                                            flexShrink: 0,
                                            marginTop: 1,
                                          }}
                                        >
                                          {step.num}
                                        </span>
                                        <span>{step.text}</span>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* PROPOSED CHANGES DIFF CARD (appears cleanly at frame 370) */}
                        {frame >= 370 && (
                          <div
                            style={{
                              borderRadius: 8,
                              border: `1px solid ${isApplied ? 'rgba(45, 164, 78, 0.45)' : COLORS.borderModal}`,
                              background: '#0e1116',
                              overflow: 'hidden',
                              opacity: diffAppear,
                              transform: `translateY(${interpolate(diffAppear, [0, 1], [12, 0])}px)`,
                            }}
                          >
                            {/* Diff Header Bar (height 42px) */}
                            <div
                              style={{
                                height: 42,
                                padding: '0 12px',
                                background: '#131720',
                                borderBottom: `1px solid ${COLORS.borderHairline}`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                              }}
                            >
                              <span
                                style={{
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: COLORS.textPrimary,
                                }}
                              >
                                {isApplied
                                  ? 'Applied Changes'
                                  : 'Proposed Changes (deletions unchecked by default)'}
                              </span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                {!isApplied && (
                                  <span
                                    style={{
                                      fontSize: 11,
                                      fontWeight: 500,
                                      color: COLORS.textSecondary,
                                      padding: '4px 9px',
                                      borderRadius: 6,
                                      border: `1px solid ${COLORS.borderCard}`,
                                      background: '#171c28',
                                    }}
                                  >
                                    Toggle all deletions
                                  </span>
                                )}
                                <span
                                  style={{
                                    width: 106,
                                    height: 28,
                                    borderRadius: 6,
                                    background: isApplied ? '#2da44e' : COLORS.accent,
                                    color: '#ffffff',
                                    fontSize: 11.5,
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    boxShadow: isApplied
                                      ? '0 0 22px rgba(45, 164, 78, 0.7)'
                                      : '0 0 14px rgba(94, 106, 210, 0.35)',
                                    transform: isApplied
                                      ? `scale(${interpolate(appliedSpring, [0, 0.5, 1], [0.92, 1.06, 1])})`
                                      : 'scale(1)',
                                  }}
                                >
                                  {isApplied ? 'Applied ✓' : 'Apply Selected'}
                                </span>
                              </div>
                            </div>

                            {/* Section Row: ~ EDIT Backend Implementation */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '8px 12px',
                                background: '#121620',
                                borderBottom: `1px solid ${COLORS.borderHairline}`,
                                fontSize: 12.5,
                              }}
                            >
                              <span
                                style={{
                                  width: 14,
                                  height: 14,
                                  borderRadius: 3,
                                  background: isApplied ? '#2da44e' : COLORS.accent,
                                  color: '#fff',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                ✓
                              </span>
                              <span
                                style={{
                                  fontFamily: MONO_FAMILY,
                                  fontWeight: 700,
                                  fontSize: 11.5,
                                  color: '#5e6ad2',
                                }}
                              >
                                ~ EDIT
                              </span>
                              <span style={{ fontWeight: 600, color: COLORS.textPrimary }}>
                                Backend Implementation (ASP.NET Core)
                              </span>
                            </div>

                            {/* Task Row 1: + CREATE QA Sign-off (@Sara, Scheduled) */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 9,
                                padding: '8px 12px 8px 28px',
                                borderBottom: `1px solid ${COLORS.borderHairline}`,
                              }}
                            >
                              <span
                                style={{
                                  width: 14,
                                  height: 14,
                                  marginTop: 2,
                                  borderRadius: 3,
                                  background: isApplied ? '#2da44e' : COLORS.accent,
                                  color: '#fff',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                ✓
                              </span>
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                                  <span
                                    style={{
                                      fontFamily: MONO_FAMILY,
                                      fontWeight: 700,
                                      fontSize: 11,
                                      color: '#2da44e',
                                    }}
                                  >
                                    + CREATE
                                  </span>
                                  <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textPrimary }}>
                                    Run End-to-End QA &amp; Regression Pass
                                  </span>
                                </div>
                                <div style={{ fontSize: 11, color: COLORS.textSecondary, marginTop: 2 }}>
                                  Full API contract validation and pre-release regression sweep.
                                </div>
                                <div style={{ display: 'flex', gap: 6, marginTop: 5 }}>
                                  <span
                                    style={{
                                      fontSize: 10,
                                      padding: '1px 7px',
                                      borderRadius: 999,
                                      background: 'rgba(138,147,162,0.14)',
                                      color: '#b4bcc9',
                                      border: '1px solid rgba(138,147,162,0.28)',
                                    }}
                                  >
                                    Pending
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 10,
                                      padding: '1px 7px',
                                      borderRadius: 999,
                                      background: '#161b26',
                                      color: '#c5cef8',
                                      border: `1px solid ${COLORS.borderCard}`,
                                    }}
                                  >
                                    @Sara
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 10,
                                      padding: '1px 7px',
                                      borderRadius: 999,
                                      background: 'rgba(217,155,38,0.12)',
                                      color: '#e8bc66',
                                      border: '1px solid rgba(217,155,38,0.34)',
                                    }}
                                  >
                                    Dec 11, 10:00 AM
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Task Row 2: + CREATE Weekly Release Sync (Recurring!) */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: 9,
                                padding: '8px 12px 8px 28px',
                                borderBottom: `1px solid ${COLORS.borderHairline}`,
                              }}
                            >
                              <span
                                style={{
                                  width: 14,
                                  height: 14,
                                  marginTop: 2,
                                  borderRadius: 3,
                                  background: isApplied ? '#2da44e' : COLORS.accent,
                                  color: '#fff',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  flexShrink: 0,
                                }}
                              >
                                ✓
                              </span>
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                                  <span
                                    style={{
                                      fontFamily: MONO_FAMILY,
                                      fontWeight: 700,
                                      fontSize: 11,
                                      color: '#2da44e',
                                    }}
                                  >
                                    + CREATE
                                  </span>
                                  <span style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textPrimary }}>
                                    Weekly Release Readiness Sync
                                  </span>
                                </div>
                                <div style={{ fontSize: 11, color: COLORS.textSecondary, marginTop: 2 }}>
                                  Automated recurring checkpoint with backend &amp; QA owners.
                                </div>
                                <div style={{ display: 'flex', gap: 6, marginTop: 5 }}>
                                  <span
                                    style={{
                                      fontSize: 10,
                                      padding: '1px 7px',
                                      borderRadius: 999,
                                      background: 'rgba(138,147,162,0.14)',
                                      color: '#b4bcc9',
                                      border: '1px solid rgba(138,147,162,0.28)',
                                    }}
                                  >
                                    Pending
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 10,
                                      padding: '1px 7px',
                                      borderRadius: 999,
                                      background: '#161b26',
                                      color: '#c5cef8',
                                      border: `1px solid ${COLORS.borderCard}`,
                                    }}
                                  >
                                    @Ahmed
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 10,
                                      padding: '1px 7px',
                                      borderRadius: 999,
                                      background: 'rgba(217,155,38,0.12)',
                                      color: '#e8bc66',
                                      border: '1px solid rgba(217,155,38,0.34)',
                                    }}
                                  >
                                    Dec 11, 09:00 AM ↻ Weekly
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Task Row 3: - DELETE Legacy Stub (UNCHECKED BY DEFAULT!) */}
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 9,
                                padding: '8px 12px 8px 28px',
                                background: 'rgba(229, 83, 75, 0.08)',
                              }}
                            >
                              <span
                                style={{
                                  width: 14,
                                  height: 14,
                                  borderRadius: 3,
                                  border: '1.5px solid rgba(229, 83, 75, 0.65)',
                                  background: '#141114',
                                  flexShrink: 0,
                                }}
                              />
                              <span
                                style={{
                                  fontFamily: MONO_FAMILY,
                                  fontWeight: 700,
                                  fontSize: 11,
                                  color: '#e5534b',
                                }}
                              >
                                - DELETE
                              </span>
                              <span style={{ fontSize: 12.5, fontWeight: 500, color: '#e3b3b0' }}>
                                Legacy Mock Queue Stub
                              </span>
                              <span
                                style={{
                                  marginLeft: 'auto',
                                  fontSize: 10,
                                  color: '#e5534b',
                                  opacity: 0.9,
                                }}
                              >
                                Unchecked by default
                              </span>
                            </div>

                            {/* Transactional Summary Footer after Apply */}
                            {isApplied && (
                              <div
                                style={{
                                  padding: '7px 12px',
                                  fontSize: 11.5,
                                  color: '#7ee787',
                                  borderTop: `1px solid ${COLORS.borderHairline}`,
                                  background: '#101714',
                                }}
                              >
                                Created 0 section(s), 2 task(s); updated 1 section(s), 0 task(s);
                                deleted 0 task(s).
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Modal Input Footer */}
                      <div
                        style={{
                          padding: '10px 16px',
                          borderTop: `1px solid ${COLORS.borderHairline}`,
                          background: '#131721',
                          display: 'flex',
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            flex: 1,
                            height: 34,
                            padding: '0 12px',
                            borderRadius: 7,
                            background: COLORS.bgInput,
                            border: `1px solid ${COLORS.borderCard}`,
                            display: 'flex',
                            alignItems: 'center',
                            fontSize: 12,
                            color: COLORS.textMuted,
                          }}
                        >
                          Describe tasks or changes you want to plan...
                        </div>
                        <div
                          style={{
                            height: 34,
                            padding: '0 16px',
                            borderRadius: 7,
                            background: COLORS.accent,
                            opacity: frame >= 138 && !thinkingDone ? 0.55 : 1,
                            color: '#ffffff',
                            fontSize: 12.5,
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                          }}
                        >
                          {frame >= 138 && !thinkingDone ? 'Thinking...' : 'Generate'}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Spotlight 1: Live SSE Reasoning Card */}
                  <SpotlightBox
                    x={374}
                    y={219}
                    width={692}
                    height={140}
                    startFrame={156}
                    endFrame={354}
                    radius={10}
                  />

                  {/* Spotlight 2: Proposed Changes Diff Card */}
                  <SpotlightBox
                    x={374}
                    y={264}
                    width={692}
                    height={272}
                    startFrame={388}
                    endFrame={620}
                    radius={10}
                  />

                  {/* Spotlight 3: Apply Selected button right before click */}
                  <SpotlightBox
                    x={942}
                    y={270}
                    width={114}
                    height={34}
                    startFrame={624}
                    endFrame={735}
                    accent="#2da44e"
                    radius={8}
                  />

                  <AnimatedCursor
                    x={cursorX}
                    y={cursorY}
                    clicking={clicking}
                    clickProgress={clickProgress}
                    opacity={cursorOpacity}
                  />
                </div>

                {/* Floating Feature Annotation Pills */}
                <FloatingCallout
                  label="Transparent Reasoning"
                  sublabel="See clear high-level planning steps in real time before any change is proposed."
                  x={34}
                  y={692}
                  startFrame={170}
                  endFrame={355}
                />

                <FloatingCallout
                  label="Safe by Default"
                  sublabel="Choose exactly what to keep — deletions stay unchecked unless you opt in."
                  x={34}
                  y={692}
                  startFrame={396}
                  endFrame={658}
                  dotColor="#2da44e"
                />

                {/* Transactional Apply Toast Overlay after clicking Apply Selected */}
                {isApplied && (
                  <div
                    style={{
                      position: 'absolute',
                      right: 32,
                      bottom: 28,
                      background: 'rgba(16, 23, 20, 0.95)',
                      border: '1px solid rgba(45, 164, 78, 0.58)',
                      borderRadius: 12,
                      padding: '13px 18px',
                      boxShadow: '0 18px 46px rgba(0,0,0,0.78)',
                      zIndex: 140,
                      opacity: appliedSpring,
                      transform: `translateY(${interpolate(appliedSpring, [0, 1], [18, 0])}px)`,
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 700, color: '#7ee787', marginBottom: 3 }}>
                      ✦ Applied to Board · Synced Live
                    </div>
                    <div style={{ fontSize: 12.5, color: COLORS.textSecondary }}>
                      2 scheduled tasks added &amp; 1 deletion safely skipped — updated live for your
                      team.
                    </div>
                  </div>
                )}
              </div>
            </AppWindowFrame>
          </div>
        </div>
      </ObsidianStage>
    </AbsoluteFill>
  );
};
