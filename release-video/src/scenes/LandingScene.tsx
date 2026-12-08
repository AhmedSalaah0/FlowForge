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
import {
  AnimatedCursor,
  AppWindowFrame,
  KineticBanner,
  ObsidianStage,
} from '../components/AppChrome';
import { BrandMark } from '../components/BrandMark';
import { FloatingCallout, SpotlightBox } from '../components/SpotlightCallout';

const BENTO_FEATURES = [
  {
    title: 'Preview & Apply AI Assistant',
    desc: 'Proposes structured section and task diffs you selectively approve — never blind edits.',
    iconKey: 'spark',
  },
  {
    title: 'Drag-and-Drop Precision',
    desc: 'Custom sections and decimal-precision task reordering that stays fast and conflict-free.',
    iconKey: 'grid',
  },
  {
    title: 'Real-Time Sync & Notifications',
    desc: 'Powered by SignalR. Task updates, invites, and reminders stream live to your team.',
    iconKey: 'bell',
  },
  {
    title: 'Scheduled & Recurring Tasks',
    desc: 'Automate daily, weekly, bi-weekly, or monthly routines with reliable background reminders.',
    iconKey: 'clock',
  },
  {
    title: 'Roles & Project Visibility',
    desc: 'Creator, Moderator, and Member permissions with one-click Private/Public toggles.',
    iconKey: 'users',
  },
  {
    title: 'Focused, Distraction-Free UI',
    desc: 'Minimal Dark Slate workspace engineered for high contrast and zero visual clutter.',
    iconKey: 'lock',
  },
] as const;

