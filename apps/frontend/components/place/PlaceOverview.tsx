import { useAppLanguage } from "../../providers/AppLanguageProvider";
import LocalizedTravelText from "../language/LocalizedTravelText";
import { useCallback, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { Linking, StyleSheet, View } from "react-native";
import { MapPin } from "lucide-react-native";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import { Directions } from "../common/PlaceAccess";
import { Pressable } from "../common/EditorialControls";
import Text from "../common/ReadableText";
import SavePlaceButton from "../common/SavePlaceButton";
import CheckInButton from "../passport/CheckInButton";
import { ManualCheckIn } from "../passport/ManualPassport";
import { GUIDE as G } from "../../constants/colors";
import { CURATED_BY_ID } from "../../constants/curatedMedia";
import type { Place } from "../../services/contracts";
import { appStore } from "../../stores/appStore";
import { useSuvidha } from "../../stores/suvidhaStore";
import { addPlaceToDraft } from "./tripDraft";
import { hubLink } from "./placeContext";

export const hasCoordinates = (place: Place) =>
  Number.isFinite(place.lat) && Number.isFinite(place.lng);

export function PlaceHero({ place }: { place: Place }) {
  const { t } = useAppLanguage();
  const curated = CURATED_BY_ID.get(place.id);
  const photos = [...(curated ? [curated.image] : []), ...place.images.map(uri => ({ uri }))];
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<Set<number>>(() => new Set());
  return <View style={s.group}>
    {photos.length > 0 && !failed.has(index) ? <Image
      key={index}
      source={photos[index]}
      accessibilityLabel={`Photograph of ${place.name}`}
      accessible
      contentFit="cover"
      style={styles.hero}
      onError={() => {
        setFailed(current => new Set(current).add(index));
        const next = photos.findIndex((_, i) => i !== index && !failed.has(i));
        if (next >= 0) setIndex(next);
      }}
    /> : <View style={styles.photoFallback}>
      <MapPin size={28} color={G.action} />
      <Text style={s.secondary}>{t("screenPhotoUnavailable")}</Text>
    </View>}
    {curated && index === 0 && !failed.has(0) && <Text style={s.secondary}>Photo by {curated.author} · {curated.license}</Text>}
    <View style={s.row}>
      {hasCoordinates(place) && place.lat != null && place.lng != null && <Directions lat={place.lat} lng={place.lng} />}
      <SavePlaceButton light id={place.id} />
      {(place.cityName || place.stateName) && <AddToTrip place={place} />}
    </View>
    {photos.length > 1 && <View style={s.row}>
      {photos.map((source, i) => <Pressable key={i} accessibilityLabel={`Show photo ${i + 1} of ${photos.length}`}
        accessibilityState={{ selected: index === i, disabled: failed.has(i) }}
        disabled={failed.has(i)} onPress={() => setIndex(i)}
        style={[styles.thumbnail, index === i && { borderColor: G.action }]}>
        <Image source={source} contentFit="cover" style={styles.thumbnailImage} />
      </Pressable>)}
    </View>}
  </View>;
}

function AddToTrip({ place }: { place: Place }) {
  const { t } = useAppLanguage();
  const { relaxedPace } = useSuvidha();
  const opening = useRef(false);
  const [message, setMessage] = useState("");
  useFocusEffect(useCallback(() => { opening.current = false; }, []));

  function add() {
    if (opening.current) return;
    const { plannerDraft, setPlannerDraft, setDestinationState } = appStore.getState();
    const result = addPlaceToDraft(place, plannerDraft, relaxedPace);
    if (result.kind === "different-destination") {
      setMessage(`Your draft is for ${plannerDraft?.destination}. Finish or change that draft in Trips before adding this place.`);
      return;
    }
    if (result.kind === "full") {
      setMessage("The draft’s Must visit field is full. Edit it in Trips to make room.");
      return;
    }
    if (result.kind !== "ready" && result.kind !== "included") return;
    opening.current = true;
    if (result.kind === "ready") setPlannerDraft(result.draft);
    setDestinationState(place.stateName);
    router.push({ pathname: "/trip-preferences", params: { resume: "1", draft: "1" } });
  }

  return <View style={s.group}>
    <Action title={t("screenAddToTrip")} variant="primary" onPress={add} />
    {!!message && <Text style={s.secondary} accessibilityLiveRegion="polite">{message}</Text>}
    {!!message && <Action title={t("screenOpenTrips")} onPress={() => router.push("/trips")} />}
  </View>;
}

export function VisitDetails({ place, date }: { place: Place; date?: string }) {
  const { t } = useAppLanguage();
  const [showSources, setShowSources] = useState(false);
  const [failedSource, setFailedSource] = useState<string>();
  const curated = CURATED_BY_ID.get(place.id);
  const visit = place.id === tajVisit.id ? tajVisit : null;
  const source = place.attribution?.url || place.wikipediaUrl;
  const updated = place.updatedAt ? new Date(place.updatedAt) : null;
  function openSource(url: string) {
    if (!/^https?:\/\//i.test(url)) return;
    setFailedSource(undefined);
    void Linking.openURL(url).catch(() => setFailedSource(url));
  }

  return <>
    <View style={styles.facts}>
      <Text accessibilityRole="header" style={s.heading}>{t("screenPlanYourVisit")}</Text>
      <Text style={s.body}>Opening hours · {place.timings?.trim() || "Unavailable"}</Text>
      <Text style={s.body}>Tickets · {place.entryFee == null ? t("screenEntryFeeUnavailable") :
        place.entryFee === 0 ? t("screenListedAsFree") : `Listed entry fee ₹${place.entryFee.toLocaleString("en-IN")}`}</Text>
      <Text style={s.body}>Visit duration · {visit?.duration || "Unavailable"}</Text>
      <Text style={s.body}>Access notes · {visit?.access || "Check with the venue about step-free access and other needs."}</Text>
      <Text style={s.secondary}>{t("screenCatalogDetailsCanChangeConfirmHoursAnd")}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: showSources }}
        onPress={() => setShowSources(value => !value)} style={styles.sourceToggle}>
        <Text style={styles.link}>{showSources ? t("screenHideSourcesAndPhotoCredits") : t("screenSourcesAndPhotoCredits")}</Text>
      </Pressable>
      {showSources && <View style={s.group}>
        <Text style={s.body}>Aaroh place catalog{updated && Number.isFinite(updated.getTime()) ?
          ` · Updated ${updated.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}` : ""}</Text>
        {source && /^https?:\/\//i.test(source) ? <Action title={place.attribution?.text || "Read the source"}
          onPress={() => openSource(source)} /> : <Text style={s.secondary}>{place.attribution?.text || place.source || "Original source unavailable"}</Text>}
        {visit?.sources.map(item => <Action key={item.url} title={item.label} onPress={() => openSource(item.url)} />)}
        {!!place.attribution?.license && <Text style={s.secondary}>Text licence · {place.attribution.license}</Text>}
        {!!place.attribution?.imageCredit && <Text style={s.secondary}>{place.attribution.imageCredit}</Text>}
        {curated && <Action title={`Photo by ${curated.author} · ${curated.license}`} onPress={() => openSource(curated.sourceUrl)} />}
        {!!failedSource && <Text selectable accessibilityRole="alert" style={s.body}>Couldn’t open the source. {failedSource}</Text>}
      </View>}
    </View>
    {!!place.historyBrief && <View style={s.group}>
      <Text accessibilityRole="header" style={s.heading}>{t("screenAboutThisPlace")}</Text>
      <LocalizedTravelText text={place.historyBrief} automatic style={s.body} />
    </View>}
    <View style={s.row}>
      {hasCoordinates(place) && <Action title={t("screenSeeDistanceAndDirection")} onPress={() =>
        router.push({ pathname: "/place-view", params: hubLink(place, date).params })} />}
      <Action title={t("screenScanAMonument")} onPress={() => router.push({
        pathname: "/scanner", params: { city: place.cityName ?? "", date },
      })} />
      <Action title={t("screenConservationProjects")} onPress={() => router.push({
        pathname: "/feature/[id]", params: { id: "dharohar", placeId: place.id },
      })} />
    </View>
  </>;
}

