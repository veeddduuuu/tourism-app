import { useState } from "react";
import { Image, Linking, StyleSheet, View, type ImageSourcePropType } from "react-native";
import JourneyScreen, { Action } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import PressableScale from "../common/PressableScale";
import GarmentIllustration from "./GarmentIllustration";
import { PhotoForm, usePhotoTryOnOutfits } from "./PhotoTryOn";
import { filterGarments, GARMENT_STORIES, OCCASION_FILTERS, resolveInitialGarmentIndex, STATE_FILTERS } from "../../lib/threads";

const catalogPhotos: Record<string, { image: ImageSourcePropType; credit: string; source: string }> = {
  "paithani-saree": {
    image: require("../../assets/images/paithani-saree.webp"),
    credit: "NBMSSILKSAREE",
    source: "https://commons.wikimedia.org/wiki/File:Half_allover_work_paithani_saree.webp",
  },
  "kanjeevaram-saree": {
    image: require("../../assets/images/kanjeevaram-saree.webp"),
    credit: "Hiart · Honolulu Museum of Art",
    source: "https://commons.wikimedia.org/wiki/File:Sari_from_Kanchipuram,_India,_Honolulu_Museum_of_Art,_accession_8736.1.JPG",
  },
  "kurta": {
    image: require("../../assets/images/sky-blue-kurta.webp"),
    credit: "Equatorstores",
    source: "https://commons.wikimedia.org/wiki/File:Sky_Blue_Kurta_(1).jpg",
  },
};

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
  const catalog = catalogPhotos[garment.id];
  const garmentPhoto = referenceSource ?? catalog?.image;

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
            {!referenceSource && catalog && <Text accessibilityRole="link" style={styles.caption}
              onPress={() => void Linking.openURL(catalog.source).catch(() => {})}>
              Photo · {catalog.credit} · CC0
            </Text>}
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
            <PressableScale key={item.id} style={styles.garmentRow} accessibilityLabel={item.name}
              accessibilityState={{ selected: index === itemIndex }} onPress={() => {
                setIndex(itemIndex);
                setBrowsing(false);
              }}>
              {!!catalogPhotos[item.id] && <Image source={catalogPhotos[item.id].image} style={styles.thumbnail} />}
              <View style={{ flex: 1 }}>
                <Text style={styles.metadata}>{item.name}</Text>
                <Text style={styles.caption}>{item.region}</Text>
              </View>
            </PressableScale>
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
  garments: { backgroundColor: G.surface, borderRadius: 16, paddingHorizontal: 12 },
  garmentRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: G.line },
  thumbnail: { width: 38, height: 44, borderRadius: 6 },
});
