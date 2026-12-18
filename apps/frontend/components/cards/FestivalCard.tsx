import { editorialStyles } from "../../constants/editorialStyles";
import { router } from "expo-router";
import { guideStyles as s } from "../common/JourneyScreen";
import { styles as culture } from "../discovery/CultureControls";
import ReadableText from "../common/ReadableText";
import FestivalPhoto from "../festivals/FestivalPhoto";
import { Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MapPin } from "lucide-react-native";

import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import PressableScale from "../common/PressableScale";
import { CTA_BACKGROUND } from "../festivals/StatusMessage";
import { useAvatar } from "../../hooks/useAvatar";

interface Props {
  light?: boolean;
  item: {
    id: string | number;
    name: string;
    state: string;
    /** Month name ("October"); empty when the catalog has none. */
    month: string;
    /** Only ever a real, data-backed date — leave empty otherwise. */
    date?: string;
    /** e.g. "Lasts 5 days", from the catalog's durationDays. */
    duration?: string;
    description?: string;
    image: { uri: string };
  };
}

/**
 * Full-width vertical storytelling card for festivals. Big image, month
 * badge overlapping the image edge, display-serif title, and a description
 * excerpt — reads like a magazine spread instead of a carousel strip.
 * Opens the festival detail screen.
 */
export default function FestivalCard({ item, light }: Props) {
  const avatar = useAvatar();

  const handlePress = () => {
    avatar.react("festivalContent", {
      customMessage: `${item.name} is one of India's most vibrant celebrations! 🎉`,
    });
    router.push({
      pathname: "/festival/[id]",
      params: { id: String(item.id) },
    });
  };

  const meta = [item.date, item.duration].filter(Boolean).join(" · ");
  const a11yLabel = [
    item.name,
    item.state,
    item.month ? `during ${item.month}` : null,
    item.date,
    item.duration,
  ]
    .filter(Boolean)
    .join(", ");

  if (light) return <PressableScale style={culture.card} onPress={handlePress}
    accessibilityLabel={a11yLabel} accessibilityHint="Opens festival details">
    <FestivalPhoto name={item.name} />
    <ReadableText style={s.heading}>{item.name}</ReadableText>
    <ReadableText style={s.secondary}>{[item.state, item.month && `Usually in ${item.month}`, meta].filter(Boolean).join(" · ")}</ReadableText>
    {!!item.description && <ReadableText style={s.body}>{item.description}</ReadableText>}
    <ReadableText style={culture.label}>Festival guide →</ReadableText>
  </PressableScale>;

  return (
    <PressableScale
      style={styles.card}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityHint="Opens festival details"
    >
      <Image
        source={item.image}
        style={styles.image}
        accessible={false}
        accessibilityIgnoresInvertColors
      />

      <LinearGradient
        colors={["transparent", "rgba(9,9,11,0.35)", "rgba(9,9,11,0.96)"]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />

      {item.month ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>During {item.month}</Text>
        </View>
      ) : null}

      <View style={styles.content}>
        <Text style={styles.title}>{item.name}</Text>

        <View style={styles.row}>
          <MapPin color={COLORS.primary} size={13} />
          <Text style={styles.state}>{item.state}</Text>

          {meta ? <Text style={styles.date}> · {meta}</Text> : null}
        </View>

        {item.description ? (
          <Text style={styles.description} numberOfLines={2}>
            {item.description}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 240,
    overflow: "hidden",
    marginBottom: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
    ...editorialStyles.cultureCard,
  },

  image: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },

  badge: {
    position: "absolute",
    top: 0,
    left: 20,
    backgroundColor: CTA_BACKGROUND,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },

  badgeText: {
    color: "white",
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.small,
    letterSpacing: 0.5,
  },

  content: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 20,
    paddingTop: 56,
  },

  title: {
    color: "white",
    fontSize: FONT_SIZE.hero,
    textShadowColor: "rgba(0,0,0,0.5)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
    ...editorialStyles.title,
  },

  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    marginTop: 8,
  },

  state: {
    color: "#E4E4E7",
    marginLeft: 5,
    fontSize: FONT_SIZE.caption,
  },

  date: {
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.caption,
  },

  description: {
    color: "#C7C7CC",
    marginTop: 10,
    fontSize: FONT_SIZE.caption,
    lineHeight: 20,
  },
});
