import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useRef as useScrollRef, useState } from "react";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useIsFocused } from "@react-navigation/native";
import { router, type Href } from "expo-router";
import { Image } from "expo-image";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ChevronRight,
  CloudSun,
  Compass,
  Heart,
  History,
  Luggage,
  MapPin,
  MessageCircle,
  Navigation,
  NotebookPen,
  Search,
  Sparkles,
  Stamp,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
import Button from "../../components/common/Button";
import { TextInput } from "../../components/common/EditorialControls";
import PressableScale from "../../components/common/PressableScale";
import Text from "../../components/common/ReadableText";
import AppHeader from "../../components/home/AppHeader";
import GlassSearch from "../../components/home/GlassSearch";
import { GetStartedCard, TourAnchor } from "../../components/tour/Guidance";
import { GUIDE as G } from "../../constants/colors";
import { CURATED_MEDIA } from "../../constants/curatedMedia";
import { SHOWCASE } from "../../constants/showcase";
import { typeStyles } from "../../constants/typography";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useTripVisits } from "../../hooks/useTripVisits";
import { dailyOrder } from "../../lib/explore";
import {
  countdownLabel,
  homeAction,
  rotatingFeatureIntro,
  selectHomeTrip,
} from "../../lib/homeAction";
import { useHomeCity, useRecentSearches } from "../../lib/homeContext";
import { indiaDate, nextTripStop } from "../../lib/tripCompanion";
import { useAppAuth } from "../../providers/authContext";
import { useTripTracking } from "../../providers/TripTrackingProvider";
import type { TripPlan } from "../../services/contracts";
import { getCities, getPlaces } from "../../services/endpoints/places";
import { getTripHistory } from "../../services/endpoints/trip";
import { useAppStore } from "../../stores/appStore";
import { useWishlist } from "../../stores/wishlistStore";

function formatInr(amount: number | undefined): string | null {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) return null;
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function PrimaryActionCard({
  eyebrow,
  title,
  detail,
  label,
  href,
  beforeOpen,
}: {
  eyebrow?: string;
  title: string;
  detail: string;
  label: string;
  href: Href;
  beforeOpen?: () => void;
}) {
  const { t } = useAppLanguage();
  return (
    <View style={s.trip}>
      <View style={s.tripIntro}>
        <View style={[s.copy, { minWidth: 156 }]}>
          {!!eyebrow && <Text style={s.eyebrow}>{eyebrow}</Text>}
          <Text accessibilityRole="header" style={s.heading}>
            {title}
          </Text>
          <Text style={s.detail}>{detail}</Text>
        </View>
        <Image
          source={require("../../assets/images/aaroh-travel-poster.jpg")}
          style={s.art}
          contentFit="cover"
          accessibilityLabel={t("screenAarohTravelIllustration")}
        />
      </View>
      <Button
        title={label}
        icon={<ArrowRight color={G.inverse} size={20} />}
        onPress={() => {
          beforeOpen?.();
          router.push(href);
        }}
      />
    </View>
  );
}

function ActionRow({
  icon: Icon,
  title,
  detail,
  href,
  accent,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  href: Href;
  accent?: boolean;
}) {
  return (
    <PressableScale
      accessibilityLabel={`${title}. ${detail}`}
      style={s.link}
      onPress={() => router.push(href)}
    >
      <View style={s.iconBadge}>
        <Icon color={accent ? G.emphasis : G.action} size={20} />
      </View>
      <View style={s.copy}>
        <Text style={s.label}>{title}</Text>
        <Text style={s.detail}>{detail}</Text>
      </View>
      <ChevronRight color={G.action} size={20} />
    </PressableScale>
  );
}

function ActionTile({
  icon: Icon,
  title,
  detail,
  href,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  href: Href;
}) {
  return (
    <PressableScale
      accessibilityLabel={`${title}. ${detail}`}
      style={s.tile}
      onPress={() => router.push(href)}
    >
      <View style={s.iconBadge}>
        <Icon color={G.action} size={20} />
      </View>
      <Text style={s.label}>{title}</Text>
      <Text style={s.detail}>{detail}</Text>
    </PressableScale>
  );
}

