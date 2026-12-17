import { StyleSheet, Text, type TextProps } from "react-native";
import { typeStyles } from "../../constants/typography";
import { useSuvidha } from "../../stores/suvidhaStore";

export default function ReadableText({ style, ...props }: TextProps) {
  const { largeText } = useSuvidha();
  if (!largeText) return <Text {...props} style={style} />;
  const base = StyleSheet.flatten(style) ?? {};
  const fontSize = Math.ceil((base.fontSize ?? typeStyles.body.fontSize) * 1.22);
  const lineHeight = Math.ceil(Math.max((base.lineHeight ?? 0) * 1.22, fontSize * 1.35));
  return <Text {...props} style={[style, { fontSize, lineHeight }]} />;
}
