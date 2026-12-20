import { Platform } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action } from "../../components/common/JourneyScreen";
import Karigar from "../../components/community/Karigar";
import Dharohar from "../../components/community/Dharohar";
import Suraksha from "../../components/community/Suraksha";
import { SHOWCASE } from "../../constants/showcase";
import Suvidha from "../../components/previews/Suvidha";
import TravelJournal from "../../components/previews/TravelJournal";
import Wardrobe from "../../components/previews/Wardrobe";
import { resolveFeatureDispatch } from "../../lib/threads";

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default function FeatureDetail() {
  const params = useLocalSearchParams<{
    id: string;
    garment?: string;
    state?: string;
    occasion?: string;
    city?: string;
    mode?: string;
    placeId?: string;
  }>();

  const id = firstParam(params.id)?.trim();
  if (id === "karigar") return <Karigar initialCity={firstParam(params.city)} />;
  if (id === "dharohar") {
    const placeId = firstParam(params.placeId);
    return <Dharohar key={placeId} initialPlaceId={placeId} />;
  }
  if (id === "suraksha") return <Suraksha />;
  const target = resolveFeatureDispatch(id, Platform.OS === "web", SHOWCASE);

  if (target.kind === "suvidha") return <Suvidha />;
  if (target.kind === "safarnama") return <TravelJournal />;
  if (target.kind === "wardrobe") {
    return (
      <Wardrobe
        entryAlias={target.alias}
        initialGarment={firstParam(params.garment)}
        initialState={firstParam(params.state)}
        initialOccasion={firstParam(params.occasion)}
        initialCity={firstParam(params.city)}
        initialMode={firstParam(params.mode)}
      />
    );
  }
  if (target.kind === "redirect") return <Redirect href={target.href} />;

  // Legacy gallery links use redirect above; unknown or retired IDs recover cleanly here.
  return (
    <JourneyScreen
      light
      parent="/showcase"
      title="Link not found"
      intro="This link isn’t available here. Browse the guide to find another way to explore."
    >
      {target.id === "monument-ar" && (
        <Action title="Compare Taj Mahal photos" onPress={() => router.replace("/monument-time")} />
      )}
      <Action variant="primary" title="Feature guide" onPress={() => router.replace("/showcase")} />
    </JourneyScreen>
  );
}
