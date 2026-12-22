import { GARMENT_REFERENCES, type GarmentReferenceId } from "@aaroh/shared";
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

const bundledPhotos: Record<GarmentReferenceId, ImageSourcePropType> = {
  "angarkha": require("../../../../packages/shared/assets/garments/angarkha.jpg"),
  "banarasi-saree": require("../../../../packages/shared/assets/garments/banarasi-saree.jpg"),
  "bandhani": require("../../../../packages/shared/assets/garments/bandhani.jpg"),
  "dhoti": require("../../../../packages/shared/assets/garments/dhoti.jpg"),
  "kanjeevaram-saree": require("../../../../packages/shared/assets/garments/kanjeevaram-saree.jpg"),
  "kurta": require("../../../../packages/shared/assets/garments/kurta.jpg"),
  "lehenga-choli": require("../../../../packages/shared/assets/garments/lehenga-choli.jpg"),
  "lungi": require("../../../../packages/shared/assets/garments/lungi.jpg"),
  "mekhela-chador": require("../../../../packages/shared/assets/garments/mekhela-chador.jpg"),
  "paithani-saree": require("../../../../packages/shared/assets/garments/paithani-saree.jpg"),
  "phulkari-dupatta": require("../../../../packages/shared/assets/garments/phulkari-dupatta.jpg"),
  "sherwani": require("../../../../packages/shared/assets/garments/sherwani.jpg"),
  "turban-pagri": require("../../../../packages/shared/assets/garments/turban-pagri.jpg"),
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
  const id = garment.id as GarmentReferenceId;
  const catalog = GARMENT_REFERENCES[id];
  const reference = outfit?.referenceUrl ?? catalog?.referenceUrl;
  const bundled = bundledPhotos[id];
  const usesRemotePhoto = !!reference && reference !== failedReference &&
    (!bundled || reference !== catalog?.referenceUrl);
  const garmentPhoto = usesRemotePhoto ? { uri: reference } : bundled;

  return (
    <JourneyScreen light parent="/explore" title="Traditional attire">
      <View style={styles.layout}>
        <View style={styles.card}>
          <View style={styles.art}>
            {garmentPhoto
              ? <Image source={garmentPhoto} resizeMode="contain" style={styles.image}
                  accessibilityLabel={garment.name} onError={usesRemotePhoto ? () => setFailedReference(reference) : undefined} />
              : <GarmentIllustration name={garment.name} colour={garment.id === "paithani-saree" ? "#6A3073" : "#A93E4C"} pattern="zari" scale={1.08} />}
          </View>
          <View style={styles.copy}>
            <Text style={styles.metadata}>{garment.region} · {garment.fabric}</Text>
            <Text accessibilityRole="header" style={styles.name}>{garment.name}</Text>
            <Text style={styles.description}>{garment.detail}</Text>
            {garmentPhoto && catalog && reference === catalog.referenceUrl && <Text accessibilityRole="link" style={styles.caption}
              onPress={() => void Linking.openURL(catalog.sourceUrl).catch(() => {})}>
              Photo · {catalog.credit} · {catalog.license} · resized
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
              {!!bundledPhotos[item.id as GarmentReferenceId] && <Image source={bundledPhotos[item.id as GarmentReferenceId]} style={styles.thumbnail} />}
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
