export const VIDEO = {
  fps: 60,
  width: 1920,
  height: 1080,
  totalFrames: 4440, // 74 seconds @ 60fps (37 bars @ 120 BPM)
  bpm: 120,
} as const;

export const SCENES = {
  intro: { from: 0, duration: 480 },          // 0:00 - 0:08 (8s) — Kinetic Blueprint Forge Intro
  landing: { from: 480, duration: 480 },      // 0:08 - 0:16 (8s) — Public Landing & Interactive Preview
  projects: { from: 960, duration: 360 },     // 0:16 - 0:22 (6s) — Minimal Dark Slate Projects Grid
  board: { from: 1320, duration: 720 },       // 0:22 - 0:34 (12s) — Focused Board + Inline Inspector
  aiSettings: { from: 2040, duration: 600 },  // 0:34 - 0:44 (10s) — BYOK AI Settings & Live Model Discovery
  ai: { from: 2640, duration: 840 },          // 0:44 - 0:58 (14s) — Hero: Live Streaming Reasoning + Preview & Apply
  montage: { from: 3480, duration: 480 },     // 0:58 - 1:06 (8s) — SignalR Reminders, Team RBAC & V2 Suite Fan
  outro: { from: 3960, duration: 480 },       // 1:06 - 1:14 (8s) — Full V2 Cinematic Outro & CTA
} as const;

// Exact FlowForge V2 Minimal Dark Slate design tokens from FlowForge.UI/wwwroot/StyleSheet.css
export const COLORS = {
  bgApp: '#0b0d10',
  bgSection: '#101318',
  bgRowHover: '#151922',
  bgCard: '#151921',
  bgCardHover: '#181d26',
  bgPopover: '#141820',
  bgInput: '#0e1116',

  borderHairline: '#1a1d24',
  borderSection: '#191d24',
  borderRow: '#181c24',
  borderCard: '#202531',
  borderCardHover: '#2c3342',
  borderModal: '#262c3a',

  textPrimary: '#eceef2',
  textSecondary: '#8a93a2',
  textMuted: '#5f6775',
  textDesc: '#6e7787',
  textCompleted: '#68707e',

  accent: '#5e6ad2',
  accentHover: '#6e7ae2',
  accentSubtle: 'rgba(94, 106, 210, 0.14)',

  statusPending: '#8a93a2',
  statusProgress: '#5e6ad2',
  statusCompleted: '#2da44e',
  statusAmber: '#d99b26',
  statusOverdue: '#e5534b',
} as const;

export const FONT_FAMILY = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif";
export const MONO_FAMILY = "'JetBrains Mono', 'Cascadia Code', ui-monospace, SFMono-Regular, Menlo, monospace";
