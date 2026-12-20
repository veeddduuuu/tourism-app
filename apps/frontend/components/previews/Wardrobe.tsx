import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import JourneyScreen, { Action } from "../common/JourneyScreen";
import { utilityStyles as s } from "../common/utilityStyles";
import Text from "../common/ReadableText";
import PressableScale from "../common/PressableScale";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { useSuvidha } from "../../stores/suvidhaStore";
import GarmentIllustration from "./GarmentIllustration";
import ThreadsTryOnPanel from "./ThreadsTryOnPanel";
import PhotoTryOn from "./PhotoTryOn";
import {
  filterGarments,
  GARMENT_STORIES,
  OCCASION_FILTERS,
  resolveInitialGarmentIndex,
  resolveVisualMode,
  STATE_FILTERS,
  THREAD_COLOURS,
  THREAD_PATTERNS,
  THREAD_SIZES,
  type OccasionCategory,
  type StateFilter,
  type ThreadColour,
  type ThreadPattern,
  type ThreadSize,
  type VisualModeId,
} from "../../lib/threads";

function Choices<T extends string>({
  label,
  options,
  value,
  change,
  swatches,
}: {
  label: string;
  options: Record<T, string | number>;
  value: T;
  change: (next: T) => void;
  swatches?: boolean;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={s.tag}>{label}</Text>
      <View style={s.row}>
        {(Object.keys(options) as T[]).map((option) => {
          const active = option === value;
          return (
            <PressableScale
              key={option}
              accessibilityLabel={label + " " + option}
              accessibilityState={{ selected: active }}
              aria-pressed={active}
              onPress={() => change(option)}
              style={{
                minHeight: 48,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: active ? G.action : G.edge,
                backgroundColor: active ? G.action : G.surface,
                paddingHorizontal: 12,
              }}
            >
              {swatches && (
                <View
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: 9,
                    borderWidth: 1,
                    borderColor: G.surface,
                    backgroundColor: String(options[option]),
                  }}
                />
              )}
              <Text style={[s.tag, { color: active ? G.inverse : G.text, flexShrink: 1 }]}>
                {active ? "✓ " : ""}
                {option}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

export interface WardrobeProps {
  entryAlias?: string;
  initialGarment?: string;
  initialState?: string;
  initialOccasion?: string;
  initialCity?: string;
  initialMode?: string;
}

export default function Wardrobe({
  entryAlias,
  initialGarment,
  initialState,
  initialOccasion,
  initialCity,
  initialMode,
}: WardrobeProps) {
  const { reducedMotion } = useSuvidha();
  const scrollRef = useRef<ScrollView>(null);
  const studioY = useRef(0);
  const tryOnY = useRef(0);

  const [city, setCity] = useState(initialCity?.trim() ?? "");
  const [picker, setPicker] = useState(false);
  const [storyExpanded, setStoryExpanded] = useState(false);
  const [index, setIndex] = useState(() => resolveInitialGarmentIndex(initialGarment));
  const [stateFilter, setStateFilter] = useState<StateFilter>(() =>
    STATE_FILTERS.find((item) => item.toLowerCase() === initialState?.trim().toLowerCase()) ?? "All",
  );
  const [occasionFilter, setOccasionFilter] = useState<"All" | OccasionCategory>(() =>
    OCCASION_FILTERS.find((item) => item.toLowerCase() === initialOccasion?.trim().toLowerCase()) ?? "All",
  );
  const [colour, setColour] = useState<ThreadColour>("Terracotta");
  const [pattern, setPattern] = useState<ThreadPattern>("Zari");
  const [size, setSize] = useState<ThreadSize>("M");
  const [visualMode, setVisualMode] = useState<VisualModeId>(() =>
    resolveVisualMode(initialMode, entryAlias),
  );

  const item = GARMENT_STORIES[index];
  const filtered = filterGarments(stateFilter, occasionFilter);

  const scrollToY = (y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: !reducedMotion });
  };

  return (
    <JourneyScreen
      light
      scrollRef={scrollRef}
      parent="/showcase"
      title="Threads of India"
      intro="Regional textile stories, craft traditions and garment previews."
    >
      {entryAlias === "try-on" && (
        <View
          style={{
            padding: 14,
            borderRadius: 14,
            backgroundColor: G.subtle,
            borderWidth: 1,
            borderColor: G.action,
            gap: 10,
          }}
        >
          <Text style={s.muted}>
            Opened from the Try-On link. Start with the textile story and vector garment studio, or jump to
            optional regional previews below.
          </Text>
          <Action title="Jump to optional try-on" onPress={() => scrollToY(tryOnY.current)} />
        </View>
      )}

      {/* 1. Textile Story Lead */}
      <View style={s.panel}>
        <Text style={[s.tag, { color: G.emphasis }]}>
          TEXTILE STORY · {item.state.toUpperCase()}
        </Text>
        <Text style={[typeStyles.headline, { fontSize: 24, lineHeight: 31, color: G.text }]}>
          {item.storyTitle}
        </Text>
        <Text style={s.muted}>{item.storySummary}</Text>

        <View style={{ gap: 6, paddingTop: 4 }}>
          <Text style={s.muted}>
            <Text style={[s.tag, { color: G.text }]}>State: </Text>
            {item.state}
          </Text>
          <Text style={s.muted}>
            <Text style={[s.tag, { color: G.text }]}>Occasion: </Text>
            {item.occasion}
          </Text>
          <Text style={s.muted}>
            <Text style={[s.tag, { color: G.text }]}>Craft: </Text>
            {item.craft}
          </Text>
          <Text style={s.muted}>
            <Text style={[s.tag, { color: G.text }]}>Fabric: </Text>
            {item.fabric}
          </Text>
        </View>

        <View style={s.row}>
          <Action
            title="Follow story to garment preview"
            variant="primary"
            onPress={() => {
              setVisualMode("illustration");
              scrollToY(studioY.current);
            }}
          />
          <Action
            title={storyExpanded ? "Hide weave notes" : "Read craft & motif story"}
            onPress={() => setStoryExpanded((open) => !open)}
          />
        </View>

        {storyExpanded && (
          <View
            style={{
              gap: 10,
              paddingTop: 6,
              borderTopWidth: 1,
              borderTopColor: G.line,
            }}
          >
            {item.storyChapters.map((chapter) => (
              <View key={chapter.heading} style={{ gap: 4 }}>
                <Text style={[typeStyles.action, { fontSize: 15, color: G.text }]}>
                  {chapter.heading}
                </Text>
                <Text style={s.muted}>{chapter.copy}</Text>
              </View>
            ))}
            <Text style={[s.muted, { fontSize: 13 }]}>{item.sourceNote}</Text>
          </View>
        )}
      </View>

      {/* 2. Collection Filters by State & Occasion */}
      <View style={s.panel}>
        <Text style={s.tag}>BROWSE COLLECTION BY STATE & OCCASION</Text>
        <View style={{ gap: 8 }}>
          <Text style={[typeStyles.secondary, { color: G.text }]}>State or region</Text>
          <View style={s.row}>
            {STATE_FILTERS.map((state) => {
              const active = state === stateFilter;
              return (
                <PressableScale
                  key={state}
                  accessibilityLabel={`Filter state ${state}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => setStateFilter(state)}
                  style={{
                    minHeight: 44,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: active ? G.action : G.edge,
                    backgroundColor: active ? G.action : G.surface,
                    justifyContent: "center",
                  }}
                >
                  <Text style={[typeStyles.action, { fontSize: 13, color: active ? G.inverse : G.text }]}>
                    {state}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={[typeStyles.secondary, { color: G.text }]}>Occasion</Text>
          <View style={s.row}>
            {OCCASION_FILTERS.map((occasion) => {
              const active = occasion === occasionFilter;
              return (
                <PressableScale
                  key={occasion}
                  accessibilityLabel={`Filter occasion ${occasion}`}
                  accessibilityState={{ selected: active }}
                  onPress={() => setOccasionFilter(occasion)}
                  style={{
                    minHeight: 44,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: active ? G.action : G.edge,
                    backgroundColor: active ? G.action : G.surface,
                    justifyContent: "center",
                  }}
                >
                  <Text style={[typeStyles.action, { fontSize: 13, color: active ? G.inverse : G.text }]}>
                    {occasion}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </View>

        <Text style={s.muted}>
          {filtered.length === 0
            ? "No garments match both filters. Reset one filter to browse the collection."
            : `${filtered.length} matching garment${filtered.length === 1 ? "" : "s"}:`}
        </Text>
        {filtered.length > 0 ? (
          <View style={s.row}>
            {filtered.map(({ garment, index: canonicalIndex }) => {
              const selected = canonicalIndex === index;
              return (
                <PressableScale
                  key={garment.id}
                  accessibilityLabel={`Select ${garment.name} story`}
                  accessibilityState={{ selected }}
                  onPress={() => setIndex(canonicalIndex)}
                  style={{
                    minHeight: 44,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: selected ? G.action : G.line,
                    backgroundColor: selected ? G.subtle : G.canvas,
                    justifyContent: "center",
                  }}
                >
                  <Text style={[typeStyles.action, { fontSize: 13, color: G.text }]}>
                    {garment.name}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        ) : (
          <Action
            title="Reset filters"
            onPress={() => {
              setStateFilter("All");
              setOccasionFilter("All");
            }}
          />
        )}
      </View>

      {/* 3. Garment Studio (Educational Vector Illustration) */}
      <View
        onLayout={(event) => {
          studioY.current = event.nativeEvent.layout.y;
        }}
        style={{ width: "100%", maxWidth: 530, alignSelf: "center", gap: 8 }}
      >
        <Text style={s.tag}>EDUCATIONAL ILLUSTRATION · ACTIVE</Text>
        <Text style={s.heading} accessibilityLiveRegion="polite">
          {item.name} · {index + 1} of {GARMENT_STORIES.length}
        </Text>
        <Text style={s.muted}>
          {item.region} · {item.fabric}
        </Text>
        <GarmentIllustration
          name={item.name}
          colour={THREAD_COLOURS[colour]}
          pattern={THREAD_PATTERNS[pattern]}
          scale={THREAD_SIZES[size]}
        />
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Action
            title="Previous"
            onPress={() => setIndex((index + GARMENT_STORIES.length - 1) % GARMENT_STORIES.length)}
          />
          <Action
            title="Next garment"
            onPress={() => setIndex((index + 1) % GARMENT_STORIES.length)}
          />
        </View>
        <Action
          title={picker ? "Close garment list" : "Choose a garment"}
          onPress={() => setPicker(!picker)}
        />
        {picker && (
          <View style={s.row}>
            {GARMENT_STORIES.map((garment, i) => (
              <Action
                key={garment.name}
                title={garment.name}
                variant={index === i ? "primary" : "secondary"}
                onPress={() => {
                  setIndex(i);
                  setPicker(false);
                }}
              />
            ))}
          </View>
        )}
        <Text style={s.muted}>{item.detail}</Text>
      </View>

      <View style={s.panel}>
        <Choices
          label="Colour"
          options={THREAD_COLOURS}
          value={colour}
          change={setColour}
          swatches
        />
        <Choices label="Pattern" options={THREAD_PATTERNS} value={pattern} change={setPattern} />
        <Choices label="Size" options={THREAD_SIZES} value={size} change={setSize} />
        <Text style={s.muted}>Size changes the illustration only. It can’t predict fit.</Text>
        <Text style={s.muted}>
          <Text style={[s.tag, { color: G.text }]}>Weave & drape: </Text>
          {item.drapeNotes}
        </Text>
      </View>

      {/* 4. Optional Try-On & Visual Modes inside the collection */}
      <View
        onLayout={(event) => {
          tryOnY.current = event.nativeEvent.layout.y;
        }}
      >
        <PhotoTryOn garmentId={item.id} />
        <ThreadsTryOnPanel
          garment={item}
          city={city}
          onChangeCity={setCity}
          activeMode={visualMode}
          onChangeMode={setVisualMode}
          onReturnToIllustration={() => {
            setVisualMode("illustration");
            scrollToY(studioY.current);
          }}
        />
      </View>
    </JourneyScreen>
  );
}