function CitySelectorCard() {
  const { t } = useAppLanguage();
  const { city, setCity } = useHomeCity();
  const [picking, setPicking] = useState(false);
  const [filter, setFilter] = useState("");
  const cities = useApiQuery((signal) => (picking ? getCities(undefined, signal) : Promise.resolve(null)), [picking]);
  const matches = (cities.data ?? [])
    .filter((item) => !filter.trim() || item.name.toLowerCase().includes(filter.trim().toLowerCase()))
    .slice(0, 6);

  return (
    <View style={s.card}>
      <View style={s.section}>
        <View style={s.cityTitleRow}>
          <MapPin color={G.emphasis} size={20} />
          <View style={s.copy}>
            <Text style={s.eyebrow}>{t("screenDiscoveryCity")}</Text>
            <Text style={s.label}>{city ? `${city.name}${city.stateName ? `, ${city.stateName}` : ""}` : t("screenAllIndia")}</Text>
          </View>
        </View>
        <PressableScale
          accessibilityLabel={picking ? t("screenCloseCityPicker") : t("screenChangeDiscoveryCity")}
          style={s.pillBtn}
          onPress={() => {
            setPicking((prev) => !prev);
            setFilter("");
          }}
        >
          <Text style={s.action}>{picking ? t("screenDone") : t("screenChange")}</Text>
        </PressableScale>
      </View>
      {city && !picking && (
        <View style={s.chipRow}>
          <PressableScale
            style={s.chip}
            onPress={() => router.push({ pathname: "/place-hub", params: { city: city.name } })}
          >
            <Text style={s.chipText}>Explore {city.name}</Text>
          </PressableScale>
          <PressableScale style={s.chip} onPress={() => setCity(null)}>
            <Text style={s.chipText}>{t("screenResetToAllIndia")}</Text>
          </PressableScale>
        </View>
      )}
      {picking && (
        <View style={s.top}>
          <TextInput
            accessibilityLabel={t("screenFilterCities")}
            placeholder={t("screenTypeACityLikePuneOrJaipur")}
            value={filter}
            onChangeText={setFilter}
            style={s.input}
          />
          <View style={s.chipRow}>
            <PressableScale
              style={[s.chip, !city && s.chipActive]}
              onPress={() => {
                setCity(null);
                setPicking(false);
              }}
            >
              <Text style={s.chipText}>{t("screenAllIndia")}</Text>
            </PressableScale>
            {matches.map((item) => (
              <PressableScale
                key={item.id}
                style={[s.chip, city?.name === item.name && s.chipActive]}
                onPress={() => {
                  setCity({ name: item.name, stateName: item.stateName ?? null });
                  setPicking(false);
                  setFilter("");
                }}
              >
                <Text style={s.chipText}>{item.name}</Text>
              </PressableScale>
            ))}
          </View>
          {cities.loading && <Text style={s.detail}>{t("screenLoadingCities")}</Text>}
          {cities.error && (
            <PressableScale style={s.all} onPress={cities.refetch}>
              <Text style={s.action}>{t("screenRetryLoadingCities")}</Text>
            </PressableScale>
          )}
        </View>
      )}
    </View>
  );
}

