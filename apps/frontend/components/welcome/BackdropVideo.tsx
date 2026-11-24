import React from 'react';
import { StyleSheet } from 'react-native';
import { VideoView, type VideoPlayer } from 'expo-video';
export default function BackdropVideo({ player }: { source: number; player: VideoPlayer }) {
  return <VideoView player={player} contentFit="cover" nativeControls={false} style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]} />;
}
