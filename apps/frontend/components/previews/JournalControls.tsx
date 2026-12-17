import React from 'react';
import { StyleSheet, Text } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Pressable } from '../common/EditorialControls';
import { FONT_FAMILY as F } from '../../constants/typography';
import { useJourneyStyles } from '../common/JourneyScreen';

export const ink = '#172644',
  green = '#176354',
  paper = '#faf6ed';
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
  const styles = useJourneyStyles();
  const color = primary ? 'white' : ink;
  return (
    <Pressable
      accessibilityLabel={label || title}
      disabled={disabled}
      onPress={onPress}
      style={[j.button, primary && { backgroundColor: green, borderColor: green }]}
    >
      {Icon && <Icon size={18} color={color} />}
      <Text style={[styles.actionText, { color, flexShrink: 1 }]}>{title}</Text>
    </Pressable>
  );
}

export const j = StyleSheet.create({
  page: { flex: 1, backgroundColor: paper },
  body: { width: '100%', maxWidth: 1040, alignSelf: 'center', padding: 20, paddingBottom: 80, gap: 22 },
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
    borderRadius: 24,
    maxWidth: '100%',
  },
  title: { fontFamily: F.displayBold, fontSize: 38, color: ink, flexShrink: 1 },
  heading: { fontFamily: F.displayBold, fontSize: 25, color: ink },
  label: { fontFamily: F.sansBold, fontSize: 14, color: green },
  text: { fontFamily: F.sans, color: '#485469', fontSize: 16, lineHeight: 25 },
  panel: {
    backgroundColor: '#fffefa',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#e4ded2',
    padding: 18,
    gap: 14,
  },
  input: { backgroundColor: '#fffefa', borderColor: '#d9d5ca', color: ink, padding: 12 },
  photo: { width: '100%', aspectRatio: 1.55, borderRadius: 12, backgroundColor: '#eee9de' },
  column: { flexGrow: 1, flexBasis: 320, minWidth: 0, gap: 12 },
});