function DailyDiscoveryCard({ today }: { today: string }) {
  const { t } = useAppLanguage();
  const { city } = useHomeCity();
  const cityPlaces = useApiQuery(
    (signal) => (city ? getPlaces({ city: city.name, limit: 3 }, signal) : Promise.resolve(null)),
    [city?.name],
  );
  const todayDate = new Date(`${today}T00:00:00Z`);
  const fallback = dailyOrder(CURATED_MEDIA, todayDate)[0];
  const cityPick = cityPlaces.data?.items.find((item) => item.images?.length);
  const title = cityPick ? cityPick.name : fallback.place;
  const subtitle = cityPick
    ? `${cityPick.cityName ?? city?.name ?? "India"}${cityPick.stateName ? ` · ${cityPick.stateName}` : ""}`
    : `${fallback.state} · ${t("screenDailyDiscovery")}`;
  const href: Href = cityPick ? `/destination/${cityPick.id}` : `/destination/${fallback.id}`;
  const imageSource = cityPick?.images?.[0] ? { uri: cityPick.images[0] } : fallback.image;

  return (
    <View style={s.top}>
      <View style={s.section}>
        <Text accessibilityRole="header" style={s.heading}>
          {city ? `One discovery in ${city.name}` : t("screenTodaySDiscovery")}
        </Text>
        <PressableScale style={s.all} accessibilityLabel={t("screenOpenExplore")} onPress={() => router.navigate("/explore")}>
          <Text style={s.action}>{t("explore")}</Text>
        </PressableScale>
      </View>
      <PressableScale
        accessibilityLabel={`Open ${title}`}
        style={s.discoveryCard}
        onPress={() => router.push(href)}
      >
        <Image
          source={imageSource}
          style={s.discoveryImage}
          contentFit="cover"
          accessibilityLabel={title}
        />
        <View style={s.discoveryBody}>
          <Text style={s.eyebrow}>{subtitle}</Text>
          <Text style={s.heading}>{title}</Text>
          <Text style={s.action}>{t("screenOpenPlaceDetails")}</Text>
        </View>
      </PressableScale>
      {!cityPick && (
        <PressableScale
          accessibilityLabel={`${t("screenPhotoCredit")} · ${fallback.author}, ${fallback.license}`}
          style={s.all}
          onPress={() => router.push("/credits")}
        >
          <Text style={s.credit}>
            {t("screenPhotoCredit")} · {fallback.author} · {fallback.license}
          </Text>
        </PressableScale>
      )}
    </View>
  );
}

