import { useTourVisit } from "../components/tour/TourProvider";
import { editorialStyles } from "../constants/editorialStyles";
import React, { useState } from "react";
import ManualPassport from "../components/passport/ManualPassport";
import { PassportCover, PassportMemories, VisitTicket } from "../components/passport/PassportAlbum";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import {
  Award,
  ChevronLeft,
  Lock,
  ShieldCheck,
  Stamp,
  Trophy,
} from "lucide-react-native";

import PressableScale from "../components/common/PressableScale";
import StatusMessage, { apiErrorText } from "../components/festivals/StatusMessage";
import ProgressBar from "../components/passport/ProgressBar";
import {
  formatDateTime,
  policyText,
  visitStatusText,
} from "../components/passport/passportFormat";
import COLORS, { EDITORIAL as E } from "../constants/colors";
import SPACING, { TOUCH_TARGET } from "../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../constants/typography";
import { useApiQuery } from "../hooks/useApiQuery";
import { useAppAuth } from "../providers/authContext";
import {
  getPassport,
  getPassportVisits,
  type Passport,
  type PassportBadge,
  type PassportChallenge,
  type PassportVisit,
} from "../services/endpoints";

/** The server caps /passport/visits at 50 per page. */
const VISIT_LIMIT = 50;
const SECTIONS = [
  { id: "visits", label: "Visits" },
  { id: "memories", label: "Memories" },
  { id: "badges", label: "Badges" },
] as const;
type Section = typeof SECTIONS[number]["id"];

function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate("/(tabs)");
}

/**
 * The album joins device-local stories and stamps with account badges.
 * Verified badges still come from the server.
 */
export default function PassportScreen() {
  useTourVisit("passport");
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<Section>(params.section === "memories" || params.section === "badges" ? params.section : "visits");
  const { isLoaded, isSignedIn } = useAppAuth();

  const { data, loading, error, refetch } = useApiQuery(
    async (signal) => {
      if (!isSignedIn) return null;
      const [passport, visits] = await Promise.all([
        getPassport(signal),
        getPassportVisits({ limit: VISIT_LIMIT }, signal),
      ]);
      return { passport, visits };
    },
    [isSignedIn]
  );

  let content: React.ReactNode;
  if (!isLoaded) {
    content = <StatusMessage loading title="Loading…" />;
  } else if (!isSignedIn) {
    content = (
      <View style={styles.card}>
        <Stamp color={COLORS.gold} size={28} />
        <Text style={styles.cardTitle}>Account visits and badges</Text>
        <Text style={styles.copy}>
          Verified check-ins earn account badges. Your manual stamps and Safarnama stories stay on this device.
        </Text>
        <PressableScale
          style={styles.primaryBtn}
          onPress={() => router.push({ pathname: "/(auth)/login", params: { next: "/passport?section=badges" } })}
          accessibilityRole="button"
          accessibilityLabel="Sign in for account badges"
        >
          <Text style={styles.primaryText}>Sign in</Text>
        </PressableScale>
      </View>
    );
  } else if (error) {
    content = (
      <StatusMessage
        title="Couldn’t load your passport"
        body={apiErrorText(error, "Something went wrong on our side.")}
        actionLabel="Retry"
        onAction={refetch}
      />
    );
  } else if (!data) {
    // Also covers the render right after sign-in, before the fetch starts.
    content = <StatusMessage loading title="Loading your passport…" />;
  } else {
    content = (
      <PassportBody
        passport={data.passport}
        visits={data.visits.items}
        totalVisits={data.visits.total}
        section={section === "badges" ? "badges" : "visits"}
      />
    );
  }

  return (
    <SafeAreaView style={styles.fill} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={
          isSignedIn && data ? (
            <RefreshControl
              refreshing={loading}
              onRefresh={refetch}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          ) : undefined
        }
      >
        <PressableScale
          haptic={false}
          style={styles.back}
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
        >
          <ChevronLeft color={COLORS.text} size={22} />
          <Text style={styles.backText}>Back</Text>
        </PressableScale>

        <PassportCover />
        {section === "visits" && (
          <View style={editorialStyles.travelCard}>
            <Text style={{ color: E.paper, padding: SPACING.md, ...editorialStyles.subtitle }}>
              Keep a manual record on this device, or sign in and check in with GPS at a mapped place. Only verified visits count toward badges.
            </Text>
            <PressableScale accessibilityRole="button" onPress={() => router.push("/states")}
              style={{ padding: SPACING.md }}>
              <Text style={{ color: E.marigold, ...editorialStyles.register }}>Find a place to check in →</Text>
            </PressableScale>
          </View>
        )}
        <View accessibilityRole="tablist" style={styles.tabs}>
          {SECTIONS.map((item) => {
            const selected = section === item.id;
            return <PressableScale key={item.id} accessibilityRole="tab" accessibilityState={{ selected }} aria-selected={selected}
              onPress={() => setSection(item.id)} style={[styles.tab, selected && styles.tabSelected]}>
              <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]}>{item.label}</Text>
            </PressableScale>;
          })}
        </View>
        {section === "memories" ? <PassportMemories /> : <>
          {section === "visits" && <ManualPassport />}
          {(section === "badges" || isSignedIn) && content}
        </>}
      </ScrollView>
    </SafeAreaView>
  );
}

