import { router } from "expo-router";
import React, { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Heart, MapPin, Star } from "lucide-react-native";

import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import PressableScale from "../common/PressableScale";

import { useWishlist, toggleWishlist } from "../../stores/wishlistStore";

interface Props {
  item: any;
  /**
   * "featured" renders a full-width, tall tile with the image as the whole
   * card; "compact" renders a shorter tile for the staggered grid's other
   * column. Together they create the asymmetric rhythm of the grid.
   */
  variant?: "featured" | "compact";
}

export default function DestinationCard({ item, variant = "compact" }: Props) {
  const featured = variant === "featured";
  const wishlist = useWishlist();
  const saved = wishlist.ids.includes(item.id);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleToggleFav = () => {
    setSaveError(null);
    void toggleWishlist(item.id).catch(e => setSaveError(e.message));
  };

  return (
    <PressableScale
      style={[styles.card, featured ? styles.cardFeatured : styles.cardCompact]}
      onPress={() => router.push(`/destination/${item.id}` as any)}
    >
      {item.image ? <Image source={item.image} style={styles.image} /> : null}

      <LinearGradient
        colors={COLORS.gradients.scrimBottom}
        style={StyleSheet.absoluteFill}
      />

      <PressableScale
        haptic
        style={styles.heart}
        accessibilityRole="button"
        accessibilityLabel={saved ? `Remove ${item.title} from device wishlist` : `Save ${item.title} on this device`}
        accessibilityState={{ selected: saved, disabled: !wishlist.loaded || wishlist.busy }}
        disabled={!wishlist.loaded || wishlist.busy}
        onPress={(event) => { event.stopPropagation(); handleToggleFav(); }}
      >
        <Heart
          color={COLORS.primary}
          fill={saved ? COLORS.primary : "transparent"}
          size={16}
        />
      </PressableScale>

      <View style={styles.overlay}>
        {saveError ? <Text accessibilityLiveRegion="polite" style={{color:"#FFF",fontSize:12}}>{saveError}</Text> : null}
        <View style={styles.topRow}>
          {item.rating != null ? <View style={styles.ratingBadge}>
            <Star color="#FFD43B" fill="#FFD43B" size={12} />
            <Text style={styles.ratingText}>{item.rating}</Text>
          </View> : null}
        </View>

        <View>
          <Text
            style={[styles.title, featured && styles.titleFeatured]}
            numberOfLines={1}
          >
            {item.title}
          </Text>

          {item.credit ? <Text style={{color:'#F4E7D5',fontSize:10,marginBottom:3}}>Photo: {item.credit}</Text> : null}
          <View style={styles.row}>
            <MapPin color={COLORS.primary} size={13} />
            <Text style={styles.state} numberOfLines={1}>
              {item.state}
            </Text>

            {item.price ? (
              <Text style={styles.price}> · {item.price}</Text>
            ) : null}
          </View>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: COLORS.card,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },

  cardFeatured: {
    height: 260,
  },

  cardCompact: {
    height: 170,
  },

  image: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },

  heart: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },

  overlay: {
    flex: 1,
    justifyContent: "space-between",
    padding: 14,
  },

  topRow: {
    flexDirection: "row",
    justifyContent: "flex-start",
  },

  ratingBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: "flex-start",
  },

  ratingText: {
    color: "white",
    marginLeft: 4,
    fontWeight: "700",
    fontSize: 11,
  },

  title: {
    color: "white",
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
  },

  titleFeatured: {
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZE.title,
  },

  row: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 5,
  },

  state: {
    color: "#D4D4D8",
    marginLeft: 5,
    fontSize: FONT_SIZE.caption,
    flexShrink: 1,
  },

  price: {
    color: COLORS.primary,
    fontWeight: "700",
    fontSize: FONT_SIZE.caption,
  },
});
