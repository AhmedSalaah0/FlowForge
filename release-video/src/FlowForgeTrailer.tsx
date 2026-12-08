import React from 'react';
import { AbsoluteFill, Audio, Sequence, continueRender, delayRender, staticFile } from 'remotion';
import { MEDIA_CONFIG } from './mediaConfig';
import { COLORS, SCENES } from './theme';
import { IntroScene } from './scenes/IntroScene';
import { LandingScene } from './scenes/LandingScene';
import { ProjectsScene } from './scenes/ProjectsScene';
import { BoardWorkspaceScene } from './scenes/BoardWorkspaceScene';
import { AiSettingsScene } from './scenes/AiSettingsScene';
import { AiAssistantScene } from './scenes/AiAssistantScene';
import { MontageScene } from './scenes/MontageScene';
import { OutroScene } from './scenes/OutroScene';

// Load bundled local Inter & JetBrains Mono fonts synchronously via FontFace API
// so renders never depend on live Google Fonts CDN availability.
const loadLocalFonts = () => {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return;
  const handle = delayRender('Loading local Inter and JetBrains Mono fonts');
  const specs = [
    { family: 'Inter', file: 'fonts/Inter-Regular.woff2', weight: '400' },
    { family: 'Inter', file: 'fonts/Inter-Medium.woff2', weight: '500' },
    { family: 'Inter', file: 'fonts/Inter-SemiBold.woff2', weight: '600' },
    { family: 'Inter', file: 'fonts/Inter-Bold.woff2', weight: '700' },
    { family: 'JetBrains Mono', file: 'fonts/JetBrainsMono-Variable.ttf', weight: '100 900' },
  ];

  Promise.all(
    specs.map(async (s) => {
      const face = new FontFace(s.family, `url(${staticFile(s.file)})`, {
        weight: s.weight,
        style: 'normal',
      });
      const loaded = await face.load();
      document.fonts.add(loaded);
    })
  )
    .catch(() => {
      // Fallback to system UI fonts if unavailable
    })
    .finally(() => {
      continueRender(handle);
    });
};

loadLocalFonts();

export const FlowForgeV2Trailer: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgApp }}>
      {/* Synced 74s 120 BPM Dark Electronic Score + Frame-Locked UI SFX */}
      {MEDIA_CONFIG.hasAudioTrack && (
        <Audio src={staticFile(MEDIA_CONFIG.audioTrackPath)} volume={1} />
      )}

      {/* Scene 1: 0:00 - 0:08 — Kinetic Blueprint Forge Intro & V2 Pillar Reveal */}
      <Sequence from={SCENES.intro.from} durationInFrames={SCENES.intro.duration}>
        <IntroScene />
      </Sequence>

      {/* Scene 2: 0:08 - 0:16 — Brand-New Public Landing Page & Live Preview Demo */}
      <Sequence from={SCENES.landing.from} durationInFrames={SCENES.landing.duration}>
        <LandingScene />
      </Sequence>

      {/* Scene 3: 0:16 - 0:22 — Minimal Dark Slate Projects Dashboard */}
      <Sequence from={SCENES.projects.from} durationInFrames={SCENES.projects.duration}>
        <ProjectsScene />
      </Sequence>

      {/* Scene 4: 0:22 - 0:34 — Focused Sidebar + Pane Workspace & Inline Inspector */}
      <Sequence from={SCENES.board.from} durationInFrames={SCENES.board.duration}>
        <BoardWorkspaceScene />
      </Sequence>

      {/* Scene 5: 0:34 - 0:44 — Bring Your Own AI (BYOK) Settings & Live Model Discovery */}
      <Sequence from={SCENES.aiSettings.from} durationInFrames={SCENES.aiSettings.duration}>
        <AiSettingsScene />
      </Sequence>

      {/* Scene 6: 0:44 - 0:58 — Hero: AI Task Assistant (Live Streaming Reasoning + Preview & Atomic Apply) */}
      <Sequence from={SCENES.ai.from} durationInFrames={SCENES.ai.duration}>
        <AiAssistantScene />
      </Sequence>

      {/* Scene 7: 0:58 - 1:06 — Reminders, Live SignalR Sync, Fail-Closed Security & V2 Suite Fan */}
      <Sequence from={SCENES.montage.from} durationInFrames={SCENES.montage.duration}>
        <MontageScene />
      </Sequence>

      {/* Scene 8: 1:06 - 1:14 — Cinematic Obsidian Outro & Full V2 CTA */}
      <Sequence from={SCENES.outro.from} durationInFrames={SCENES.outro.duration}>
        <OutroScene />
      </Sequence>
    </AbsoluteFill>
  );
};
