import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { PlayerProps } from './demoPlayer';

type Video = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

/**
 * A plain muted, looping, inline video. It only loads once it's on screen, and it stops whenever it scrolls away,
 * the screen changes, or the app goes to the background, to save battery and data.
 */
export function DemoPlayer({ source, playing, rate, restart, fullscreen, alt, onError, onPlaying }: PlayerProps) {
  const ref = useRef<Video>(null);
  const focused = useIsFocused();
  const [seen, setSeen] = useState(false);
  const [hidden, setHidden] = useState(typeof document !== 'undefined' && document.hidden);

  useEffect(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 });
    io.observe(v);
    const vis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', vis);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); };
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    v.playbackRate = rate;
    if (playing && seen && focused && !hidden) v.play().catch(() => {});
    else v.pause();
  }, [playing, rate, seen, focused, hidden]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !restart) return;
    v.currentTime = 0;
    v.play().catch(() => {});
  }, [restart]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !fullscreen) return;
    if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
    else v.requestFullscreen?.().catch(() => {});
  }, [fullscreen]);

  return (
    <video ref={ref} src={source.video as string} poster={source.poster as string} muted loop playsInline preload={seen ? 'auto' : 'none'}
      controls={false} disablePictureInPicture disableRemotePlayback aria-label={alt} role="img" onError={onError} onPlaying={onPlaying}
      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', backgroundColor: '#191D19' }} />
  );
}
