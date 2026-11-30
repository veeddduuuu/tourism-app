import React from "react";
import ManualPassport from "../components/passport/ManualPassport";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  Award,
  ChevronLeft,
  CircleCheck,
  CircleX,
  Lock,
  ShieldCheck,
  Stamp,
  Trophy,
} from "lucide-react-native";

import PressableScale from "../components/common/PressableScale";
import StatusMessage, {
  CTA_BACKGROUND,
  apiErrorText,
} from "../components/festivals/StatusMessage";
import ProgressBar from "../components/passport/ProgressBar";
import {
  formatDateTime,
  policyText,
  visitStatusText,
} from "../components/passport/passportFormat";
import COLORS from "../constants/colors";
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

function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate("/(tabs)");
}

/**
 * Cultural Passport (§5.10). Everything shown here comes from the server:
 * badges are earned only when the server awarded them from verified visits
 * (Gate 3 rules are provisional), never decided on the device.
 */
export default function PassportScreen() {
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
          Account visits and badges use a separate signed-in service. Manual
          visits above do not sync or earn verified badges. GPS entry remains
          deferred while permission, distance and device checks are open.
        </Text>
        <PressableScale
          style={styles.primaryBtn}
          onPress={() => router.push("/(auth)/login")}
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

        <Text style={styles.heading} accessibilityRole="header">
          Cultural Passport
        </Text>
        <Text style={styles.subheading}>
          Manual visits stay in your browser collection. Account badges come only from verified visits.
        </Text>

        <ManualPassport />
        {content}
      </ScrollView>
    </SafeAreaView>
  );
}

function PassportBody({
  passport,
  visits,
  totalVisits,
}: {
  passport: Passport;
  visits: PassportVisit[];
  totalVisits: number;
}) {
  // Earned first, then closest to done. `earned` is the server's word only.
  const badges = [...passport.badges].sort(
    (a, b) =>
      Number(b.earned) - Number(a.earned) ||
      b.current / Math.max(b.target, 1) - a.current / Math.max(a.target, 1)
  );
  const earnedCount = passport.badges.filter((b) => b.earned).length;

  return (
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
        badges.map((b) => <BadgeRow key={b.id} badge={b} />)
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

      <View style={styles.sectionRow}>
        <Text style={styles.section} accessibilityRole="header">
          Visit history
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
          body="Open a place and tap “Check in here” when you’re there."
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

function BadgeRow({ badge }: { badge: PassportBadge }) {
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
          <Award color={COLORS.background} size={22} />
        ) : (
          <Lock color={COLORS.subtitle} size={18} />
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

  return (
    <PressableScale
      haptic={false}
      style={styles.visit}
      onPress={() =>
        router.push({ pathname: "/destination/[id]", params: { id: visit.placeId } })
      }
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${when}. ${status}`}
      accessibilityHint="Opens the place"
    >
      {verified ? (
        <CircleCheck color={COLORS.success} size={22} />
      ) : (
        <CircleX color={COLORS.error} size={22} />
      )}
      <View style={styles.visitBody}>
        <Text style={styles.visitName}>{name}</Text>
        <Text style={styles.visitMeta}>{when}</Text>
        <Text style={[styles.visitStatus, !verified && styles.visitRejected]}>
          {status}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: COLORS.background },
  body: { padding: 20, paddingBottom: 120 },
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
  heading: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZE.hero,
    marginTop: 4,
  },
  subheading: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
    marginTop: SPACING.sm,
    marginBottom: SPACING.md + 2,
  },
  card: {
    padding: SPACING.md,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  cardTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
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
    backgroundColor: CTA_BACKGROUND,
  },
  primaryText: {
    color: COLORS.white,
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
  badge: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.md - 4,
    padding: SPACING.md - 2,
    marginBottom: SPACING.sm + 2,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  badgeEarned: {
    backgroundColor: COLORS.card,
    borderColor: COLORS.gold,
  },
  badgeIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.elevated,
  },
  badgeIconEarned: {
    backgroundColor: COLORS.gold,
  },
  badgeBody: {
    flex: 1,
  },
  badgeTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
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
  visit: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.md - 4,
    minHeight: TOUCH_TARGET,
    padding: SPACING.md - 2,
    marginBottom: SPACING.sm + 2,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  visitBody: {
    flex: 1,
  },
  visitName: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  visitMeta: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    marginTop: 2,
  },
  visitStatus: {
    color: COLORS.success,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
    marginTop: 4,
  },
  visitRejected: {
    color: "#FCA5A5",
  },
});
