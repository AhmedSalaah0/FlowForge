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
  FlowForgeNavbar,
  KineticBanner,
  ObsidianStage,
} from '../components/AppChrome';
import { FloatingCallout, SpotlightBox } from '../components/SpotlightCallout';

const PROVIDERS = [
  { id: 'OpenRouter', name: 'OpenRouter', sub: 'Multi-provider gateway' },
  { id: 'OpenAI', name: 'OpenAI', sub: 'GPT & reasoning models' },
  { id: 'Gemini', name: 'Google Gemini', sub: 'Google AI Studio models' },
  { id: 'Anthropic', name: 'Anthropic', sub: 'Claude Messages API' },
  { id: 'Custom', name: 'Custom Endpoint', sub: 'OpenAI-compatible HTTPS' },
];

const ALL_MODELS = [
  { title: 'Claude Sonnet 4', id: 'anthropic/claude-sonnet-4', tag: 'Reasoning' },
  { title: 'Claude 3.7 Sonnet (Thinking)', id: 'anthropic/claude-3.7-sonnet:thinking', tag: 'Thinking' },
  { title: 'Gemini 2.5 Pro', id: 'google/gemini-2.5-pro', tag: 'Thinking' },
  { title: 'GPT-4.1', id: 'openai/gpt-4.1', tag: 'Fast' },
];

/**
 * Scene 5: Bring Your Own AI (BYOK) & Dynamic Model Discovery (0:34 – 0:44, 600 frames)
 * Pixel-faithful 60fps walkthrough of FlowForge.UI/Views/AI/Settings.cshtml + ai-settings.js:
 *   0–160:   5 AI Providers showcase -> cursor selects OpenRouter + encrypted key input
 *   160–395: Cursor clicks "Load Models" -> live searchable Model Picker -> picks Claude Sonnet 4
 *   395–600: Cursor clicks "Test Connection" (248ms emerald pass) -> "Save Settings" -> BYOK Active!
 */