function PassportBody({
  passport,
  visits,
  totalVisits,
  section,
}: {
  passport: Passport;
  visits: PassportVisit[];
  totalVisits: number;
  section: "visits" | "badges";
}) {
  // Earned first, then closest to done. `earned` is the server's word only.
  const badges = [...passport.badges].sort(
    (a, b) =>
      Number(b.earned) - Number(a.earned) ||
      b.current / Math.max(b.target, 1) - a.current / Math.max(a.target, 1)
  );
  const earnedCount = passport.badges.filter((b) => b.earned).length;

  if (section === "badges") return (
    <>
      <View style={styles.stats}>
        <Stat value={passport.placesVisited} label="Places visited" />
        <Stat value={passport.verifiedVisits} label="Verified check-ins" />
      </View>

      <ChallengeCard challenge={passport.challenge} />

      <View style={styles.sectionRow}>
        <Text style={styles.section} accessibilityRole="header">
          Badges
        </Text>
        <Text style={styles.count}>
          {earnedCount} of {passport.badges.length} earned
        </Text>
      </View>
      {badges.length ? (
        <View style={styles.badgeGrid}>{badges.map((badge) => <BadgeStamp key={badge.id} badge={badge} />)}</View>
      ) : (
        <Text style={styles.muted}>No badges are available yet.</Text>
      )}

      <View style={[styles.card, styles.policy]}>
        <View style={styles.inline}>
          <ShieldCheck color={COLORS.gold} size={18} />
          <Text style={styles.policyTitle} accessibilityRole="header">
            How check-ins work
          </Text>
        </View>
        <Text style={styles.policyText}>{policyText(passport.policy)}</Text>
      </View>

    </>
  );
  return (
    <>
      <View style={styles.sectionRow}>
        <Text style={styles.section} accessibilityRole="header">
          Verified visits
        </Text>
        {totalVisits > 0 ? (
          <Text style={styles.count}>
            {totalVisits > visits.length
              ? `Latest ${visits.length} of ${totalVisits}`
              : `${totalVisits} ${totalVisits === 1 ? "check-in" : "check-ins"}`}
          </Text>
        ) : null}
      </View>
      {visits.length ? (
        visits.map((v) => <VisitRow key={v.id} visit={v} />)
      ) : (
        <StatusMessage
          title="No check-ins yet"
          body="Your verified visits will appear here when recorded."
        />
      )}
    </>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${value} ${label.toLowerCase()}`}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function ChallengeCard({ challenge }: { challenge: PassportChallenge }) {
  const ends = formatDateTime(challenge.endsAt);
  const progress = `${challenge.current} of ${challenge.target}`;

  return (
    <View
      style={styles.card}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={[
        "This week's challenge",
        challenge.title,
        challenge.completed ? "completed" : null,
        ends ? `resets ${ends}` : null,
      ]
        .filter(Boolean)
        .join(", ")}
      accessibilityValue={{
        min: 0,
        max: Math.max(challenge.target, 1),
        now: Math.min(challenge.current, challenge.target),
        text: progress,
      }}
    >
      <View style={styles.inline}>
        <Trophy color={COLORS.gold} size={18} />
        <Text style={styles.kicker}>This week’s challenge</Text>
      </View>
      <Text style={styles.cardTitle}>{challenge.title}</Text>
      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <ProgressBar
            current={challenge.current}
            target={challenge.target}
            color={challenge.completed ? COLORS.success : COLORS.primary}
          />
        </View>
        <Text style={styles.progressText}>{progress}</Text>
      </View>
      <Text style={styles.muted}>
        {challenge.completed ? "Completed — nice work! " : ""}
        {ends ? `Resets ${ends}.` : ""}
      </Text>
    </View>
  );
}

function BadgeStamp({ badge }: { badge: PassportBadge }) {
  const earnedOn = badge.earned && badge.awardedAt ? formatDateTime(badge.awardedAt) : "";
  // Rules met but no award yet: the server awards on the next verified check-in.
  const pending = !badge.earned && badge.current >= badge.target;
  const status = badge.earned
    ? earnedOn
      ? `Earned ${earnedOn}`
      : "Earned"
    : pending
      ? "Target reached — awarded with your next verified check-in"
      : `${badge.current} of ${badge.target}`;

  return (
    <View
      style={[styles.badge, badge.earned && styles.badgeEarned]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${badge.title}: ${badge.description}. ${
        badge.earned || pending ? status : "Locked"
      }`}
      accessibilityValue={{
        min: 0,
        max: Math.max(badge.target, 1),
        now: Math.min(badge.current, badge.target),
        text: `${badge.current} of ${badge.target}`,
      }}
    >
      <View style={[styles.badgeIcon, badge.earned && styles.badgeIconEarned]}>
        {badge.earned ? (
          <Award color="#653824" size={34} />
        ) : (
          <Lock color={E.teal} size={22} />
        )}
      </View>
      <View style={styles.badgeBody}>
        <Text style={styles.badgeTitle}>{badge.title}</Text>
        <Text style={styles.badgeDesc}>{badge.description}</Text>
        {!badge.earned ? (
          <View style={styles.badgeProgress}>
            <ProgressBar current={badge.current} target={badge.target} />
          </View>
        ) : null}
        <Text style={[styles.badgeStatus, badge.earned && styles.badgeStatusEarned]}>
          {status}
        </Text>
      </View>
    </View>
  );
}

