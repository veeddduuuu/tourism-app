import React, { useEffect, useRef } from 'react';
import { Asset } from 'expo-asset';
import type { VideoPlayer } from 'expo-video';

/** Own the autoplay promise on web so navigation cannot create an unhandled
 * AbortError when a looping background video is removed during play(). */
export default function BackdropVideo({ source }: { source: number; player: VideoPlayer }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const start = () => { void element.play().catch(() => { /* Autoplay may be blocked; the first frame remains. */ }); };
    start();
    element.addEventListener('canplay', start);
    return () => { element.removeEventListener('canplay', start); element.pause(); };
  }, [source]);
  return <video onError={event => { event.currentTarget.hidden = true; }} ref={video} src={Asset.fromModule(source).uri} muted loop playsInline autoPlay aria-hidden="true" style={{position:'absolute',inset:0,width:'100%',height:'100%',objectFit:'cover'}} />;
}
