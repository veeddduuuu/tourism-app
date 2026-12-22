import { useState } from "react";
import { View, type TextStyle, type StyleProp } from "react-native";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { translateText } from "../../services/endpoints/translation";
import { isRtlCode } from "../translate/speech";
import Button from "../common/Button";
import Text from "../common/ReadableText";

const maxChunk = 1200;
const maxChunks = 8;

function contentChunks(text: string) {
  const chunks: string[] = [];
  let remaining = text.trim();
  while (remaining.length > maxChunk && chunks.length < maxChunks) {
    const prefix = remaining.slice(0, maxChunk);
    const lastBoundary = Math.max(prefix.lastIndexOf("\n"), prefix.lastIndexOf(" "));
    if (lastBoundary <= 0) return null;
    chunks.push(remaining.slice(0, lastBoundary));
    remaining = remaining.slice(lastBoundary).trimStart();
  }
  if (remaining.length > maxChunk || chunks.length === maxChunks) return null;
  return [...chunks, remaining];
}

export default function LocalizedTravelText({ text, style, automatic = false, source = "en", actionLabel }: {
  text: string;
  style?: StyleProp<TextStyle>;
  automatic?: boolean;
  actionLabel?: string;
  source?: string;
}) {
  const { language } = useAppLanguage();
  if (language === source || !text.trim()) return <Text style={style} selectable>{text}</Text>;
  return <TravelTranslation key={JSON.stringify([source, language, text])}
    text={text} style={style} source={source} target={language} automatic={automatic} actionLabel={actionLabel} />;
}

function TravelTranslation({ text, style, source, target, automatic, actionLabel }: {
  text: string;
  style?: StyleProp<TextStyle>;
  source: string;
  target: string;
  automatic: boolean;
  actionLabel?: string;
}) {
  const { t } = useAppLanguage();
  const [requested, setRequested] = useState(automatic);
  const [original, showOriginal] = useState(false);
  const query = useApiQuery(async signal => {
    if (!requested) return null;
    const chunks = contentChunks(text);
    if (!chunks) throw new Error("Travel description exceeds the translation limit");
    const translated: string[] = [];
    for (const chunk of chunks) {
      const result = await translateText(chunk, source, target, signal);
      if (!result.translatedText.trim() || /^[#\s]+$/.test(result.translatedText)) {
        throw new Error("Travel translation response is empty");
      }
      translated.push(result.translatedText);
    }
    return translated.join("\n\n");
  }, [requested]);
  const showingTranslation = !!query.data && !original;
  const readingDirection = isRtlCode(showingTranslation ? target : source) ? "rtl" : "ltr";

  return <View style={{ gap: 6 }}>
    <Text style={[style, { direction: readingDirection, writingDirection: readingDirection }]} selectable>
      {showingTranslation ? query.data : text}
    </Text>
    {requested && query.loading &&
      <Text accessibilityLiveRegion="polite">{t("screenContentLoading")}</Text>}
    {showingTranslation && <Text>{t("screenContentMachineTranslated")}</Text>}
    {query.error && <Text accessibilityLiveRegion="polite">{t("screenContentUnavailable")}</Text>}
    {!requested && <Button variant="secondary" title={actionLabel ?? t("screenContentTranslation")}
      onPress={() => setRequested(true)} />}
    {query.data && <Button variant="secondary"
      title={t(showingTranslation ? "screenContentOriginal" : "screenContentTranslation")}
      onPress={() => showOriginal(showingTranslation)} />}
  </View>;
}
