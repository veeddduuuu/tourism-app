import { mapsDirections } from "../../lib/tripCompanion";
import { Action } from "../common/JourneyScreen";
import React, { useRef, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { Clock, ExternalLink, MapPin, Star } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/utilityColors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import type { Listing } from "../../services/contracts";
import { distanceLabel, isWebUrl, priceLabel, ratingLabel } from "./format";

interface Props {
  listing: Listing;
  /** Display name of the provider, used on the hand-off button. */
  providerName: string;
}

/** One hotel or restaurant from the provider, with a hand-off to its booking page. */
export default function ListingCard({ listing, providerName }: Props) {
  const [openError, setOpenError] = useState<string | null>(null);
  const opening = useRef(false);

  const rating = listing.rating != null ? ratingLabel(listing.rating, listing.ratingCount) : null;
  const price = priceLabel(listing);
  const distance = distanceLabel(listing.distanceKm);
  const hours =
    listing.openNow == null
      ? "Hours unknown"
      : listing.openNow
        ? "Listed 24/7 · confirm locally"
        : "Listed closed · confirm locally";
  const action = "View details";
  const bookingUrl = isWebUrl(listing.bookingUrl) ? listing.bookingUrl : null;

  const openBooking = async () => {
    // iOS refuses a second browser while one is still presented.
    if (!bookingUrl || opening.current) return;
    opening.current = true;
    setOpenError(null);
    try {
      await WebBrowser.openBrowserAsync(bookingUrl, {
        toolbarColor: COLORS.background,
        controlsColor: COLORS.primary,
        dismissButtonStyle: "close",
      });
    } catch {
      setOpenError(`Couldn't open ${providerName}. Please try again.`);
    } finally {
      opening.current = false;
    }
  };

  return (
    <View style={styles.card}>
      {listing.imageUrl ? (
        <View>
          <Image
            source={{ uri: listing.imageUrl }}
            style={styles.image}
            contentFit="cover"
            accessible
            accessibilityLabel={`Photo of ${listing.name}`}
          />
          {listing.imageCredit ? <Text style={styles.imageCredit}>Photo: {listing.imageCredit}</Text> : null}
        </View>
      ) : null}

      <View style={styles.body}>
        <Text style={styles.name} accessibilityRole="header">
          {listing.name}
        </Text>

        <View style={styles.metaRow}>
          {rating ? (
            <View style={styles.metaItem} accessible accessibilityLabel={rating.spoken}>
              <Star color={COLORS.gold} fill={COLORS.gold} size={14} />
              <Text style={styles.metaText}>{rating.text}</Text>
            </View>
          ) : null}
          {price ? (
            <Text style={styles.metaText} accessibilityLabel={price.spoken}>
              {price.text}
            </Text>
          ) : null}
          <View style={styles.metaItem} accessible accessibilityLabel={hours}>
            <Clock color={listing.openNow ? COLORS.success : COLORS.subtitle} size={14} />
            <Text style={[styles.metaText, listing.openNow === true && styles.open]}>{hours}</Text>
          </View>
          {distance ? (
            <View style={styles.metaItem} accessible accessibilityLabel={distance.spoken}>
              <MapPin color={COLORS.primary} size={14} />
              <Text style={styles.metaText}>{distance.text}</Text>
            </View>
          ) : null}
        </View>

        {listing.provider === "open_street_map" ? (
          <Text style={styles.metaText}>
            Community listing · Confirm hours and availability. Ratings are unverified.
          </Text>
        ) : null}
        {listing.address ? <Text style={styles.address}>{listing.address}</Text> : null}

        {listing.lat != null && listing.lng != null && (
          <Action
            title="Directions"
            onPress={() =>
              void Linking.openURL(mapsDirections({ lat: listing.lat!, lng: listing.lng! })).catch(() =>
                setOpenError("Could not open Maps."),
              )
            }
          />
        )}
        {bookingUrl ? (
          <PressableScale
            style={styles.bookBtn}
            onPress={openBooking}
            accessibilityRole="link"
            accessibilityLabel={`${action} on ${providerName}: ${listing.name}`}
            accessibilityHint="Opens the provider's page in a browser"
          >
            <Text style={styles.bookText}>
              {action} on {providerName}
            </Text>
            <ExternalLink color={COLORS.background} size={16} />
          </PressableScale>
        ) : null}
        {openError ? (
          <Text style={styles.error} accessibilityRole="alert">
            {openError}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: "hidden",
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSoft,
    borderRadius: 16,
  },
  image: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: COLORS.surface,
  },
  imageCredit: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.xs,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
  body: {
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  name: {
    color: COLORS.text,
    fontSize: FONT_SIZE.subHeading,
    fontFamily: FONT_FAMILY.displayBold,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: SPACING.md,
    rowGap: SPACING.xs,
  },
  metaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
  },
  metaText: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
  },
  open: {
    color: COLORS.success,
  },
  address: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
  },
  bookBtn: {
    marginTop: SPACING.xs,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs + 2,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  bookText: {
    flexShrink: 1,
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  // COLORS.error is under 4.5:1 on the card surface; warning keeps AA contrast.
  error: {
    color: COLORS.warning,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
  },
});
