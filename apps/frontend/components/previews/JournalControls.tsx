import React from 'react';
import { StyleSheet } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable } from '../common/EditorialControls';
import { FONT_FAMILY as F } from '../../constants/typography';
import Text from '../common/ReadableText';
import { GUIDE as G } from '../../constants/colors';

export const ink = G.text, green = G.action, paper = G.canvas;
export function Button({
  title,
  icon: Icon,
  onPress,
  primary,
  disabled,
  label,
}: {
  title: string;
  icon?: LucideIcon;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  label?: string;
}) {
  const color = primary ? 'white' : ink;
  return (
    <Pressable
      accessibilityLabel={label || title}
      disabled={disabled}
      onPress={onPress}
      style={[j.button, primary && { backgroundColor: green, borderColor: green }]}
    >
      {Icon && <Icon size={18} color={color} />}
      <Text style={[j.label, { color, flexShrink: 1 }]}>{title}</Text>
    </Pressable>
  );
}

export const j = StyleSheet.create({
  page: { flex: 1, backgroundColor: paper },
  body: { width: '100%', maxWidth: 1040, alignSelf: 'center', padding: 16, paddingBottom: 48, gap: 16 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
    borderColor: '#d7d5cb',
    backgroundColor: '#fffdf8',
    paddingHorizontal: 14,
    borderRadius: 14,
    maxWidth: '100%',
  },
  title: { fontFamily: F.displayBold, fontSize: 30, color: ink, flexShrink: 1 },
  heading: { fontFamily: F.displayBold, fontSize: 25, color: ink },
  label: { fontFamily: F.sansBold, fontSize: 14, color: green },
  text: { fontFamily: F.sans, color: G.secondary, fontSize: 16, lineHeight: 25 },
  panel: {
    backgroundColor: G.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e4ded2',
    padding: 18,
    gap: 14,
  },
  input: { backgroundColor: G.surface, borderColor: G.edge, color: ink, padding: 12 },
  photo: { width: '100%', aspectRatio: 1.55, borderRadius: 12, backgroundColor: '#eee9de' },
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 320, minWidth: 0, gap: 12 },
});
