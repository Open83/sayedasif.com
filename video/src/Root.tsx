import React from 'react';
import { Composition, Still } from 'remotion';
import { FPS, Intro, Poster, totalFrames } from './Intro';

export const Root: React.FC = () => (
	<>
		{/* Version A: captions only, no narration. Version B: AI narrator, scene lengths from the audio. */}
		<Composition id="IntroA" component={Intro} durationInFrames={totalFrames('A')} fps={FPS} width={1920} height={1080} defaultProps={{ mode: 'A' as const }} />
		<Composition id="IntroB" component={Intro} durationInFrames={totalFrames('B')} fps={FPS} width={1920} height={1080} defaultProps={{ mode: 'B' as const }} />
		<Still id="Poster" component={Poster} width={1920} height={1080} />
	</>
);
