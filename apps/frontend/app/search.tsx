import { useTourVisit } from "../components/tour/TourProvider";
import React, { useRef, useState } from "react";
import { Image, Keyboard, StyleSheet, View, type TextInput as Input } from "react-native";
import { ArrowUpRight, Landmark, Search, Sparkles, Utensils, X } from "lucide-react-native";
import { router, useLocalSearchParams } from "expo-router";
import { TextInput } from "../components/common/EditorialControls";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import PressableScale from "../components/common/PressableScale";
import Text from "../components/common/ReadableText";
import { PlacePreviewCard } from "../components/common/PlaceCarousel";
import { GUIDE as G } from "../constants/colors";
import { typeStyles } from "../constants/typography";
import { useApiQuery } from "../hooks/useApiQuery";
import { useSuvidha } from "../stores/suvidhaStore";
import { search } from "../services/endpoints/search";
import { DiscoveryLabel, RegionCard } from "../components/discovery/Regions";
import { getCatalogStates } from "../services/endpoints/catalog";
import { matchesRegion } from "../lib/regions";

const suggestions = [
  { name: "Taj Mahal", icon: Landmark },
  { name: "Dosa", icon: Utensils },
  { name: "Diwali", icon: Sparkles },
];

export default function SearchScreen() {
  useTourVisit("search");
  const { q } = useLocalSearchParams<{ q?: string }>();
  const initial = typeof q === "string" ? q : "";
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState(initial.trim());
  const [invalid, setInvalid] = useState(initial.trim().length === 1 || initial.trim().length > 200);
  const input = useRef<Input>(null);
  const { largeText } = useSuvidha();
  const active = query.length >= 2 && query.length <= 200;
  const result = useApiQuery(signal => active
    ? search({ q: query, limit: 12 }, signal) : Promise.resolve(null), [query]);
  const directory = useApiQuery(signal => active ? getCatalogStates(signal) : Promise.resolve(null), [active]);
  const regions = directory.data?.filter(state => matchesRegion(state.name, query) ||
    (!!state.capital && matchesRegion(state.capital, query))) ?? [];
  const busy = active && (result.loading || directory.loading);
  // useApiQuery retains the last response during refresh. Never show it for a different search.
  const data = active && result.data?.query === query ? result.data : null;
  const groups = [
    { label: "Food & recipes", items: data?.foods ?? [], route: "/food/" },
    { label: "Festivals", items: data?.festivals ?? [], route: "/festival/" },
  ];
  const places = data?.places ?? [];
  const count = groups.reduce((sum, group) => sum + group.items.length, places.length + regions.length);

  function edit(value: string) {
    setDraft(value);
    setInvalid(false);
    if (value.trim() !== query) setQuery("");
  }

  function submit(value: string) {
    const next = value.trim();
    if (next.length < 2 || next.length > 200) {
      setInvalid(true);
      input.current?.focus();
      return;
    }
    if (busy && next === query) return;
    Keyboard.dismiss();
    setInvalid(false);
    setDraft(value);
    if (next === query) result.refetch();
    else setQuery(next);
  }

  return (
    <JourneyScreen light title="Search India">
      <View style={s.group}>
        <DiscoveryLabel label="Place, region, dish or festival" activity={draft}
          hint="Enter a place or capital, then open a result to see its details." />
        <View style={styles.field}>
          <TextInput ref={input} style={[styles.input, largeText && { fontSize: 20 }, invalid && styles.invalid]}
            value={draft} onChangeText={edit} placeholder="Try Jaipur" accessibilityLabel="Search all content"
            returnKeyType="search" onSubmitEditing={() => submit(draft)} />
          {!!draft && <PressableScale accessibilityLabel="Clear search" style={styles.clear}
            onPress={() => { edit(""); input.current?.focus(); }}>
            <X size={20} color={G.action} />
          </PressableScale>}
        </View>
        {invalid && <Text accessibilityRole="alert" style={styles.error}>{draft.trim().length > 200 ? "Use 200 characters or fewer." : "Enter at least two characters."}</Text>}
        <Action variant="primary" title="Search" icon={<Search size={20} color={G.inverse} />}
          onPress={() => submit(draft)} loading={busy} />
      </View>
      {!active ? (
        <View style={s.group}>
          <Text accessibilityRole="header" style={s.heading}>Try a search</Text>
          {suggestions.map(({ name, icon: Icon }) => (
            <PressableScale key={name} style={styles.item} onPress={() => submit(name)}>
              <Icon color={G.emphasis} size={22} />
              <Text style={styles.itemName}>{name}</Text>
              <ArrowUpRight color={G.action} size={20} />
            </PressableScale>
          ))}
        </View>
      ) : (
        <>
          <QueryFeedback loading={busy} error={result.error ?? directory.error}
            retry={() => { if (result.error) result.refetch(); if (directory.error) directory.refetch(); }}
            empty={!count ? `No matches for “${query}”. Try another spelling or a broader word.` : undefined} />
          {busy && !data && <View accessible={false} style={styles.placeholder} />}
          {!!regions.length && <View style={s.group}>
            <Text accessibilityRole="header" style={s.heading}>Regions · {regions.length}</Text>
            <View style={s.row}>{regions.map(region => <RegionCard compact key={region.id} region={region} />)}</View>
          </View>}
          {!!places.length && <View style={s.group}>
            <Text accessibilityRole="header" style={s.heading}>Places · {places.length}</Text>
            <View style={s.row}>{places.map(place => (
              <View key={place.id} style={styles.place}>
                <PlacePreviewCard light place={{ ...place, images: place.images ?? [] }} />
              </View>
            ))}</View>
          </View>}
          {groups.map(group => group.items.length ? (
            <View key={group.label} style={s.group}>
              <Text accessibilityRole="header" style={s.heading}>{group.label} · {group.items.length}</Text>
              {group.items.map(item => (
                <PressableScale key={item.id} accessibilityLabel={`Open ${item.name}`} style={styles.item}
                  onPress={() => router.push(`${group.route}${item.id}` as never)}>
                  {"imageUrl" in item && item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={styles.photo} /> : null}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    {"category" in item && !!item.category && <Text style={s.secondary}>{item.category}</Text>}
                    {"month" in item && <Text style={s.secondary}>{[
                      item.month && item.month >= 1 && item.month <= 12 ?
                        new Date(2000, item.month - 1, 1).toLocaleString("en-IN", { month: "long" }) : null,
                      item.isNational ? "Across India" : null,
                    ].filter(Boolean).join(" · ")}</Text>}
                  </View>
                  <ArrowUpRight color={G.action} size={20} />
                </PressableScale>
              ))}
            </View>
          ) : null)}
        </>
      )}
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  field: { justifyContent: "center" },
  input: { fontSize: 16, minHeight: 52, paddingVertical: 12, paddingRight: 52 },
  invalid: { borderColor: G.danger },
  error: { ...typeStyles.secondary, color: G.danger },
  clear: { position: "absolute", right: 2, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  item: {
    flexDirection: "row", alignItems: "center", gap: 16, padding: 16,
    borderBottomWidth: 1, borderColor: G.line, backgroundColor: G.surface, borderRadius: 14,
  },
  itemName: { ...typeStyles.action, color: G.text, flex: 1 },
  placeholder: { backgroundColor: G.subtle, borderRadius: 16, aspectRatio: 4 / 3, maxWidth: 420, width: "100%" },
  place: { flexGrow: 1, flexBasis: 240, maxWidth: 420, minWidth: 0 },
  photo: { width: 64, height: 64, borderRadius: 12 },
});