export function PlacePassport({ place }: { place: Place }) {
  const { t } = useAppLanguage();
  return <View style={s.group}>
    <Text accessibilityRole="header" style={s.heading}>{t("screenCulturalPassport")}</Text>
    {hasCoordinates(place) && <CheckInButton placeId={place.id} placeName={place.name} />}
    <ManualCheckIn place={place} />
    <Action title={t("screenOpenCulturalPassport")} onPress={() => router.push("/passport")} />
  </View>;
}

const tajVisit = {
  id: "7fbb4af3-2850-41cc-92b4-92ed6240f971",
  duration: "Official night-view slots last 30 minutes. Daytime duration is unavailable.",
  access: "Battery buses and golf carts run from the parking areas to the gates. Check step-free access with the venue.",
  sources: [
    { label: "Uttar Pradesh Tourism · Visitor FAQ", url: "https://www.tajmahal.gov.in/faqs.aspx" },
    { label: "Uttar Pradesh Tourism · Visitor rules and access", url: "https://www.tajmahal.gov.in/dos-and-donts.aspx" },
    { label: "Uttar Pradesh Tourism · Opening hours and tickets", url: "https://www.tajmahal.gov.in/visiting-hours.aspx" },
  ],
};

const styles = StyleSheet.create({
  hero: { width: "100%", aspectRatio: 4 / 3, maxHeight: 390, borderRadius: 18, backgroundColor: G.subtle },
  photoFallback: { minHeight: 90, flexDirection: "row", gap: 12, alignItems: "center", padding: 16, borderRadius: 18, backgroundColor: G.subtle },
  thumbnail: { width: 56, height: 56, padding: 2, borderRadius: 12, borderWidth: 2, borderColor: "transparent" },
  thumbnailImage: { width: "100%", height: "100%", borderRadius: 8, backgroundColor: G.subtle },
  facts: { gap: 10, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: G.line, backgroundColor: G.surface },
  sourceToggle: { justifyContent: "center", minHeight: 48 },
  link: { ...s.body, color: G.action, textDecorationLine: "underline" },
});