export const AiSettingsScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: 'clamp' });
  const fadeOut = interpolate(frame, [572, 600], [1, 0], { extrapolateLeft: 'clamp' });

  const winEnter = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 18, stiffness: 86, mass: 0.95 },
  });

  // Gentle studio macro zoom onto the 740px centered AI Settings shell while keeping navbar crisp
  const zoomIn = spring({
    frame: Math.max(0, frame - 24),
    fps,
    config: { damping: 20, stiffness: 52 },
  });
  const camScale = 1.0 + interpolate(zoomIn, [0, 1], [0, 0.085]);
  const camTy = interpolate(frame, [220, 275, 372, 415], [0, -16, -16, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  // State choreography milestones
  // Quick preview highlight cycling through providers before cursor locks OpenRouter at frame 114
  const selectedProvider =
    frame < 42
      ? 'OpenAI'
      : frame < 66
      ? 'Gemini'
      : frame < 88
      ? 'Anthropic'
      : frame < 114
      ? 'Custom'
      : 'OpenRouter';

  const keyTypedChars = Math.floor(
    interpolate(frame, [126, 172], [0, 32], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );
  const maskedKey =
    keyTypedChars > 0
      ? `${'•'.repeat(Math.max(0, keyTypedChars - 4))}${keyTypedChars >= 28 ? '9f4a' : ''}`
      : '';

  const isLoadingModels = frame >= 216 && frame < 246;
  const modelsLoaded = frame >= 246;
  const pickerOpen = frame >= 246 && frame < 386;
  const pickerSpring = spring({
    frame: Math.max(0, frame - 246),
    fps,
    config: { damping: 18, stiffness: 105 },
  });
  const pickerClose = interpolate(frame, [370, 386], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const searchTyped = 'claude'.slice(
    0,
    Math.floor(
      interpolate(frame, [268, 304], [0, 6], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      })
    )
  );
  const visibleModels = searchTyped
    ? ALL_MODELS.filter(
        (m) =>
          m.title.toLowerCase().includes(searchTyped) || m.id.toLowerCase().includes(searchTyped)
      )
    : ALL_MODELS;

  const modelSelected = frame >= 352;
  const isTesting = frame >= 420 && frame < 448;
  const testPassed = frame >= 448;
  const isSaved = frame >= 506;
  const savedSpring = spring({
    frame: Math.max(0, frame - 506),
    fps,
    config: { damping: 16, stiffness: 115 },
  });

  // Multi-waypoint animated cursor path
  let cursorX = 860;
  let cursorY = 390;
  let clicking = false;
  let clickProgress = 0;

  if (frame < 168) {
    // Move to OpenRouter card (484, 234) and click at frame 114
    const m = spring({ frame: Math.max(0, frame - 52), fps, config: { damping: 18, stiffness: 78 } });
    cursorX = interpolate(m, [0, 1], [940, 484]);
    cursorY = interpolate(m, [0, 1], [356, 234]);
    clicking = frame >= 110 && frame <= 122;
    clickProgress =
      frame >= 112 ? interpolate(frame, [112, 148], [0, 1], { extrapolateRight: 'clamp' }) : 0;
  } else if (frame < 292) {
    // Move to "Load Models" button (1016, 458) and click at frame 216
    const m = spring({ frame: Math.max(0, frame - 168), fps, config: { damping: 18, stiffness: 82 } });
    cursorX = interpolate(m, [0, 1], [484, 1016]);
    cursorY = interpolate(m, [0, 1], [234, 458]);
    clicking = frame >= 212 && frame <= 224;
    clickProgress =
      frame >= 214 ? interpolate(frame, [214, 250], [0, 1], { extrapolateRight: 'clamp' }) : 0;
  } else if (frame < 388) {
    // Move to "Claude Sonnet 4" row 1 in picker (640, 532) and click at frame 352
    const m = spring({ frame: Math.max(0, frame - 300), fps, config: { damping: 18, stiffness: 84 } });
    cursorX = interpolate(m, [0, 1], [1016, 640]);
    cursorY = interpolate(m, [0, 1], [458, 532]);
    clicking = frame >= 348 && frame <= 360;
    clickProgress =
      frame >= 350 ? interpolate(frame, [350, 384], [0, 1], { extrapolateRight: 'clamp' }) : 0;
  } else if (frame < 466) {
    // Move to "Test Connection" button (432, 539) and click at frame 420
    const m = spring({ frame: Math.max(0, frame - 388), fps, config: { damping: 18, stiffness: 88 } });
    cursorX = interpolate(m, [0, 1], [640, 432]);
    cursorY = interpolate(m, [0, 1], [532, 539]);
    clicking = frame >= 416 && frame <= 428;
    clickProgress =
      frame >= 418 ? interpolate(frame, [418, 454], [0, 1], { extrapolateRight: 'clamp' }) : 0;
  } else {
    // Move to "Save Settings" button (560, 539) and click at frame 506
    const m = spring({ frame: Math.max(0, frame - 466), fps, config: { damping: 18, stiffness: 90 } });
    cursorX = interpolate(m, [0, 1], [432, 560]);
    cursorY = interpolate(m, [0, 1], [539, 539]);
    clicking = frame >= 502 && frame <= 514;
    clickProgress =
      frame >= 504 ? interpolate(frame, [504, 542], [0, 1], { extrapolateRight: 'clamp' }) : 0;
  }

  const cursorOpacity = interpolate(frame, [42, 62], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const bannerPhase = frame < 205 ? 0 : frame < 405 ? 1 : 2;
  const banner =
    bannerPhase === 0
      ? {
          eyebrow: 'Bring Your Own AI',
          title: 'Your key. Your provider.',
          subtitle:
            'Connect OpenRouter, OpenAI, Google Gemini, Anthropic Claude, or your own custom endpoint.',
        }
      : bannerPhase === 1
      ? {
          eyebrow: 'Live Model Picker',
          title: 'Pick from your live models.',
          subtitle:
            'Load and search available models directly from your provider in one click.',
        }
      : {
          eyebrow: 'Private & Verified',
          title: 'Test, save, and build.',
          subtitle:
            'Encrypted per-account key storage, instant connection testing, and dedicated personal quotas.',
        };

  return (
    <AbsoluteFill style={{ opacity: fadeIn * fadeOut }}>
      <ObsidianStage
        glowX={bannerPhase === 2 ? '56%' : '48%'}
        glowY="32%"
        glowOpacity={0.3}
      >
        {/* Top Kinetic Banner */}
        <div style={{ position: 'absolute', top: 36, left: 0, right: 0, zIndex: 25 }}>
          <KineticBanner
            key={bannerPhase}
            eyebrow={banner.eyebrow}
            title={banner.title}
            subtitle={banner.subtitle}
            delay={bannerPhase === 0 ? 4 : bannerPhase === 1 ? 206 : 406}
          />
        </div>

        {/* Browser Window framing the exact /AI/Settings view */}
        <div
          style={{
            position: 'absolute',
            top: 230,
            left: 0,
            right: 0,
            display: 'flex',
            justifyContent: 'center',
            perspective: 1800,
          }}
        >
          <div
            style={{
              transform: `translateY(${interpolate(winEnter, [0, 1], [68, 0])}px) scale(0.95)`,
              transformOrigin: 'top center',
            }}
          >
            <AppWindowFrame url="flowforge.runasp.net/AI/Settings" width={1440} height={846}>
              <div
                style={{
                  width: 1440,
                  height: 810,
                  position: 'relative',
                  overflow: 'hidden',
                  background: COLORS.bgApp,
                  fontFamily: FONT_FAMILY,
                }}
              >
                {/* Sticky 54px Top Navbar (never clips on zoom!) */}
                <div style={{ position: 'relative', zIndex: 50 }}>
                  <FlowForgeNavbar activeTab="Projects" unreadCount={1} uid="aiset-nav" />
                </div>

                {/* Inner Zoomable Canvas below sticky navbar */}
                <div
                  style={{
                    width: 1440,
                    height: 756,
                    position: 'relative',
                    transform: `translateY(${camTy}px) scale(${camScale})`,
                    transformOrigin: 'center 32%',
                  }}
                >
                  {/* Centered 740px .ff-shell (left = 350px; paddingTop prevents margin collapse!) */}
                  <div
                    style={{
                      width: 740,
                      paddingTop: 18,
                      margin: '0 auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    {/* Page Header */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontSize: 20,
                            fontWeight: 700,
                            letterSpacing: '-0.025em',
                            color: COLORS.textPrimary,
                          }}
                        >
                          AI Settings
                        </div>
                        <div style={{ fontSize: 12.5, color: COLORS.textSecondary, marginTop: 2 }}>
                          Connect your own AI provider API key and choose your preferred model
                        </div>
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 500,
                          color: COLORS.textSecondary,
                          padding: '5px 11px',
                          borderRadius: 6,
                          border: `1px solid ${COLORS.borderCard}`,
                          background: '#131720',
                        }}
                      >
                        Back to Profile
                      </div>
                    </div>

                    {/* Active Configuration Summary Card */}
                    <div
                      style={{
                        background: COLORS.bgCard,
                        border: `1px solid ${isSaved ? 'rgba(45, 164, 78, 0.5)' : COLORS.borderCard}`,
                        borderRadius: 10,
                        padding: '13px 16px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        boxShadow: isSaved ? '0 0 24px rgba(45, 164, 78, 0.16)' : 'none',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 11, color: COLORS.textMuted, marginBottom: 4 }}>
                          Active Configuration
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                          <span
                            style={{
                              fontSize: 14,
                              fontWeight: 600,
                              color: COLORS.textPrimary,
                            }}
                          >
                            {isSaved
                              ? 'OpenRouter · anthropic/claude-sonnet-4'
                              : 'No API key configured'}
                          </span>
                          <span
                            style={{
                              padding: '2px 9px',
                              borderRadius: 999,
                              fontSize: 11,
                              fontWeight: 600,
                              background: isSaved
                                ? 'rgba(45, 164, 78, 0.16)'
                                : 'rgba(217, 155, 38, 0.14)',
                              border: isSaved
                                ? '1px solid rgba(45, 164, 78, 0.42)'
                                : '1px solid rgba(217, 155, 38, 0.38)',
                              color: isSaved ? '#8ee5a4' : '#f3c46b',
                            }}
                          >
                            {isSaved ? 'BYOK Active' : 'Not Configured'}
                          </span>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', fontSize: 11, color: COLORS.textMuted }}>
                        {isSaved && (
                          <div style={{ marginBottom: 2 }}>
                            Saved key:{' '}
                            <span
                              style={{
                                fontFamily: MONO_FAMILY,
                                color: '#c5cef8',
                                background: '#0e1116',
                                padding: '1px 5px',
                                borderRadius: 4,
                              }}
                            >
                              sk-or-•••9f4a
                            </span>
                          </div>
                        )}
                        <div>
                          {isSaved
                            ? 'Updated just now'
                            : 'Select a provider below to connect your API key'}
                        </div>
                      </div>
                    </div>

                    {/* Main Settings Form Card */}
                    <div
                      style={{
                        background: COLORS.bgCard,
                        border: `1px solid ${COLORS.borderCard}`,
                        borderRadius: 10,
                        padding: '16px 18px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 13,
                      }}
                    >
                      {/* Provider Selector Grid (5 Providers) */}
                      <div>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            color: COLORS.textSecondary,
                            marginBottom: 7,
                          }}
                        >
                          AI Provider
                        </div>
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, 1fr)',
                            gap: 8,
                          }}
                        >
                          {PROVIDERS.map((p) => {
                            const active = p.id === selectedProvider;
                            return (
                              <div
                                key={p.id}
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 2,
                                  padding: '9px 11px',
                                  borderRadius: 8,
                                  border: active
                                    ? `1px solid ${COLORS.accent}`
                                    : `1px solid ${COLORS.borderCard}`,
                                  background: active ? 'rgba(94, 106, 210, 0.14)' : COLORS.bgInput,
                                  boxShadow: active
                                    ? '0 0 18px rgba(94, 106, 210, 0.22)'
                                    : 'none',
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: 12.5,
                                    fontWeight: 600,
                                    color: COLORS.textPrimary,
                                  }}
                                >
                                  {p.name}
                                </span>
                                <span style={{ fontSize: 11, color: COLORS.textMuted }}>
                                  {p.sub}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* API Key Input Field */}
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 5,
                          }}
                        >
                          <span style={{ fontSize: 12, fontWeight: 600, color: COLORS.textSecondary }}>
                            API Key
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              color: isSaved || keyTypedChars > 10 ? '#8ee5a4' : COLORS.textMuted,
                            }}
                          >
                            {isSaved
                              ? 'Saved: sk-or-•••9f4a (Encrypted)'
                              : keyTypedChars > 10
                              ? 'Encrypted on save'
                              : ''}
                          </span>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <div
                            style={{
                              flex: 1,
                              height: 34,
                              padding: '0 11px',
                              borderRadius: 7,
                              background: COLORS.bgInput,
                              border: `1px solid ${keyTypedChars > 0 ? 'rgba(94,106,210,0.45)' : COLORS.borderCard}`,
                              display: 'flex',
                              alignItems: 'center',
                              fontFamily: MONO_FAMILY,
                              fontSize: 12.5,
                              color: maskedKey ? COLORS.textPrimary : COLORS.textMuted,
                            }}
                          >
                            {isSaved
                              ? 'Leave blank to keep saved encrypted key...'
                              : maskedKey || 'Paste your API key...'}
                          </div>
                          <div
                            style={{
                              height: 34,
                              padding: '0 12px',
                              borderRadius: 7,
                              border: `1px solid ${COLORS.borderCard}`,
                              background: '#131720',
                              color: COLORS.textSecondary,
                              fontSize: 12,
                              display: 'flex',
                              alignItems: 'center',
                            }}
                          >
                            Show
                          </div>
                        </div>
                        <div style={{ fontSize: 11, color: COLORS.textMuted, marginTop: 4 }}>
                          Your key is encrypted privately for your account and never shown again in
                          plaintext.
                        </div>
                      </div>

                      {/* Model Input + Dynamic Live Model Picker */}
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 5,
                          }}
                        >
                          <span style={{ fontSize: 12, fontWeight: 600, color: COLORS.textSecondary }}>
                            Model
                          </span>
                          {modelsLoaded && (
                            <span style={{ fontSize: 11, color: '#9aa4f5' }}>
                              {searchTyped
                                ? `${visibleModels.length} of 284 models`
                                : '284 models loaded'}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <div
                            style={{
                              flex: 1,
                              height: 34,
                              padding: '0 11px',
                              borderRadius: 7,
                              background: COLORS.bgInput,
                              border: `1px solid ${modelSelected ? 'rgba(94,106,210,0.55)' : COLORS.borderCard}`,
                              display: 'flex',
                              alignItems: 'center',
                              fontFamily: modelSelected ? MONO_FAMILY : FONT_FAMILY,
                              fontSize: 12.5,
                              color: modelSelected ? COLORS.textPrimary : COLORS.textMuted,
                            }}
                          >
                            {modelSelected
                              ? 'anthropic/claude-sonnet-4'
                              : "Click 'Load Models' for OpenRouter or type a model ID..."}
                          </div>
                          <div
                            style={{
                              height: 34,
                              width: 106,
                              borderRadius: 7,
                              border: `1px solid ${isLoadingModels ? COLORS.accent : COLORS.borderCardHover}`,
                              background: isLoadingModels ? 'rgba(94,106,210,0.18)' : '#161b26',
                              color: COLORS.textPrimary,
                              fontSize: 12,
                              fontWeight: 500,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {isLoadingModels ? 'Loading...' : 'Load Models'}
                          </div>
                        </div>

                        {/* Live Searchable Model Picker Panel */}
                        {pickerOpen && (
                          <div
                            style={{
                              marginTop: 8,
                              border: '1px solid rgba(110, 122, 226, 0.44)',
                              borderRadius: 8,
                              background: COLORS.bgInput,
                              overflow: 'hidden',
                              opacity: pickerSpring * pickerClose,
                              transform: `translateY(${interpolate(pickerSpring, [0, 1], [-8, 0])}px)`,
                            }}
                          >
                            <div
                              style={{
                                padding: 7,
                                borderBottom: `1px solid ${COLORS.borderHairline}`,
                                background: '#121620',
                              }}
                            >
                              <div
                                style={{
                                  height: 29,
                                  padding: '0 10px',
                                  borderRadius: 6,
                                  background: COLORS.bgInput,
                                  border: `1px solid ${searchTyped ? COLORS.accent : COLORS.borderCard}`,
                                  display: 'flex',
                                  alignItems: 'center',
                                  fontSize: 12,
                                  color: searchTyped ? COLORS.textPrimary : COLORS.textMuted,
                                }}
                              >
                                {searchTyped || 'Search available models...'}
                                {frame >= 266 && frame < 320 && (
                                  <span
                                    style={{
                                      display: 'inline-block',
                                      width: 1.5,
                                      height: 13,
                                      background: COLORS.accentHover,
                                      marginLeft: 2,
                                    }}
                                  />
                                )}
                              </div>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column' }}>
                              {visibleModels.map((m, idx) => {
                                const active = modelSelected && idx === 0;
                                return (
                                  <div
                                    key={m.id}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      padding: '7px 11px',
                                      borderBottom:
                                        idx < visibleModels.length - 1
                                          ? `1px solid ${COLORS.borderHairline}`
                                          : 'none',
                                      background: active
                                        ? 'rgba(94, 106, 210, 0.18)'
                                        : idx === 0 && frame >= 325
                                        ? '#151a24'
                                        : 'transparent',
                                    }}
                                  >
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                      <span
                                        style={{
                                          fontSize: 12.5,
                                          fontWeight: 500,
                                          color: COLORS.textPrimary,
                                        }}
                                      >
                                        {m.title}
                                      </span>
                                      <span
                                        style={{
                                          fontSize: 10.5,
                                          fontFamily: MONO_FAMILY,
                                          color: COLORS.textMuted,
                                        }}
                                      >
                                        {m.id}
                                      </span>
                                    </div>
                                    <span
                                      style={{
                                        fontSize: 10.5,
                                        fontWeight: 600,
                                        color: active ? '#8ee5a4' : '#9aa4f5',
                                      }}
                                    >
                                      {active ? 'Selected ✓' : m.tag}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Connection Test / Save Feedback Alert */}
                      {!pickerOpen && (testPassed || isSaved) && (
                        <div
                          style={{
                            padding: '8px 12px',
                            borderRadius: 7,
                            background: 'rgba(45, 164, 78, 0.12)',
                            border: '1px solid rgba(45, 164, 78, 0.42)',
                            color: '#8ee5a4',
                            fontSize: 12,
                            fontWeight: 500,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <span>✓</span>
                          <span>
                            {isSaved
                              ? 'Saved OpenRouter · anthropic/claude-sonnet-4.'
                              : 'Connected to OpenRouter (anthropic/claude-sonnet-4) in 248ms.'}
                          </span>
                        </div>
                      )}

                      {/* Action Footer: Test Connection + Save Settings + Remove API Key */}
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingTop: 11,
                          borderTop: `1px solid ${COLORS.borderHairline}`,
                        }}
                      >
                        <div style={{ display: 'flex', gap: 9 }}>
                          <div
                            style={{
                              height: 34,
                              padding: '0 14px',
                              borderRadius: 7,
                              border: `1px solid ${isTesting ? COLORS.accent : COLORS.borderCardHover}`,
                              background: isTesting ? 'rgba(94,106,210,0.16)' : '#141822',
                              color: COLORS.textPrimary,
                              fontSize: 12.5,
                              fontWeight: 500,
                              display: 'inline-flex',
                              alignItems: 'center',
                            }}
                          >
                            {isTesting ? 'Testing...' : 'Test Connection'}
                          </div>
                          <div
                            style={{
                              height: 34,
                              padding: '0 16px',
                              borderRadius: 7,
                              background: isSaved ? '#2da44e' : COLORS.accent,
                              color: '#ffffff',
                              fontSize: 12.5,
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              boxShadow: isSaved
                                ? '0 0 20px rgba(45, 164, 78, 0.55)'
                                : '0 0 14px rgba(94, 106, 210, 0.3)',
                            }}
                          >
                            {isSaved ? 'Saved ✓' : 'Save Settings'}
                          </div>
                        </div>

                        {isSaved && (
                          <div
                            style={{
                              height: 32,
                              padding: '0 12px',
                              borderRadius: 7,
                              background: 'rgba(229, 83, 75, 0.12)',
                              border: '1px solid rgba(229, 83, 75, 0.35)',
                              color: '#f48c86',
                              fontSize: 12,
                              fontWeight: 500,
                              display: 'inline-flex',
                              alignItems: 'center',
                            }}
                          >
                            Remove API Key
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Spotlight 1: 5-Provider Grid */}
                  <SpotlightBox
                    x={362}
                    y={192}
                    width={716}
                    height={138}
                    startFrame={18}
                    endFrame={164}
                    radius={11}
                  />

                  {/* Spotlight 2: Dynamic Model Discovery Panel */}
                  <SpotlightBox
                    x={362}
                    y={418}
                    width={716}
                    height={178}
                    startFrame={236}
                    endFrame={382}
                    radius={11}
                  />

                  {/* Spotlight 3: Active Configuration BYOK Active Pill */}
                  <SpotlightBox
                    x={348}
                    y={76}
                    width={744}
                    height={72}
                    startFrame={506}
                    endFrame={592}
                    accent="#2da44e"
                    radius={11}
                  />

                  <AnimatedCursor
                    x={cursorX}
                    y={cursorY}
                    clicking={clicking}
                    clickProgress={clickProgress}
                    opacity={cursorOpacity}
                  />
                </div>

                {/* Floating Feature Callouts positioned cleanly in left margin (zero overlap!) */}
                <FloatingCallout
                  label="5 Supported AI Providers"
                  sublabel="Switch anytime between OpenRouter, OpenAI, Gemini, Claude, or custom endpoints."
                  x={22}
                  y={270}
                  startFrame={24}
                  endFrame={200}
                  maxWidth={268}
                />

                <FloatingCallout
                  label="Encrypted Key Storage"
                  sublabel="Stored privately per account — your key and quota are never shared."
                  x={22}
                  y={476}
                  startFrame={230}
                  endFrame={430}
                  dotColor="#2da44e"
                  maxWidth={268}
                />

                {/* Saved Toast Notification */}
                {isSaved && (
                  <div
                    style={{
                      position: 'absolute',
                      right: 32,
                      bottom: 28,
                      background: 'rgba(16, 23, 20, 0.95)',
                      border: '1px solid rgba(45, 164, 78, 0.58)',
                      borderRadius: 12,
                      padding: '12px 18px',
                      boxShadow: '0 18px 46px rgba(0,0,0,0.78)',
                      zIndex: 140,
                      opacity: savedSpring,
                      transform: `translateY(${interpolate(savedSpring, [0, 1], [16, 0])}px)`,
                    }}
                  >
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#7ee787', marginBottom: 2 }}>
                      ✓ AI Settings Saved · BYOK Active
                    </div>
                    <div style={{ fontSize: 12, color: COLORS.textSecondary }}>
                      OpenRouter · anthropic/claude-sonnet-4 ready across all project boards.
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
