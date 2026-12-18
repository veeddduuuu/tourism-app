import { Redirect, router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action } from "../../components/common/JourneyScreen";
import { SHOWCASE } from "../../constants/showcase";
import Suvidha from "../../components/previews/Suvidha";
import TravelJournal from "../../components/previews/TravelJournal";
import Wardrobe from "../../components/previews/Wardrobe";
import { Platform } from "react-native";

export default function FeatureDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (id === "suvidha") return <Suvidha />;
  if (id === "safarnama") return <TravelJournal />;
  if (id === "wardrobe" || id === "try-on") return <Wardrobe />;
  const feature = SHOWCASE.find((item) => item.id === id && (!item.webOnly || Platform.OS === "web"));
  // Legacy gallery links still work. Camera-based identification stays unavailable.
  const target = id === "cinema" ? { title: "Photo gallery", route: "/cinema" as const } : feature;
  if (target) return <Redirect href={target.route} />;
  return (
    <JourneyScreen
      light
      parent="/showcase"
      title="Feature unavailable"
      intro="This link isn’t available here. Browse the guide to find another way to explore."
    >
      {id === "monument-ar" && (
        <Action title="Compare Taj Mahal photos" onPress={() => router.replace("/monument-time")} />
      )}
      <Action variant="primary" title="Feature guide" onPress={() => router.replace("/showcase")} />
    </JourneyScreen>
  );
}