function RecentSearchesSection({ focused }: { focused: boolean }) {
  const { t } = useAppLanguage();
  const { items, clear } = useRecentSearches(focused);
  if (!items.length) {
    return (
      <ActionRow
        icon={Search}
        title={t("screenRecentSearches")}
        detail={t("screenSearchPlacesDishesRegionsOrFestivalsAcross")}
        href="/search"
      />
    );
  }
  return (
    <View style={s.card}>
      <View style={s.section}>
        <Text accessibilityRole="header" style={s.label}>
          {t("screenRecentSearches")}</Text>
        <PressableScale accessibilityLabel={t("screenClearRecentSearches")} style={s.all} onPress={clear}>
          <Text style={s.action}>{t("clear")}</Text>
        </PressableScale>
      </View>
      <View style={s.chipRow}>
        {items.map((term) => (
          <PressableScale
            key={term}
            accessibilityLabel={`Search again for ${term}`}
            style={s.chip}
            onPress={() => router.push({ pathname: "/search", params: { q: term } })}
          >
            <History color={G.action} size={15} />
            <Text style={s.chipText}>{term}</Text>
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

function CollectionsSection() {
  const { t } = useAppLanguage();
  const wishlist = useWishlist();
  const savedCount = wishlist.ids.length;
  return (
    <View style={s.top}>
      <Text accessibilityRole="header" style={s.heading}>
        {t("screenCollections")}</Text>
      <View style={s.tileGrid}>
        <ActionTile
          icon={Heart}
          title={t("screenSavedPlaces")}
          detail={savedCount ? `${savedCount} saved on this device` : t("screenSavePlacesToRevisit")}
          href="/wishlist"
        />
        <ActionTile
          icon={Stamp}
          title={t("screenCulturalPassport")}
          detail={t("screenVisitStampsAndAlbum")}
          href="/passport"
        />
      </View>
    </View>
  );
}

function RotatingIntroSection({ today }: { today: string }) {
  const { t } = useAppLanguage();
  const intro = rotatingFeatureIntro(SHOWCASE, today, Platform.OS === "web");
  if (!intro) return null;
  return (
    <View style={s.card}>
      <View style={s.section}>
        <View style={s.cityTitleRow}>
          <Sparkles color={G.emphasis} size={18} />
          <Text style={s.eyebrow}>{t("screenFeatureSpotlight")}</Text>
        </View>
        <PressableScale
          accessibilityLabel={t("screenBrowseAllFeatures")}
          style={s.all}
          onPress={() => router.push("/showcase")}
        >
          <Text style={s.action}>{t("screenAllFeatures")}</Text>
        </PressableScale>
      </View>
      <Text accessibilityRole="header" style={s.heading}>
        {intro.title}
      </Text>
      <Text style={s.detail}>{intro.summary}</Text>
      <PressableScale
        accessibilityLabel={`${intro.cta}: ${intro.title}`}
        style={s.all}
        onPress={() => router.push(intro.route)}
      >
        <Text style={s.action}>{intro.cta} →</Text>
      </PressableScale>
    </View>
  );
}

function ActiveTripSection({
  plan,
  today,
  savedId,
}: {
  plan: TripPlan;
  today: string;
  savedId?: string;
}) {
  const { t } = useAppLanguage();
  const setActivePlan = useAppStore((state) => state.setActivePlan);
  const progress = useTripVisits(plan.trip_id);
  const next = progress.ready && nextTripStop(plan.itinerary.days, progress.visits, today);
  const budgetText = formatInr(plan.budget?.total);

  return (
    <View style={s.stack}>
      <PrimaryActionCard
        eyebrow={`${t("screenActiveTrip")} · ${plan.destination}`}
        title={next ? next.name : plan.destination}
        detail={next ? `Next stop · ${next.date === today ? "Today" : next.date}` : t("screenYourRouteAndDailyStops")}
        label={next ? t("screenViewNextStop") : t("screenOpenTripCompanion")}
        beforeOpen={savedId ? () => setActivePlan({ ...plan, saved_trip_id: savedId }) : undefined}
        href={{ pathname: "/trip-companion", params: { trip: plan.trip_id, day: next ? next.date : today } }}
      />
      <View style={s.top}>
        <Text accessibilityRole="header" style={s.heading}>
          {t("screenOnTheRoadToday")}</Text>
        <View style={s.tileGrid}>
          <ActionTile icon={CloudSun} title={t("weather")} detail={`${t("screenForecastForTrip")} · ${plan.destination}`} href="/weather" />
          <ActionTile
            icon={Wallet}
            title={t("screenSpending")}
            detail={budgetText ? `${t("screenTripBudget")} · ${budgetText}` : t("screenRecordTripExpenses")}
            href="/budget"
          />
          <ActionTile
            icon={Navigation}
            title={t("nearbyEssentials")}
            detail={t("screenHospitalsPharmaciesAndLocalServices")}
            href={{ pathname: "/nearby-essentials", params: { city: plan.destination } }}
          />
          <ActionTile
            icon={NotebookPen}
            title={t("screenQuickJournal")}
            detail={t("screenAddANoteOrPhotoInSafarnama")}
            href="/feature/safarnama"
          />
        </View>
      </View>
      <ActionRow
        icon={Compass}
        title={t("screenTripCompanion")}
        detail={t("screenOpenFullDayScheduleMapAndStop")}
        href={{ pathname: "/trip-companion", params: { trip: plan.trip_id, day: today } }}
      />
    </View>
  );
}

function UpcomingTripSection({
  plan,
  daysUntil,
  savedId,
}: {
  plan: TripPlan;
  daysUntil: number;
  savedId?: string;
}) {
  const { t } = useAppLanguage();
  const setActivePlan = useAppStore((state) => state.setActivePlan);
  const budgetText = formatInr(plan.budget?.total);
  const startMonth = Number(plan.start_date.slice(5, 7));
  const packingHref: Href = savedId ? `/packing-list/${savedId}` : "/trips";

  return (
    <View style={s.stack}>
      <PrimaryActionCard
        eyebrow={t("screenUpcomingTrip")}
        title={plan.destination}
        detail={countdownLabel(daysUntil, plan.start_date)}
        label={t("screenOpenTripCompanion")}
        beforeOpen={savedId ? () => setActivePlan({ ...plan, saved_trip_id: savedId }) : undefined}
        href={{ pathname: "/trip-companion", params: { trip: plan.trip_id, day: plan.start_date } }}
      />
      <View style={s.top}>
        <Text accessibilityRole="header" style={s.heading}>
          Get ready for {plan.destination}
        </Text>
        <View style={s.tileGrid}>
          <ActionTile
            icon={Compass}
            title={t("screenPreparation")}
            detail={t("screenReviewItineraryAndDailyStops")}
            href="/itinerary"
          />
          <ActionTile
            icon={Luggage}
            title={t("screenPackingPotliAi")}
            detail={savedId ? t("screenCheckOffYourPackingList") : t("screenOpenSavedTripsForPacking")}
            href={packingHref}
          />
          <ActionTile
            icon={Calendar}
            title={t("screenLocalEvents")}
            detail={t("screenFestivalsAroundYourTripDates")}
            href={
              Number.isFinite(startMonth) && startMonth >= 1 && startMonth <= 12
                ? { pathname: "/festivals", params: { month: String(startMonth) } }
                : "/festivals"
            }
          />
          <ActionTile
            icon={Wallet}
            title={t("screenBudget")}
            detail={budgetText ? `Planned ${budgetText}` : t("screenReviewTripSpending")}
            href="/budget"
          />
        </View>
      </View>
      <ActionRow
        icon={BookOpen}
        title={`Story of ${plan.destination}`}
        detail={t("screenExploreLocalHistoryCustomsAndNearbySights")}
        href={{ pathname: "/place-hub", params: { city: plan.destination } }}
        accent
      />
    </View>
  );
}

function CompletedTripSection({ plan }: { plan: TripPlan }) {
  const { t } = useAppLanguage();
  return (
    <View style={s.stack}>
      <PrimaryActionCard
        eyebrow={t("screenCompletedTrip")}
        title={plan.destination}
        detail={`${plan.start_date} to ${plan.end_date} · Turn your trip into a keepsake`}
        label={t("screenOpenSafarnamaCollage")}
        href="/feature/safarnama"
      />
      <View style={s.top}>
        <Text accessibilityRole="header" style={s.heading}>
          {t("screenWrapUpYourJourney")}</Text>
        <View style={s.tileGrid}>
          <ActionTile
            icon={NotebookPen}
            title={t("screenCollageRecap")}
            detail={t("screenBuildASafarnamaMemoryPage")}
            href="/feature/safarnama"
          />
          <ActionTile
            icon={Wallet}
            title={t("screenLedgerReview")}
            detail={t("screenCheckFinalTripExpenses")}
            href="/budget"
          />
          <ActionTile
            icon={Stamp}
            title={t("screenPassportStamps")}
            detail={t("screenViewCollectedVisitStamps")}
            href="/passport"
          />
          <ActionTile
            icon={BookOpen}
            title={t("screenCompleteJournal")}
            detail={t("screenAddNotesAndFavouritePlaces")}
            href="/feature/safarnama"
          />
        </View>
      </View>
      <ActionRow
        icon={Compass}
        title={t("screenPlanYourNextTrip")}
        detail={t("screenStartAFreshItineraryWheneverYouAre")}
        href="/state-selector"
      />
    </View>
  );
}

function AdaptiveHomeBody() {
  const { userId } = useAppAuth();
  return <AdaptiveHomeForUser key={userId ?? "guest"} />;
}

function AdaptiveHomeForUser() {
  const { t } = useAppLanguage();
  const focused = useIsFocused();
  const { isSignedIn } = useAppAuth();
  const active = useAppStore((state) => state.activePlan);
  const draft = useAppStore((state) => state.plannerDraft ?? (!state.activePlan ? state.tripPrefs : null));
  const { journey } = useTripTracking();
  const today = indiaDate();

  const history = useApiQuery(
    (signal) =>
      isSignedIn && focused && (!active || active.saved_trip_id || active.end_date < today)
        ? getTripHistory(1, 30, signal)
        : Promise.resolve(null),
    [isSignedIn, focused, active, today],
  );

  const selected = selectHomeTrip(
    active,
    history.data?.data,
    today,
    journey && !journey.ended ? journey.id : null,
    journey?.ended ? journey.id : null,
  );

  const action = homeAction(
    selected.plan,
    draft,
    today,
    selected.tracking,
    selected.ended,
    selected.savedId,
  );

  switch (action.kind) {
    case "active":
      return (
        <>
          <ActiveTripSection key={String(focused)} plan={action.plan} today={today} savedId={action.savedId} />
          <GetStartedCard />
        </>
      );
    case "upcoming":
      return (
        <>
          <UpcomingTripSection
            plan={action.plan}
            daysUntil={action.daysUntil}
            savedId={action.savedId}
          />
          <GetStartedCard />
          <RotatingIntroSection today={today} />
        </>
      );
    case "completed":
      return (
        <>
          <CompletedTripSection plan={action.plan} />
          <GetStartedCard />
          <RotatingIntroSection today={today} />
        </>
      );
    case "draft":
      return (
        <>
          <PrimaryActionCard
            eyebrow={t("screenTripDraft")}
            title={action.draft.destination}
            detail={`Draft · ${action.draft.startDate} to ${action.draft.endDate}`}
            label={t("screenContinuePlanning")}
            href={{ pathname: "/trip-preferences", params: { resume: "1", draft: "1" } }}
          />
          <CitySelectorCard />
          <DailyDiscoveryCard today={today} />
          <RecentSearchesSection focused={focused} />
          <GetStartedCard />
          <CollectionsSection />
          <RotatingIntroSection today={today} />
        </>
      );
    case "new":
      return (
        <>
          <PrimaryActionCard
            title={t("screenWhereToNext")}
            detail={t("screenChooseADestinationDatesAndBudget")}
            label={t("screenPlanATrip")}
            href="/state-selector"
          />
          <CitySelectorCard />
          <DailyDiscoveryCard today={today} />
          <RecentSearchesSection focused={focused} />
          <GetStartedCard />
          <ActionRow
            icon={MessageCircle}
            title={t("screenAskBharat")}
            detail={t("screenAskAboutRegionalTraditionsFestivalsAndLocal")}
            href="/ask-bharat"
            accent
          />
          <CollectionsSection />
          <RotatingIntroSection today={today} />
        </>
      );
  }
}

export default function HomeScreen() {
  const { direction } = useAppLanguage();
  const tourScroll = useScrollRef<ScrollView>(null);
  return (
    <SafeAreaView style={[s.screen, { direction }]} edges={["top", "left", "right"]}>
      <ScrollView ref={tourScroll} contentContainerStyle={s.page}>
        <View style={s.top}>
          <AppHeader />
          <TourAnchor id="search" scroll={tourScroll}>
            <GlassSearch />
          </TourAnchor>
        </View>
        <AdaptiveHomeBody />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: G.canvas },
  page: {
    flexGrow: 1,
    maxWidth: 960,
    width: "100%",
    alignSelf: "center",
    padding: 16,
    paddingTop: 8,
    paddingBottom: 28,
    gap: 20,
  },
  stack: { gap: 16 },
  top: { gap: 12 },
  trip: { gap: 16, padding: 16, borderRadius: 20, backgroundColor: G.subtle },
  tripIntro: { flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" },
  card: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: G.surface },
  copy: { flex: 1, gap: 4 },
  art: { width: "32%", maxWidth: 180, aspectRatio: 1.3, borderRadius: 16 },
  eyebrow: { ...typeStyles.secondary, color: G.emphasis, fontWeight: "700" },
  heading: { ...typeStyles.section, color: G.text, flexShrink: 1 },
  detail: { ...typeStyles.secondary, color: G.secondary },
  label: { ...typeStyles.action, color: G.text },
  action: { ...typeStyles.action, color: G.action },
  credit: { ...typeStyles.secondary, color: G.action },
  link: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: G.surface,
    padding: 16,
    borderRadius: 16,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: G.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  section: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
  },
  cityTitleRow: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 160 },
  pillBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: G.subtle,
    justifyContent: "center",
  },
  all: { alignSelf: "flex-start", justifyContent: "center" },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: G.subtle,
  },
  chipActive: { borderWidth: 1.5, borderColor: G.action },
  chipText: { ...typeStyles.secondary, color: G.action, fontWeight: "600" },
  input: {
    fontSize: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.canvas,
    color: G.text,
  },
  discoveryCard: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: G.surface,
  },
  discoveryImage: {
    width: "100%",
    aspectRatio: 16 / 9,
    maxHeight: 280,
    backgroundColor: G.subtle,
  },
  discoveryBody: { padding: 16, gap: 6 },
  tileGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tile: {
    flexBasis: 148,
    flexGrow: 1,
    backgroundColor: G.surface,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
});
