import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {H, StoryVideo, W} from './StoryVideo.jsx';

const Root = () => (
  <Composition
    id="Story" component={StoryVideo} width={W} height={H} fps={30} durationInFrames={1800}
    defaultProps={{episode: null, base: 'http://localhost:3000'}}
    calculateMetadata={async ({props}) => {
      // Studio opens without props: show the first episode from the running server
      const episode = props.episode ?? (await (await fetch(`${props.base}/api/episodes/color-town`)).json());
      return {durationInFrames: episode.durationInFrames, props: {...props, episode}};
    }}
  />
);

registerRoot(Root);
