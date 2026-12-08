import React from 'react';
import { Composition } from 'remotion';
import { FlowForgeV2Trailer } from './FlowForgeTrailer';
import { VIDEO } from './theme';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="FlowForgeV2Trailer"
      component={FlowForgeV2Trailer}
      durationInFrames={VIDEO.totalFrames}
      fps={VIDEO.fps}
      width={VIDEO.width}
      height={VIDEO.height}
    />
  );
};
