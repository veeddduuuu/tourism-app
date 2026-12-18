import React, { useCallback, useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { utilityStyles as s } from "../components/common/utilityStyles";
import { TextInput } from "../components/common/EditorialControls";
import JourneyScreen, { Action, QueryFeedback } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import { GUIDE } from "../constants/colors";
import { FONT_FAMILY as F } from "../constants/typography";
import { useApiQuery } from "../hooks/useApiQuery";
import {
  addPack,
  decodePacks,
  OFFLINE_COVERAGE,
  OFFLINE_PACK_LIMIT,
  OFFLINE_STORAGE_KEY,
  packStats,
  recipeLines,
  type OfflinePack,
} from "../lib/offlinePacks";
import { getCatalogStates } from "../services/endpoints/catalog";
import { apiGet } from "../services/http";

type Group = "places" | "foods" | "festivals" | "history";

export default function OfflineScreen() {
  const params = useLocalSearchParams<{ region?: string }>();
  const catalog = useApiQuery(getCatalogStates);
  const [packs, setPacks] = useState<OfflinePack[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [group, setGroup] = useState<Group>("places");
  const [query, setQuery] = useState("");
  const [confirm, setConfirm] = useState("");
  const [region, setRegion] = useState(() => (typeof params.region === "string" ? params.region : ""));
  const [storageError, setStorageError] = useState(false);
  const web = Platform.OS === "web";

  const readStorage = useCallback(() => {
    try {
      const next = decodePacks(localStorage.getItem(OFFLINE_STORAGE_KEY));
      setPacks(next);
      setSelected(next[0]?.region.id ?? null);
      setStorageError(false);
      setError(null);
    } catch {
      setStorageError(true);
      setError("Saved regions could not be read. Your data is unchanged.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (web) readStorage();
    else setReady(true);
  }, [web, readStorage]);

  const save = (next: OfflinePack[]) => {
    localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(next));
    setPacks(next);
  };

  const download = async (name: string) => {
    if (!web || busy || storageError) return;
    if (packs.length >= OFFLINE_PACK_LIMIT && !packs.some((item) => item.region.name === name)) {
      setError("Remove a region to make room for another.");
      return;
    }
    setBusy(name);
    setError(null);
    try {
      const pack = await apiGet<OfflinePack>("/catalog/pack", { state: name }, { timeoutMs: 30000 });
      save(addPack(packs, pack));
      setSelected(pack.region.id);
      setQuery("");
      setConfirm("");
    } catch {
      setError("Could not download this region. Check your connection and browser storage.");
    } finally {
      setBusy(null);
    }
  };

  const current = packs.find((pack) => pack.region.id === selected);
  const currentStats = current ? packStats(current) : null;
  const entries =
    current?.[group].filter((item) =>
      `${item.title} ${item.description ?? ""}`.toLowerCase().includes(query.toLowerCase()),
    ) ?? [];

  return (
    <JourneyScreen
      light
      parent="/tools"
      title="Offline regions"
      intro="Download regional text guides to read while travelling on weak connections."
    >
      <View style={s.panel}>
        <Text style={s.tag}>EXACT OFFLINE COVERAGE</Text>
        <Text style={styles.coverageLabel}>Included in saved region snapshots</Text>
        {OFFLINE_COVERAGE.included.map((line) => (
          <Text key={line} style={s.muted}>
            • {line}
          </Text>
        ))}
        <Text style={styles.coverageLabel}>Not included (needs connection)</Text>
        {OFFLINE_COVERAGE.excluded.map((line) => (
          <Text key={line} style={s.muted}>
            • {line}
          </Text>
        ))}
        <Text style={s.muted}>{OFFLINE_COVERAGE.persistence}</Text>
      </View>

      {!web ? (
        <View style={s.panel}>
          <Text style={s.muted}>
            Region downloads are currently available in a web browser. For offline Hindi phrases on any device, open Translate.
          </Text>
          <Action title="Open offline Hindi phrases" onPress={() => router.push("/(tabs)/translate")} />
        </View>
      ) : (
        <>
          <Text style={s.muted}>
            {packs.length} of {OFFLINE_PACK_LIMIT} regions saved on this browser.
          </Text>
          {!ready ? <Text style={s.muted}>Reading device snapshots…</Text> : null}
          {error ? (
            <View accessibilityRole="alert" style={[s.panel, styles.alertPanel]}>
              <Text style={styles.alertText} accessibilityLiveRegion="polite">
                {error}
              </Text>
              {storageError ? <Action title="Retry device storage" onPress={readStorage} /> : null}
            </View>
          ) : null}

          <View style={s.panel}>
            <Text style={s.heading}>Saved on this browser</Text>
            <View style={s.row}>
              {packs.map((pack) => (
                <Action
                  key={pack.region.id}
                  variant={current?.region.id === pack.region.id ? "primary" : "secondary"}
                  title={`${current?.region.id === pack.region.id ? "✓ " : ""}${pack.region.name}`}
                  onPress={() => {
                    setSelected(pack.region.id);
                    setConfirm("");
                    setQuery("");
                  }}
                />
              ))}
            </View>
            {!packs.length && ready ? (
              <Text style={s.muted}>No snapshots yet. Choose a region to download while connected.</Text>
            ) : null}
          </View>

          {current && currentStats ? (
            <View style={s.panel}>
              <Text style={s.tag}>
                OFFLINE SNAPSHOT · {currentStats.totalEntries} ENTRIES · ~{currentStats.sizeLabel}
              </Text>
              <Text style={s.heading}>{current.region.name}</Text>
              <Text style={s.muted}>Updated · {new Date(current.downloadedAt).toLocaleString()}</Text>
              {current.region.description ? <Text style={s.muted}>{current.region.description}</Text> : null}
              <Text style={s.muted}>{current.note}</Text>
              {current.truncated ? (
                <Text style={s.muted}>
                  This snapshot includes up to 200 entries per category; some catalog records are not
                  included.
                </Text>
              ) : null}

              <View style={s.row}>
                {(["places", "foods", "festivals", "history"] as Group[]).map((value) => (
                  <Action
                    key={value}
                    variant={group === value ? "primary" : "secondary"}
                    title={`${group === value ? "✓ " : ""}${value} (${current[value].length})`}
                    onPress={() => setGroup(value)}
                  />
                ))}
              </View>

              <View style={s.row}>
                {confirm === current.region.id ? (
                  <>
                    <Action title="Keep region" onPress={() => setConfirm("")} />
                    <Action
                      disabled={busy !== null}
                      title="Confirm removal"
                      onPress={() => {
                        try {
                          const remaining = packs.filter((pack) => pack.region.id !== current.region.id);
                          save(remaining);
                          setSelected(remaining[0]?.region.id ?? null);
                          setConfirm("");
                        } catch {
                          setError("Could not remove this snapshot. Device storage may be unavailable.");
                        }
                      }}
                    />
                  </>
                ) : (
                  <Action
                    title={"Remove " + current.region.name}
                    onPress={() => setConfirm(current.region.id)}
                  />
                )}
              </View>

              <TextInput
                style={s.input}
                value={query}
                onChangeText={setQuery}
                placeholder="Search this saved category"
                placeholderTextColor={GUIDE.secondary}
                accessibilityLabel="Search offline snapshot"
              />

              <View style={styles.entriesList}>
                {entries.map((entry) => (
                  <View key={entry.id} style={s.panel}>
                    <Text style={s.heading}>{entry.title}</Text>
                    {entry.year != null ? (
                      <Text style={s.tag}>{entry.year < 0 ? `${Math.abs(entry.year)} BCE` : entry.year}</Text>
                    ) : null}
                    <Text style={s.muted}>{entry.description ?? "No description available."}</Text>
                    {entry.month ? (
                      <Text style={s.muted}>
                        Usually during month {entry.month}; exact annual dates are not provided.
                      </Text>
                    ) : null}
                    {entry.traditions ? <Text style={s.muted}>{entry.traditions}</Text> : null}
                    {recipeLines(entry.ingredients, "ingredients").length ? (
                      <>
                        <Text style={s.tag}>INGREDIENTS</Text>
                        {recipeLines(entry.ingredients, "ingredients").map((line, i) => (
                          <Text key={i} style={s.muted}>
                            • {line}
                          </Text>
                        ))}
                      </>
                    ) : null}
                    {recipeLines(entry.steps, "steps").map((line, i) => (
                      <Text key={i} style={s.muted}>
                        {i + 1}. {line}
                      </Text>
                    ))}
                    <Text style={s.muted}>Catalog source: {entry.source ?? "Source unavailable"}</Text>
                  </View>
                ))}
              </View>
              {!entries.length ? <Text style={s.muted}>No entries in this snapshot category.</Text> : null}
            </View>
          ) : null}

          <View style={s.panel}>
            <Text style={s.heading}>Download or refresh a region</Text>
            <QueryFeedback loading={catalog.loading} error={catalog.error} retry={catalog.refetch} />
            {catalog.error ? (
              <Text style={s.muted}>
                Your saved snapshots above remain readable. Downloads need a connection.
              </Text>
            ) : null}
            <TextInput
              accessibilityLabel="Find region"
              placeholder="Search regions"
              placeholderTextColor={GUIDE.secondary}
              style={s.input}
              value={region}
              onChangeText={setRegion}
            />
            <View style={s.row}>
              {!catalog.loading &&
                !catalog.error &&
                catalog.data
                  ?.filter((item) => item.name.toLowerCase().includes(region.trim().toLowerCase()))
                  .map((state) => (
                    <Action
                      disabled={busy !== null || storageError}
                      key={state.id}
                      title={
                        busy === state.name
                          ? "Downloading…"
                          : `${packs.some((p) => p.region.id === state.id) ? "Refresh" : "Download"} ${state.name}`
                      }
                      onPress={() => {
                        void download(state.name);
                      }}
                    />
                  ))}
            </View>
          </View>

          <View style={s.panel}>
            <Text style={s.heading}>More preparation tools</Text>
            <View style={s.row}>
              <Action title="Offline Hindi phrases" onPress={() => router.push("/(tabs)/translate")} />
              <Action title="Seven-day weather" onPress={() => router.push("/weather")} />
            </View>
          </View>
        </>
      )}
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  coverageLabel: { color: GUIDE.text, fontFamily: F.sansBold, fontSize: 15, marginTop: 4 },
  alertPanel: { borderColor: GUIDE.danger, backgroundColor: "#FDF4F4" },
  alertText: { color: GUIDE.danger, fontFamily: F.sansBold, fontSize: 15, lineHeight: 22 },
  entriesList: { gap: 12 },
});
