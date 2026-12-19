import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { ArrowUpRight, BookOpen, CalendarDays, ChefHat, CircleHelp, Compass, Film, Heart, History, MapPin, Shirt, Stamp } from "lucide-react-native";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { displayDate, scopeLabel, type DateRange, type FeedKind, type RankedCard } from "../../lib/explore/feed";
import PressableScale from "../common/PressableScale";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import { Chip } from "./ExploreControls";

const FORMATS = {
  daily: { label: "Daily discovery", Icon: Compass },
  event: { label: "Happening nearby", Icon: CalendarDays },
  comparison: { label: "Then and now", Icon: History },
  video: { label: "India in 60 seconds", Icon: Film },
  tip: { label: "Local knowledge", Icon: BookOpen },
  taste: { label: "Taste", Icon: ChefHat },
  question: { label: "Ask Bharat", Icon: CircleHelp },
  saved: { label: "From your saves", Icon: Heart },
  escape: { label: "Weekend escape", Icon: MapPin },
  threads: { label: "Threads", Icon: Shirt },
  passport: { label: "Passport", Icon: Stamp },
  memory: { label: "Travel memories", Icon: BookOpen },
} satisfies Record<FeedKind, { label: string; Icon: typeof Compass }>;

export default function ExploreCard({ item, hero, saved, busy, open, save, hide, visit, dates }: {
  item: RankedCard; hero?: boolean; saved: boolean; busy: boolean; open: () => void;
  save?: () => void; hide: () => void; visit?: () => void; dates?: DateRange;
}) {
  const { card, km, reason } = item;
  const [imageFailed, setImageFailed] = useState(false);
  const [info, setInfo] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [linkError, setLinkError] = useState("");
  const { label, Icon } = FORMATS[card.kind];
  const formatLabel = card.kind === "event" && card.scope.kind !== "city" ? "Festival dates" : label;
  const range = card.kind === "event" ? card.validity : card.kind === "escape" ? dates : undefined;
  const inline = card.kind === "tip" || card.kind === "escape";
  const showImage = !!card.media && !imageFailed;
  function link(url: string) {
    void Linking.openURL(url).catch(() => setLinkError(url));
  }
  return <View testID={"explore-card-" + card.kind} style={[styles.card, hero && styles.hero]}>
    <PressableScale accessibilityLabel={card.action.label}
      accessibilityState={inline ? { expanded } : undefined} onPress={inline ? () => setExpanded(!expanded) : open}
      style={[styles.scene, !showImage && styles.textScene]}>
      {showImage && card.media && <Image source={card.media.image} accessibilityLabel={card.media.alt}
        style={hero ? styles.heroImage : styles.image} contentFit="cover" cachePolicy="memory-disk"
        onError={() => setImageFailed(true)} />}
      <View style={styles.sceneCopy}>
        <View style={styles.kicker}><Icon size={16} color={G.emphasis} />
          <Text style={styles.overline}>{formatLabel}</Text>
        </View>
        <View style={styles.line}>
          <Text accessibilityRole="header" style={hero ? styles.title : s.heading}>{card.title}</Text>
          <ArrowUpRight size={21} color={G.action} />
        </View>
        <Text style={s.secondary}>{scopeLabel(card.scope)}{km !== undefined ? " · " + (km < 1 ? "<1" : Math.round(km)) + " km straight-line" : ""}</Text>
        {range && <Text style={s.secondary}>{displayDate(range.start)}{range.end !== range.start ? " – " + displayDate(range.end) : ""}</Text>}
        {!hero && !inline && card.description && <Text numberOfLines={3} style={s.body}>{card.description}</Text>}
        {card.kind !== "daily" && <Text style={styles.actionLabel}>{expanded ? "Close details" : card.action.label}</Text>}
      </View>
    </PressableScale>
    {expanded && <View style={styles.explanation} accessibilityLiveRegion="polite">
      {card.description && <Text style={s.body}>{card.description}</Text>}
      {card.kind === "escape" && <Text style={s.secondary}>Check opening hours and route times before you travel.</Text>}
      {card.kind === "tip" && card.source.url && <Chip title="Read the reference" onPress={() => link(card.source.url!)} />}
      <Action title={card.kind === "tip" ? "Open place guide" : "Open outing place"} onPress={open} />
    </View>}
    <View style={styles.footer}>
      {save && <PressableScale accessibilityLabel={(saved ? "Remove save for " : "Save ") + card.title}
        accessibilityState={{ selected: saved, disabled: busy }} disabled={busy} onPress={save} style={styles.iconButton}>
        <Heart size={20} color={G.action} fill={saved ? G.action : "transparent"} />
      </PressableScale>}
      <PressableScale accessibilityLabel={"Why this suggestion for " + card.title} accessibilityState={{ expanded: info }}
        onPress={() => setInfo(!info)} style={styles.why}>
        <Text style={styles.actionLabel}>Why this pick?</Text>
      </PressableScale>
      {showImage && card.media?.credit && <Text style={[s.secondary, styles.credit]}>{card.media.credit}</Text>}
    </View>
    {info && <View style={styles.explanation} accessibilityLiveRegion="polite">
      <Text style={s.body}>{reason}</Text>
      <Text style={s.secondary}>Source · {card.source.label}</Text>
      <View style={s.row}>
        <Chip title="Show less" label={"Show less: " + card.title} onPress={hide} />
        {visit && <Chip title="Already visited" label={"Already visited: " + card.title} onPress={visit} />}
        {card.source.url && <Chip title="Read source" onPress={() => link(card.source.url!)} />}
        {card.media?.creditUrl && <Chip title="Photo credit" onPress={() => link(card.media!.creditUrl!)} />}
      </View>
      {linkError && <Text selectable accessibilityRole="alert" style={s.secondary}>{linkError}</Text>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: G.surface, borderWidth: 1, borderColor: G.line, borderRadius: 18, overflow: "hidden" },
  hero: { borderRadius: 22 },
  scene: { alignItems: "stretch" },
  textScene: { backgroundColor: G.subtle },
  sceneCopy: { paddingHorizontal: 14, paddingVertical: 10, gap: 3 },
  heroImage: { width: "100%", aspectRatio: 1.72, maxHeight: 330, backgroundColor: G.subtle },
  image: { width: "100%", aspectRatio: 2.4, maxHeight: 185, backgroundColor: G.subtle },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  kicker: { flexDirection: "row", alignItems: "center", gap: 5 },
  overline: { ...typeStyles.secondary, color: G.emphasis },
  title: { ...typeStyles.headline, flexShrink: 1, color: G.text },
  footer: { minHeight: 48, paddingHorizontal: 10, alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 2 },
  iconButton: { alignItems: "center", justifyContent: "center" },
  why: { justifyContent: "center", paddingHorizontal: 5, flexShrink: 1 },
  actionLabel: { ...typeStyles.action, color: G.action },
  credit: { marginLeft: "auto", paddingHorizontal: 5, flexShrink: 1 },
  explanation: { padding: 12, gap: 8, borderTopColor: G.line, borderTopWidth: 1 },
});
