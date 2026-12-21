import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import JourneyScreen, { Action } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import GarmentIllustration from "./GarmentIllustration";
import { PhotoForm, usePhotoTryOnOutfits } from "./PhotoTryOn";
import { filterGarments, GARMENT_STORIES, OCCASION_FILTERS, resolveInitialGarmentIndex, STATE_FILTERS } from "../../lib/threads";

export default function Wardrobe({ initialGarment, initialState, initialOccasion }: {
  initialGarment?: string;
  initialState?: string;
  initialOccasion?: string;
}) {
  const state = STATE_FILTERS.find(value => value.toLowerCase() === initialState?.trim().toLowerCase()) ?? "All";
  const occasion = OCCASION_FILTERS.find(value => value.toLowerCase() === initialOccasion?.trim().toLowerCase()) ?? "All";
  const regional = filterGarments(state, occasion);
  const [index, setIndex] = useState(() => initialGarment
    ? resolveInitialGarmentIndex(initialGarment)
    : regional[0]?.index ?? 0);
  const [browsing, setBrowsing] = useState(false);
  const [failedReference, setFailedReference] = useState("");
  const garment = GARMENT_STORIES[index];
  const { outfits, loading } = usePhotoTryOnOutfits();
  const outfit = outfits.find(item => item.garmentId === garment.id);
  const reference = outfit?.referenceUrl;
  const referenceSource = reference && reference !== failedReference ? { uri: reference } : undefined;
  // CC0 photograph by NBMSSILKSAREE, via Wikimedia Commons.
  const garmentPhoto = referenceSource ?? (garment.id === "paithani-saree"
    ? require("../../assets/images/paithani-saree.webp") : undefined);

  return (
    <JourneyScreen light parent="/explore" title="Traditional attire">
      <View style={styles.layout}>
        <View style={styles.card}>
          <View style={styles.art}>
            {garmentPhoto
              ? <Image source={garmentPhoto} resizeMode="contain" style={styles.image}
                  accessibilityLabel={garment.name} onError={referenceSource ? () => setFailedReference(referenceSource.uri) : undefined} />
              : <GarmentIllustration name={garment.name} colour={garment.id === "paithani-saree" ? "#6A3073" : "#A93E4C"} pattern="zari" scale={1.08} />}
          </View>
          <View style={styles.copy}>
            <Text style={styles.metadata}>{garment.region} · {garment.fabric}</Text>
            <Text accessibilityRole="header" style={styles.name}>{garment.name}</Text>
            <Text style={styles.description}>{garment.detail}</Text>
            {!garmentPhoto && <Text style={styles.caption}>Garment illustration</Text>}
            {outfit ? <PhotoForm key={garment.id} outfit={outfit} /> : (
              <Text accessibilityLiveRegion="polite" style={styles.caption}>
                {loading ? "Checking photo try-on…" : "Photo try-on is unavailable for this garment right now."}
              </Text>
            )}
          </View>
        </View>
        <Action title={browsing ? "Close garment list" : "Browse garments"} onPress={() => setBrowsing(!browsing)} />
        {browsing && <View style={styles.garments}>
          {GARMENT_STORIES.map((item, itemIndex) => (
            <Action key={item.id} title={item.name} disabled={index === itemIndex} onPress={() => {
              setIndex(itemIndex);
              setBrowsing(false);
            }} />
          ))}
        </View>}
      </View>
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  layout: { width: "100%", maxWidth: 520, alignSelf: "center", gap: 16 },
  card: { borderRadius: 24, padding: 12, backgroundColor: G.surface, borderWidth: 1, borderColor: G.line },
  art: { overflow: "hidden", borderRadius: 18, backgroundColor: "#162538" },
  image: { width: "100%", height: 300 },
  copy: { paddingHorizontal: 8, paddingTop: 15, paddingBottom: 6, gap: 8 },
  metadata: { ...typeStyles.action, color: G.action, fontSize: 13 },
  name: { ...typeStyles.headline, color: G.text, fontSize: 29, lineHeight: 36 },
  description: { ...typeStyles.body, color: G.text, fontSize: 16, lineHeight: 24 },
  caption: { ...typeStyles.body, color: G.secondary, fontSize: 13, lineHeight: 19 },
  garments: { gap: 8 },
});