function VisitRow({ visit }: { visit: PassportVisit }) {
  const verified = visit.status === "verified";
  const when = formatDateTime(visit.visitedAt);
  const name = visit.placeName ?? "Unknown place";
  const status = visitStatusText(visit);

  return <VisitTicket id={visit.placeId} name={name} detail={when} status={status} visitedAt={visit.visitedAt} memory={verified} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: COLORS.background },
  body: { width: "100%", maxWidth: 1050, alignSelf: "center", padding: 16, paddingBottom: 70, gap: 16 },
  tabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tab: { flexGrow: 1, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: E.border, backgroundColor: E.panel, alignItems: "center", justifyContent: "center" },
  tabSelected: { backgroundColor: E.marigold, borderColor: E.marigold },
  tabLabel: { color: E.paper, fontFamily: FONT_FAMILY.sansBold, fontSize: 14 },
  tabLabelSelected: { color: E.ink },
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    paddingRight: SPACING.sm,
    marginLeft: -6,
  },
  backText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  card: {
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
    ...editorialStyles.cultureCard,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: FONT_SIZE.subHeading,
    ...editorialStyles.title,
  },
  copy: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },
  muted: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
  },
  kicker: {
    color: COLORS.gold,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.caption,
    letterSpacing: 0.4,
  },
  inline: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  primaryBtn: {
    alignSelf: "stretch",
    marginTop: SPACING.sm,
    minHeight: TOUCH_TARGET,
    borderRadius: 24,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: E.marigold,
  },
  primaryText: {
    color: E.ink,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  stats: {
    flexDirection: "row",
    gap: SPACING.sm + 4,
    marginBottom: SPACING.md,
  },
  stat: {
    flex: 1,
    padding: SPACING.md,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  statValue: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZE.title,
  },
  statLabel: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
    marginTop: 2,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + 2,
  },
  progressTrack: {
    flex: 1,
  },
  progressText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.caption,
  },
  sectionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: SPACING.sm,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm + 4,
  },
  section: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.subHeading,
  },
  count: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
  },
  badgeGrid: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm + 4 },
  badge: {
    flexGrow: 1,
    flexBasis: 248,
    maxWidth: 380,
    alignItems: "flex-start",
    gap: SPACING.md - 4,
    padding: SPACING.md - 2,
    marginBottom: SPACING.sm + 2,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    borderBottomWidth: 4,
    borderBottomColor: E.teal,
  },
  badgeEarned: {
    backgroundColor: "#48342F",
    borderColor: COLORS.gold,
  },
  badgeIcon: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: E.teal,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.elevated,
  },
  badgeIconEarned: {
    backgroundColor: E.marigold,
    borderColor: "#653824",
  },
  badgeBody: {
    alignSelf: "stretch",
  },
  badgeTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: FONT_SIZE.subHeading,
  },
  badgeDesc: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
    marginTop: 2,
  },
  badgeProgress: {
    marginTop: SPACING.sm,
  },
  badgeStatus: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.small,
    marginTop: 6,
  },
  badgeStatusEarned: {
    color: COLORS.gold,
  },
  policy: {
    marginTop: SPACING.sm,
  },
  policyTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  policyText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 20,
  },
});