const BentoIcon: React.FC<{ iconKey: (typeof BENTO_FEATURES)[number]['iconKey'] }> = ({
  iconKey,
}) => {
  const props = {
    width: 17,
    height: 17,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: '#9ba5f6',
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  switch (iconKey) {
    case 'spark':
      return (
        <svg {...props}>
          <path d="M12 3l1.9 5.8L20 10.7l-5 3.8L16.8 21 12 17.4 7.2 21 9 14.5l-5-3.8 6.1-1.9L12 3z" />
        </svg>
      );
    case 'grid':
      return (
        <svg {...props}>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
        </svg>
      );
    case 'bell':
      return (
        <svg {...props}>
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case 'users':
      return (
        <svg {...props}>
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...props}>
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      );
  }
};

const PROVIDERS = [
  'OpenRouter',
  'OpenAI',
  'Google Gemini',
  'Anthropic Claude',
  'Custom OpenAI-Compatible',
];

/**
 * Scene 2: Brand-New Public Landing Page & Live Interactive Demo (0:08 – 0:16, 480 frames)
 * Pixel-faithful 60fps render of FlowForge.UI/Views/Home/Index.cshtml + landing.css:
 *   0–130:   3D keynote reveal of the new public "/" hero ("Plan projects at the speed of thought.")
 *   130–345: Smooth scroll to Interactive Showcase -> cursor clicks "Apply Selected (2)" ->
 *            2 new tasks (@Sara + Recurring Weekly) animate live onto the Launch Checklist!
 *   345–480: Smooth scroll reveal of Features Bento Grid & AI Architecture BYOK provider chips
 */
export const LandingScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [452, 480], [1, 0], { extrapolateLeft: 'clamp' });

  // 3D keynote window entrance
  const winEnter = spring({
    frame: Math.max(0, frame - 8),
    fps,
    config: { damping: 18, stiffness: 86, mass: 0.95 },
  });
  const rotateX = interpolate(winEnter, [0, 1], [13, 0]);
  const rotateY = interpolate(winEnter, [0, 1], [7, 0]);
  const winY = interpolate(winEnter, [0, 1], [76, 0]);

  // Smooth scroll inside the landing page:
  // 0 -> 305px (centers Interactive Showcase) -> 835px (reveals Bento Grid + BYOK Spotlight)
  const scrollToShowcase = interpolate(frame, [102, 168], [0, 305], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const scrollToFeatures = interpolate(frame, [345, 428], [0, 530], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const scrollY = scrollToShowcase + scrollToFeatures;

  // Cursor glides onto "Apply Selected (2)" button inside the Interactive Showcase and clicks at frame 246
  const cursorMove = spring({
    frame: Math.max(0, frame - 172),
    fps,
    config: { damping: 18, stiffness: 76 },
  });
  const cursorX = interpolate(cursorMove, [0, 1], [860, 1184]);
  const cursorY = interpolate(cursorMove, [0, 1], [610, 774]);
  const cursorOpacity =
    interpolate(frame, [160, 182], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) *
    interpolate(frame, [328, 352], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const isClicking = frame >= 242 && frame <= 254;
  const clickProgress = interpolate(frame, [244, 282], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const isApplied = frame >= 252;
  const newTask1Spring = spring({
    frame: Math.max(0, frame - 254),
    fps,
    config: { damping: 17, stiffness: 120 },
  });
  const newTask2Spring = spring({
    frame: Math.max(0, frame - 266),
    fps,
    config: { damping: 17, stiffness: 120 },
  });

  const bannerPhase = frame < 145 ? 0 : frame < 345 ? 1 : 2;
  const banner =
    bannerPhase === 0
      ? {
          eyebrow: 'New Public Landing Experience',
          title: 'First impression, elevated.',
          subtitle:
            'A brand-new public home page built to explain and demonstrate FlowForge V2 in seconds.',
        }
      : bannerPhase === 1
      ? {
          eyebrow: 'Interactive Live Preview',
          title: 'Try Preview & Apply live.',
          subtitle:
            'Test the AI assistant directly on the home page before even creating an account.',
        }
      : {
          eyebrow: 'Everything in One Place',
          title: 'Built for teams. Open to your AI.',
          subtitle:
            'Drag-and-drop boards, live team sync, recurring schedules, and 5 supported AI providers.',
        };

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
      <ObsidianStage
        glowX={bannerPhase === 1 ? '58%' : '50%'}
        glowY="28%"
        glowOpacity={0.28}
      >
        {/* Top Kinetic Banner */}
        <div style={{ position: 'absolute', top: 36, left: 0, right: 0, zIndex: 25 }}>
          <KineticBanner
            key={bannerPhase}
            eyebrow={banner.eyebrow}
            title={banner.title}
            subtitle={banner.subtitle}
            delay={bannerPhase === 0 ? 4 : bannerPhase === 1 ? 146 : 346}
          />
        </div>

        {/* Browser Window framing the exact FlowForge V2 Public Landing Page */}
        <div
          style={{
            position: 'absolute',
            top: 230,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            perspective: 1850,
          }}
        >
          <div
            style={{
              transform: `translateY(${winY}px) scale(0.95) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
              transformOrigin: 'center 35%',
            }}
          >
            <AppWindowFrame url="flowforge.runasp.net" width={1440} height={846}>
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
                {/* Sticky 50px Anonymous Landing Navbar (exact _Layout.cshtml) */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: 50,
                    zIndex: 50,
                    background: 'rgba(11, 13, 16, 0.94)',
                    borderBottom: `1px solid ${COLORS.borderHairline}`,
                    padding: '0 28px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backdropFilter: 'blur(8px)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <BrandMark size={26} glowIntensity={0.18} uid="landing-nav" />
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 600,
                          letterSpacing: '-0.02em',
                          color: COLORS.textPrimary,
                        }}
                      >
                        FlowForge
                      </span>
                    </div>
                    <span style={{ width: 1, height: 18, background: COLORS.borderHairline }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {['Features', 'AI Assistant', 'How it works'].map((navItem) => (
                        <span
                          key={navItem}
                          style={{
                            fontSize: 13,
                            fontWeight: 500,
                            color: COLORS.textSecondary,
                            padding: '4px 10px',
                          }}
                        >
                          {navItem}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: 13, fontWeight: 500, color: COLORS.textSecondary }}>
                      Sign in
                    </span>
                    <span
                      style={{
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: '#ffffff',
                        background: COLORS.accent,
                        padding: '5px 12px',
                        borderRadius: 6,
                      }}
                    >
                      Register
                    </span>
                  </div>
                </div>

                {/* Scrolling Landing Page Body */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: 1440,
                    transform: `translateY(${-scrollY}px)`,
                    background:
                      'radial-gradient(900px 460px at 50% -40px, rgba(94, 106, 210, 0.17), transparent 68%), radial-gradient(620px 360px at 85% 240px, rgba(45, 164, 78, 0.06), transparent 70%), #0b0d10',
                  }}
                >
                  {/* Subtle Landing Grid Overlay */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 50,
                      left: 0,
                      right: 0,
                      height: 600,
                      backgroundImage:
                        'linear-gradient(to right, rgba(255, 255, 255, 0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.025) 1px, transparent 1px)',
                      backgroundSize: '48px 48px',
                      maskImage:
                        'radial-gradient(ellipse 75% 70% at 50% 25%, #000 35%, transparent 100%)',
                      WebkitMaskImage:
                        'radial-gradient(ellipse 75% 70% at 50% 25%, #000 35%, transparent 100%)',
                      pointerEvents: 'none',
                    }}
                  />

                  {/* HERO SECTION (exact height 392px below 50px navbar -> Showcase starts cleanly at y=442) */}
                  <div
                    style={{
                      paddingTop: 94,
                      height: 442,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      textAlign: 'center',
                      boxSizing: 'border-box',
                    }}
                  >
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '5px 12px',
                        borderRadius: 999,
                        background: 'rgba(94, 106, 210, 0.12)',
                        border: '1px solid rgba(94, 106, 210, 0.32)',
                        color: '#b7c0fa',
                        fontSize: 12,
                        fontWeight: 500,
                        marginBottom: 18,
                      }}
                    >
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: COLORS.accentHover,
                          boxShadow: '0 0 10px rgba(110, 122, 226, 0.8)',
                        }}
                      />
                      AI Task Assistant · Real-Time Boards · Team Workspaces
                    </div>

                    <div
                      style={{
                        maxWidth: 780,
                        fontSize: 54,
                        fontWeight: 700,
                        lineHeight: 1.08,
                        letterSpacing: '-0.035em',
                        color: COLORS.textPrimary,
                        marginBottom: 14,
                      }}
                    >
                      Plan projects at the{' '}
                      <span
                        style={{
                          background:
                            'linear-gradient(125deg, #ffffff 10%, #c5cef8 55%, #7c87eb 100%)',
                          WebkitBackgroundClip: 'text',
                          WebkitTextFillColor: 'transparent',
                        }}
                      >
                        speed of thought.
                      </span>
                    </div>

                    <div
                      style={{
                        maxWidth: 620,
                        fontSize: 15,
                        lineHeight: 1.55,
                        color: COLORS.textSecondary,
                        marginBottom: 22,
                      }}
                    >
                      FlowForge combines crisp drag-and-drop task boards, live SignalR collaboration,
                      recurring schedules, and an AI assistant that proposes structured changes you
                      review before applying.
                    </div>

                    <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
                      <div
                        style={{
                          height: 40,
                          padding: '0 18px',
                          borderRadius: 8,
                          background: COLORS.accent,
                          color: '#fff',
                          fontSize: 13.5,
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        Get started free →
                      </div>
                      <div
                        style={{
                          height: 40,
                          padding: '0 18px',
                          borderRadius: 8,
                          background: 'transparent',
                          border: `1px solid ${COLORS.borderCardHover}`,
                          color: COLORS.textPrimary,
                          fontSize: 13.5,
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                      >
                        Sign in
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        gap: 20,
                        fontSize: 12,
                        color: COLORS.textMuted,
                      }}
                    >
                      <span>✓ Free to start</span>
                      <span>✓ Real-time SignalR sync</span>
                      <span>✓ Bring Your Own AI Key (BYOK)</span>
                    </div>
                  </div>

                  {/* INTERACTIVE PRODUCT SHOWCASE (exact y=442, width=1100, left=170, height=372) */}
                  <div style={{ width: 1100, margin: '0 auto' }}>
                    <div
                      style={{
                        height: 372,
                        background: 'linear-gradient(180deg, #131720 0%, #0e1117 100%)',
                        border: `1px solid ${COLORS.borderCardHover}`,
                        borderRadius: 14,
                        boxShadow:
                          '0 24px 64px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(255, 255, 255, 0.03) inset',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      {/* Showcase Topbar (44px) */}
                      <div
                        style={{
                          height: 44,
                          padding: '0 16px',
                          background: '#0d1016',
                          borderBottom: `1px solid ${COLORS.borderHairline}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexShrink: 0,
                        }}
                      >
                        <div style={{ display: 'flex', gap: 6 }}>
                          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#252b38' }} />
                          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#252b38' }} />
                          <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#252b38' }} />
                        </div>
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 8,
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: COLORS.textPrimary,
                          }}
                        >
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: 3,
                              background: COLORS.accent,
                            }}
                          />
                          Product Launch v2.0
                        </div>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <span
                            style={{
                              fontSize: 11,
                              padding: '2px 8px',
                              borderRadius: 999,
                              border: `1px solid ${COLORS.borderCard}`,
                              background: '#141822',
                              color: COLORS.textSecondary,
                            }}
                          >
                            4 Members
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              padding: '2px 8px',
                              borderRadius: 999,
                              border: '1px solid rgba(45, 164, 78, 0.35)',
                              background: 'rgba(45, 164, 78, 0.12)',
                              color: '#7ee787',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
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
                            Live Sync
                          </span>
                        </div>
                      </div>

                      {/* Showcase 2-Column Body (328px) */}
                      <div
                        style={{
                          flex: 1,
                          display: 'grid',
                          gridTemplateColumns: '630px 470px',
                        }}
                      >
                        {/* Left: Mock Board */}
                        <div
                          style={{
                            padding: 18,
                            borderRight: `1px solid ${COLORS.borderHairline}`,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 14,
                          }}
                        >
                          {/* Section 1: Backend & Infrastructure */}
                          <div
                            style={{
                              background: COLORS.bgSection,
                              border: `1px solid ${COLORS.borderSection}`,
                              borderRadius: 10,
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '8px 12px',
                                borderBottom: `1px solid ${COLORS.borderHairline}`,
                                fontSize: 12,
                                fontWeight: 600,
                                color: COLORS.textPrimary,
                              }}
                            >
                              <span>Backend &amp; Infrastructure</span>
                              <span
                                style={{
                                  fontSize: 11,
                                  color: COLORS.textMuted,
                                  background: '#161a24',
                                  padding: '1px 7px',
                                  borderRadius: 999,
                                }}
                              >
                                2
                              </span>
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '8px 12px',
                                borderBottom: `1px solid ${COLORS.borderRow}`,
                                fontSize: 12.5,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                                <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#2da44e' }} />
                                <span style={{ color: COLORS.textCompleted, textDecoration: 'line-through' }}>
                                  Set up SignalR notification hub
                                </span>
                              </div>
                              <span
                                style={{
                                  fontSize: 10.5,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  border: `1px solid ${COLORS.borderCard}`,
                                  background: '#141821',
                                  color: COLORS.textSecondary,
                                }}
                              >
                                @Ahmed
                              </span>
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '8px 12px',
                                fontSize: 12.5,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                                <span
                                  style={{
                                    width: 9,
                                    height: 9,
                                    borderRadius: '50%',
                                    background: COLORS.accent,
                                    boxShadow: '0 0 0 3px rgba(94,106,210,0.22)',
                                  }}
                                />
                                <span style={{ color: COLORS.textPrimary }}>
                                  Add per-user encrypted AI settings
                                </span>
                              </div>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <span
                                  style={{
                                    fontSize: 10.5,
                                    padding: '2px 7px',
                                    borderRadius: 999,
                                    border: `1px solid ${COLORS.borderCard}`,
                                    background: '#141821',
                                    color: COLORS.textSecondary,
                                  }}
                                >
                                  @Ahmed
                                </span>
                                <span
                                  style={{
                                    fontSize: 10.5,
                                    padding: '2px 7px',
                                    borderRadius: 999,
                                    border: '1px solid rgba(217, 155, 38, 0.32)',
                                    background: 'rgba(217, 155, 38, 0.1)',
                                    color: '#e8bc66',
                                  }}
                                >
                                  Dec 4 · 14:00
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Section 2: Launch Checklist (receives 2 live tasks on click!) */}
                          <div
                            style={{
                              background: COLORS.bgSection,
                              border: `1px solid ${isApplied ? 'rgba(94, 106, 210, 0.45)' : COLORS.borderSection}`,
                              borderRadius: 10,
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '8px 12px',
                                borderBottom: `1px solid ${COLORS.borderHairline}`,
                                fontSize: 12,
                                fontWeight: 600,
                                color: COLORS.textPrimary,
                              }}
                            >
                              <span>Launch Checklist</span>
                              <span
                                style={{
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: isApplied ? '#7ee787' : COLORS.textMuted,
                                  background: isApplied ? 'rgba(45,164,78,0.16)' : '#161a24',
                                  padding: '1px 7px',
                                  borderRadius: 999,
                                }}
                              >
                                {isApplied ? '3' : '1'}
                              </span>
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '8px 12px',
                                borderBottom: isApplied ? `1px solid ${COLORS.borderRow}` : 'none',
                                fontSize: 12.5,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                                <span
                                  style={{
                                    width: 9,
                                    height: 9,
                                    borderRadius: '50%',
                                    border: `1.5px solid ${COLORS.statusPending}`,
                                  }}
                                />
                                <span style={{ color: COLORS.textPrimary }}>
                                  Publish release notes &amp; changelog
                                </span>
                              </div>
                              <span
                                style={{
                                  fontSize: 10.5,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  border: `1px solid ${COLORS.borderCard}`,
                                  background: '#141821',
                                  color: COLORS.textSecondary,
                                }}
                              >
                                @Omar
                              </span>
                            </div>

                            {/* Live Applied Task 1 */}
                            {isApplied && (
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  padding: '8px 12px',
                                  borderBottom: `1px solid ${COLORS.borderRow}`,
                                  fontSize: 12.5,
                                  background: 'rgba(94, 106, 210, 0.1)',
                                  opacity: newTask1Spring,
                                  transform: `translateY(${interpolate(newTask1Spring, [0, 1], [-8, 0])}px)`,
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                                  <span
                                    style={{
                                      width: 9,
                                      height: 9,
                                      borderRadius: '50%',
                                      border: `1.5px solid ${COLORS.statusPending}`,
                                    }}
                                  />
                                  <span style={{ color: COLORS.textPrimary }}>
                                    Run end-to-end QA &amp; regression pass
                                  </span>
                                </div>
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <span
                                    style={{
                                      fontSize: 10.5,
                                      padding: '2px 7px',
                                      borderRadius: 999,
                                      border: `1px solid ${COLORS.borderCard}`,
                                      background: '#141821',
                                      color: COLORS.textSecondary,
                                    }}
                                  >
                                    @Sara
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 10.5,
                                      padding: '2px 7px',
                                      borderRadius: 999,
                                      border: '1px solid rgba(217, 155, 38, 0.32)',
                                      background: 'rgba(217, 155, 38, 0.1)',
                                      color: '#e8bc66',
                                    }}
                                  >
                                    Dec 6 · 10:00
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Live Applied Task 2 */}
                            {isApplied && (
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  padding: '8px 12px',
                                  fontSize: 12.5,
                                  background: 'rgba(94, 106, 210, 0.1)',
                                  opacity: newTask2Spring,
                                  transform: `translateY(${interpolate(newTask2Spring, [0, 1], [-8, 0])}px)`,
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                                  <span
                                    style={{
                                      width: 9,
                                      height: 9,
                                      borderRadius: '50%',
                                      border: `1.5px solid ${COLORS.statusPending}`,
                                    }}
                                  />
                                  <span style={{ color: COLORS.textPrimary }}>
                                    Weekly release readiness sync
                                  </span>
                                </div>
                                <div style={{ display: 'flex', gap: 6 }}>
                                  <span
                                    style={{
                                      fontSize: 10.5,
                                      padding: '2px 7px',
                                      borderRadius: 999,
                                      border: `1px solid ${COLORS.borderCard}`,
                                      background: '#141821',
                                      color: COLORS.textSecondary,
                                    }}
                                  >
                                    @Team
                                  </span>
                                  <span
                                    style={{
                                      fontSize: 10.5,
                                      padding: '2px 7px',
                                      borderRadius: 999,
                                      border: '1px solid rgba(217, 155, 38, 0.32)',
                                      background: 'rgba(217, 155, 38, 0.1)',
                                      color: '#e8bc66',
                                    }}
                                  >
                                    Fri 09:00 ↻ Weekly
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right: Interactive AI Preview & Apply Panel */}
                        <div
                          style={{
                            padding: 18,
                            background: '#0d1016',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                          }}
                        >
                          <div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingBottom: 10,
                                borderBottom: `1px solid ${COLORS.borderHairline}`,
                              }}
                            >
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 7,
                                  fontSize: 12.5,
                                  fontWeight: 600,
                                  color: COLORS.textPrimary,
                                }}
                              >
                                <span style={{ color: COLORS.accent }}>✦</span> AI Task Assistant
                              </span>
                              <span
                                style={{
                                  fontSize: 11,
                                  padding: '2px 8px',
                                  borderRadius: 999,
                                  border: `1px solid ${COLORS.borderCard}`,
                                  background: '#141822',
                                  color: COLORS.textSecondary,
                                }}
                              >
                                Preview &amp; Apply
                              </span>
                            </div>

                            <div
                              style={{
                                marginTop: 10,
                                padding: '9px 11px',
                                borderRadius: 8,
                                background: '#181d29',
                                border: `1px solid ${COLORS.borderCard}`,
                                fontSize: 11.5,
                                lineHeight: 1.45,
                                color: COLORS.textPrimary,
                              }}
                            >
                              &ldquo;Add QA sign-off for Sara in Launch Checklist, plus a recurring
                              weekly Friday release sync.&rdquo;
                            </div>

                            <div
                              style={{
                                marginTop: 10,
                                padding: '10px 11px',
                                borderRadius: 8,
                                background: COLORS.bgSection,
                                border: `1px solid ${COLORS.borderCard}`,
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 7,
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  fontSize: 11,
                                  fontWeight: 600,
                                  color: COLORS.textSecondary,
                                }}
                              >
                                <span>Proposed changes</span>
                                <span style={{ color: COLORS.textMuted, fontWeight: 500 }}>
                                  Select to apply
                                </span>
                              </div>

                              {[
                                {
                                  title: 'Run end-to-end QA & regression pass',
                                  sub: 'Launch Checklist · @Sara · Dec 6',
                                },
                                {
                                  title: 'Weekly release readiness sync',
                                  sub: 'Launch Checklist · Recurring Weekly',
                                },
                              ].map((op) => (
                                <div
                                  key={op.title}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    gap: 8,
                                    padding: '6px 8px',
                                    borderRadius: 6,
                                    background: '#131722',
                                    border: `1px solid ${COLORS.borderHairline}`,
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
                                    <div style={{ fontSize: 11.5, color: COLORS.textPrimary }}>
                                      <span
                                        style={{
                                          fontFamily: MONO_FAMILY,
                                          fontSize: 10.5,
                                          fontWeight: 700,
                                          color: '#2da44e',
                                          marginRight: 5,
                                        }}
                                      >
                                        + CREATE
                                      </span>
                                      {op.title}
                                    </div>
                                    <div style={{ fontSize: 10.5, color: COLORS.textMuted }}>
                                      {op.sub}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Footer Status & Apply Button */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              paddingTop: 6,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 11.5,
                                fontWeight: isApplied ? 600 : 400,
                                color: isApplied ? '#7ee787' : COLORS.textMuted,
                              }}
                            >
                              {isApplied ? 'Applied 2 tasks to board' : 'Try it: preview updates live'}
                            </span>
                            <div
                              style={{
                                height: 28,
                                padding: '0 12px',
                                borderRadius: 6,
                                background: isApplied ? '#2da44e' : COLORS.accent,
                                color: '#fff',
                                fontSize: 11.5,
                                fontWeight: 600,
                                display: 'inline-flex',
                                alignItems: 'center',
                                boxShadow: isApplied
                                  ? '0 0 18px rgba(45, 164, 78, 0.55)'
                                  : '0 0 14px rgba(94, 106, 210, 0.35)',
                              }}
                            >
                              {isApplied ? 'Applied ✓' : 'Apply Selected (2)'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* FEATURES BENTO GRID & AI ARCHITECTURE SECTION (revealed on Beat 3 scroll) */}
                  <div
                    style={{
                      width: 1100,
                      margin: '54px auto 0',
                      paddingTop: 42,
                      borderTop: `1px solid ${COLORS.borderHairline}`,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11.5,
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        color: '#8c96ef',
                        marginBottom: 6,
                      }}
                    >
                      Features
                    </div>
                    <div
                      style={{
                        fontSize: 30,
                        fontWeight: 700,
                        letterSpacing: '-0.03em',
                        color: COLORS.textPrimary,
                        marginBottom: 22,
                      }}
                    >
                      Everything your team needs to move from idea to done.
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: 14,
                      }}
                    >
                      {BENTO_FEATURES.map((feat) => (
                        <div
                          key={feat.title}
                          style={{
                            background: COLORS.bgCard,
                            border: `1px solid ${COLORS.borderCard}`,
                            borderRadius: 12,
                            padding: 18,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 9,
                          }}
                        >
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 8,
                              background: 'rgba(94, 106, 210, 0.12)',
                              border: '1px solid rgba(94, 106, 210, 0.28)',
                              color: '#9ba5f6',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 15,
                            }}
                          >
                            <BentoIcon iconKey={feat.iconKey} />
                          </div>
                          <div style={{ fontSize: 14.5, fontWeight: 600, color: COLORS.textPrimary }}>
                            {feat.title}
                          </div>
                          <div style={{ fontSize: 12.5, lineHeight: 1.5, color: COLORS.textSecondary }}>
                            {feat.desc}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* AI Architecture BYOK Provider Bar */}
                    <div
                      style={{
                        marginTop: 22,
                        padding: '18px 22px',
                        borderRadius: 14,
                        background:
                          'linear-gradient(180deg, rgba(94, 106, 210, 0.1) 0%, #101318 100%)',
                        border: '1px solid rgba(94, 106, 210, 0.4)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 16,
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: '#c5cef8',
                            textTransform: 'uppercase',
                            letterSpacing: '0.08em',
                            marginBottom: 4,
                          }}
                        >
                          Bring Your Own Key · Live Models · Transparent Reasoning
                        </div>
                        <div style={{ fontSize: 17, fontWeight: 600, color: COLORS.textPrimary }}>
                          Connect your personal API key across 5 supported AI providers
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                        {PROVIDERS.map((p) => (
                          <span
                            key={p}
                            style={{
                              fontSize: 11.5,
                              fontWeight: 500,
                              padding: '5px 10px',
                              borderRadius: 7,
                              background: '#141822',
                              border: '1px solid rgba(110, 122, 226, 0.3)',
                              color: '#d4daf0',
                            }}
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Luminous focus ring around Interactive Showcase during Beat 2 */}
                  <SpotlightBox
                    x={168}
                    y={440}
                    width={1104}
                    height={376}
                    startFrame={156}
                    endFrame={342}
                    accent={isApplied ? '#2da44e' : COLORS.accentHover}
                    radius={15}
                  />

                  {/* Animated Cursor clicking "Apply Selected (2)" */}
                  <AnimatedCursor
                    x={cursorX}
                    y={cursorY}
                    clicking={isClicking}
                    clickProgress={clickProgress}
                    opacity={cursorOpacity}
                  />
                </div>

                {/* Floating Callout Pill */}
                <FloatingCallout
                  label="Try It Instantly"
                  sublabel="Click Apply Selected on the home page to watch tasks & schedules appear live."
                  x={42}
                  y={696}
                  startFrame={178}
                  endFrame={342}
                  dotColor={isApplied ? '#2da44e' : COLORS.accentHover}
                />
              </div>
            </AppWindowFrame>
          </div>
        </div>
      </ObsidianStage>
    </AbsoluteFill>
  );
};
