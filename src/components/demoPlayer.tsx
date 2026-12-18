import { useEvent } from 'expo';
import { useIsFocused } from 'expo-router';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

export interface PlayerProps {
  source: { video: number | string; poster: number | string };
  playing: boolean;
  rate: number;
  /** Changes to a new number to start the loop again from the beginning. */
  restart: number;
  /** Changes to a new number to open the clip full screen. */
  fullscreen: number;
  alt: string;
  onError: () => void;
  onPlaying?: () => void;
}

/** Changes made outside the component, since the player is a native object rather than React state. */
const steer = (p: VideoPlayer, rate: number, play: boolean) => { p.playbackRate = rate; if (play) p.play(); else p.pause(); };
const rewind = (p: VideoPlayer) => { p.currentTime = 0; p.play(); };

/** The phone apps play the clip bundled inside the app, muted and looping, and pause it off screen. */
export function DemoPlayer({ source, playing, rate, restart, fullscreen, alt, onError, onPlaying }: PlayerProps) {
  const player = useVideoPlayer(source.video as number, (p) => { p.loop = true; p.muted = true; });
  const view = useRef<VideoView>(null);
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });

  useEffect(() => { const sub = AppState.addEventListener('change', (s) => setActive(s === 'active')); return () => sub.remove(); }, []);
  useEffect(() => { if (status === 'error') onError(); }, [status, onError]);
  useEffect(() => { if (isPlaying) onPlaying?.(); }, [isPlaying, onPlaying]);
  useEffect(() => { steer(player, rate, playing && focused && active); }, [player, playing, rate, focused, active]);
  useEffect(() => { if (restart) rewind(player); }, [player, restart]);
  useEffect(() => { if (fullscreen) void view.current?.enterFullscreen(); }, [fullscreen]);

  return <VideoView ref={view} player={player} nativeControls={false} contentFit="cover" fullscreenOptions={{ enable: true }} allowsPictureInPicture={false}
    accessible accessibilityRole="image" accessibilityLabel={alt} style={{ width: '100%', height: '100%', backgroundColor: '#191D19' }} />;
}
