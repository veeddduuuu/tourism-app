import { useCallback, useState, type ReactNode } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowUpRight, BookOpen, MapPin, Stamp } from "lucide-react-native";
import { Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import Text from "../common/ReadableText";
import { GUIDE as G, EDITORIAL as E } from "../../constants/colors";
import { CURATED_BY_ID } from "../../constants/curatedMedia";
import { FONT_FAMILY as F } from "../../constants/typography";
import type { JournalEntry } from "../../lib/journal";
import { loadMemories } from "../../lib/memoryStorage";
import { Action } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";

const cover = require("../../assets/images/passport-album-cover.jpg");

export function openVisitMemory(place: string, visitedAt: string, trip?: string, stop?: string) {
  const time = Date.parse(visitedAt);
  const date = Number.isFinite(time) ? new Date(time + 330 * 60_000).toISOString().slice(0, 10) : undefined;
  router.push({ pathname: "/feature/[id]", params: { id: "safarnama", place, ...(date && { date }), ...(trip && { trip }), ...(stop && {stop,visitedAt,returnToTrip:"1"}) } });
}

export function PassportCover() {
  const wide = useWindowDimensions().width >= 800;
  return (
    <View style={[styles.cover, wide && styles.coverWide]}>
      <Image source={cover} contentFit="cover" style={[styles.coverArt, wide && styles.coverArtWide]} />
      <View style={styles.coverCopy}>
        <View style={styles.coverLabel}><Stamp size={18} color={E.ink} /><Text style={styles.label}>Your travel album</Text></View>
        <Text accessibilityRole="header" style={[styles.title, wide && styles.titleWide]}>Cultural Passport</Text>
        <Text style={styles.description}>Collect the places you’ve been and keep the stories you want to remember.</Text>
      </View>
    </View>
  );
}

export function VisitTicket({ id, name, detail, status, visitedAt, memory = true, children }: {
  id: string; name: string; detail: string; status: string; visitedAt: string; memory?: boolean; children?: ReactNode;
}) {
  const image = CURATED_BY_ID.get(id)?.image;
  return (
    <View style={styles.ticket}>
      {image ? <Image source={image} style={styles.ticketPhoto} contentFit="cover" /> : null}
      <View style={styles.ticketCopy}>
        <View style={styles.ticketHeading}>
          <View style={styles.seal}><Stamp size={22} color="#743527" /></View>
          <View style={styles.ticketIdentity}>
            <Text accessibilityRole="header" style={styles.ticketName}>{name}</Text>
            <Text style={styles.description}>{detail}</Text>
          </View>
        </View>
        <Text style={styles.ticketStatus}>{status}</Text>
        <View style={styles.actions}>
          <PressableScale style={styles.subtle} accessibilityLabel={`Open ${name}`}
            onPress={() => router.push({ pathname: "/destination/[id]", params: { id } })}>
            <Text style={styles.label}>Place details</Text><ArrowUpRight size={17} color={E.ink} />
          </PressableScale>
          {memory && <PressableScale style={[styles.subtle, styles.memoryButton]} accessibilityLabel={`Write a memory of ${name}`}
            onPress={() => openVisitMemory(name, visitedAt)}>
            <BookOpen size={17} color={E.ink} /><Text style={styles.label}>Write a memory</Text>
          </PressableScale>}
        </View>
        {children}
      </View>
    </View>
  );
}

export function PassportMemories() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async (isCurrent: () => boolean = () => true) => {
    try {
      const memories = await loadMemories();
      if (isCurrent()) {
        setEntries(memories.sort((a, b) => b.date.localeCompare(a.date)));
        setError("");
      }
    } catch (cause) {
      if (isCurrent()) setError(cause instanceof Error ? cause.message : "Could not open your memories.");
    }
  }, []);
  useFocusEffect(useCallback(() => {
    let current = true;
    void load(() => current);
    return () => { current = false; };
  }, [load]));
  const openJournal = () => router.push({ pathname: "/feature/[id]", params: { id: "safarnama", compose: "1" } });
  return (
    <View style={styles.memorySection}>
      <View style={styles.memoryIntro}>
        <BookOpen size={28} color={G.action} />
        <Text accessibilityRole="header" style={styles.memoryHeading}>Your stories</Text>
        <Text style={styles.memoryHint}>
          {Platform.OS === "web"
            ? "Notes and photos from Safarnama are saved in this browser."
            : "Notes and photos from Safarnama are saved on this device."}
        </Text>
        {!entries.length && !error && <Text style={styles.memoryHint}>What surprised you on your last visit? Save a detail you’d like to remember.</Text>}
        <Action variant="primary" title={entries.length ? "Write another memory" : "Write a memory"} onPress={openJournal} />
        {!!error && <><Text accessibilityRole="alert" style={styles.memoryHint}>{error}</Text><Action title="Retry memories" onPress={() => void load()} /></>}
      </View>
      <View style={styles.memoryGrid}>
        {!error && entries.map((entry) => (
          <PressableScale key={entry.id} style={styles.memoryCard} accessibilityLabel={`Open memory from ${entry.place}, ${entry.date}`}
            onPress={() => router.push({ pathname: "/feature/[id]", params: { id: "safarnama", memory: entry.id } })}>
            {entry.photos?.[0] && <Image source={{ uri: entry.photos[0].dataUrl }} style={styles.ticketPhoto} contentFit="cover"
              accessibilityLabel={entry.photos[0].caption || "Saved travel photo"} />}
            <View style={styles.ticketCopy}>
              <Text style={styles.ticketStatus}>{entry.trip ? `${entry.date} · ${entry.trip.destination}` : entry.date}</Text>
              <Text style={styles.ticketName}>{entry.place}</Text>
              <Text style={styles.description} numberOfLines={3}>{entry.note}</Text>
              <Text style={styles.label}>Open in Safarnama →</Text>
            </View>
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { overflow: "hidden", borderRadius: 22, backgroundColor: G.surface, borderBottomWidth: 5, borderBottomColor: E.coral },
  coverWide: { flexDirection: "row", minHeight: 212 },
  coverArt: { width: "100%", height: 135, backgroundColor: E.ink },
  coverArtWide: { flex: 6, alignSelf: "stretch", width: undefined, height: undefined },
  coverCopy: { flex: 5, justifyContent: "center", gap: 6, padding: 14 },
  coverLabel: { flexDirection: "row", alignItems: "center", gap: 7 },
  title: { color: E.ink, fontFamily: F.displayBold, fontSize: 30 },
  titleWide: { fontSize: 34 },
  description: { color: "#463D46", fontFamily: F.sans, fontSize: 15, lineHeight: 23 },
  ticket: { backgroundColor: G.surface, borderRadius: 15, overflow: "hidden", borderWidth: 1, borderColor: "#D3AA71" },
  ticketPhoto: { width: "100%", aspectRatio: 2.45, backgroundColor: E.ink },
  ticketCopy: { padding: 15, gap: 9 },
  ticketHeading: { flexDirection: "row", alignItems: "center", gap: 10 },
  ticketIdentity: { flex: 1 },
  ticketName: { color: E.ink, fontFamily: F.displayBold, fontSize: 23 },
  ticketStatus: { color: "#743527", fontFamily: F.sansBold, fontSize: 14 },
  seal: { width: 44, height: 44, backgroundColor: E.coral, borderRadius: 22, borderWidth: 2, borderStyle: "dashed", borderColor: "#9F5B4B", alignItems: "center", justifyContent: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  subtle: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: "#CCA975" },
  memoryButton: { backgroundColor: E.teal, borderColor: E.teal },
  label: { color: E.ink, fontFamily: F.sansBold, fontSize: 13, flexShrink: 1 },
  memorySection: { gap: 14 },
  memoryIntro: { backgroundColor: G.surface, borderRadius: 16, padding: 17, gap: 8, alignItems: "flex-start" },
  memoryHeading: { color: G.text, fontFamily: F.displayBold, fontSize: 25 },
  memoryHint: { color: G.secondary, fontFamily: F.sans, fontSize: 15, lineHeight: 23 },
  memoryGrid: { flexDirection: "row", flexWrap: "wrap", gap: 13 },
  memoryCard: { flexGrow: 1, flexBasis: 265, flexShrink:1, minWidth: 0, overflow: "hidden", backgroundColor: G.surface, borderRadius: 15, borderTopWidth: 4, borderColor: E.marigold },
});
