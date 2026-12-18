import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import JourneyScreen, { Action } from "../common/JourneyScreen";
import { utilityStyles as s } from "../common/utilityStyles";
import Text from "../common/ReadableText";
import { TextInput } from "../common/EditorialControls";
import PressableScale from "../common/PressableScale";
import { GUIDE as G } from "../../constants/colors";
import GarmentIllustration, { type GarmentName } from "./GarmentIllustration";

const GARMENTS: { name: GarmentName; region: string; fabric: string; detail: string }[] = [
  {
    name: "Banarasi Saree",
    region: "Uttar Pradesh",
    fabric: "Silk and zari",
    detail: "Banarasi weaving is associated with Varanasi and rich brocade traditions.",
  },
  {
    name: "Kanjeevaram Saree",
    region: "Tamil Nadu",
    fabric: "Silk",
    detail: "Kanchipuram silk sarees are known for contrasting borders and lustrous woven silk.",
  },
  {
    name: "Bandhani",
    region: "Gujarat / Rajasthan",
    fabric: "Cotton or silk",
    detail: "Bandhani is a resist tie-dye technique using many small tied points.",
  },
  {
    name: "Mekhela Chador",
    region: "Assam",
    fabric: "Silk or cotton",
    detail: "A two-piece draped ensemble associated with Assamese textile traditions.",
  },
  {
    name: "Kurta",
    region: "Across India",
    fabric: "Cotton, linen or silk",
    detail: "A versatile tunic worn in many regional styles and occasions.",
  },
  {
    name: "Sherwani",
    region: "North India",
    fabric: "Brocade or silk",
    detail: "A long tailored coat often chosen for formal and wedding occasions.",
  },
  {
    name: "Dhoti",
    region: "Across India",
    fabric: "Cotton or silk",
    detail: "An unstitched draped garment with many regional tying traditions.",
  },
  {
    name: "Lehenga Choli",
    region: "Rajasthan / across India",
    fabric: "Embroidered textiles",
    detail: "A skirt, blouse and drape ensemble with diverse regional embroidery and festive styles.",
  },
  {
    name: "Angarkha",
    region: "Rajasthan",
    fabric: "Cotton or silk",
    detail: "A wrap-style upper garment with varied regional cuts and fastenings.",
  },
  {
    name: "Lungi",
    region: "South India / Bengal",
    fabric: "Cotton",
    detail: "A wrapped lower garment worn in many local everyday traditions.",
  },
  {
    name: "Turban / Pagri",
    region: "Punjab / Rajasthan",
    fabric: "Woven cloth",
    detail: "Head wraps have distinct regional, cultural and religious meanings; tying traditions vary.",
  },
  {
    name: "Phulkari Dupatta",
    region: "Punjab",
    fabric: "Embroidered cloth",
    detail: "Phulkari is associated with floral embroidery and Punjabi textile heritage.",
  },
];
const colours = { Terracotta: "#BE3D37", Forest: "#235F52", Indigo: "#283D80", Plum: "#8C407C" };
const sizes = { S: 0.82, M: 0.92, L: 1, XL: 1.09 };
const patterns = { Zari: "zari", Phulkari: "phulkari", Plain: "plain" } as const;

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

export default function Wardrobe() {
  const [city, setCity] = useState("");
  const [picker, setPicker] = useState(false);
  const [index, setIndex] = useState(0);
  const [colour, setColour] = useState<keyof typeof colours>("Terracotta");
  const [pattern, setPattern] = useState<keyof typeof patterns>("Zari");
  const [size, setSize] = useState<keyof typeof sizes>("M");
  const item = GARMENTS[index];
  return (
    <JourneyScreen light parent="/showcase" title="Threads of India">
      <View style={{ width: "100%", maxWidth: 530, alignSelf: "center", gap: 8 }}>
        <Text style={s.heading} accessibilityLiveRegion="polite">
          {item.name} · {index + 1} of {GARMENTS.length}
        </Text>
        <Text style={s.muted}>
          {item.region} · {item.fabric}
        </Text>
        <GarmentIllustration
          name={item.name}
          colour={colours[colour]}
          pattern={patterns[pattern]}
          scale={sizes[size]}
        />
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Action
            title="Previous"
            onPress={() => setIndex((index + GARMENTS.length - 1) % GARMENTS.length)}
          />
          <Action title="Next garment" onPress={() => setIndex((index + 1) % GARMENTS.length)} />
        </View>
        <Action
          title={picker ? "Close garment list" : "Choose a garment"}
          onPress={() => setPicker(!picker)}
        />
        {picker && (
          <View style={s.row}>
            {GARMENTS.map((garment, i) => (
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
        <Choices label="Colour" options={colours} value={colour} change={setColour} swatches />
        <Choices label="Pattern" options={patterns} value={pattern} change={setPattern} />
        <Choices label="Size" options={sizes} value={size} change={setSize} />
        <Text style={s.muted}>Size changes the illustration only. It can’t predict fit.</Text>
      </View>
      <View style={s.panel}>
        <Text style={s.heading}>Regional outfits</Text>
        <Text style={s.muted}>
          Choose a city to explore local clothing. Optional AI illustrations show a fictional traveller. They
          use no camera or personal photo. Your choices above stay here.
        </Text>
        <TextInput
          accessibilityLabel="City for regional outfits"
          placeholder="City"
          value={city}
          onChangeText={setCity}
          style={s.input}
        />
        <Action
          title="Browse outfits by city"
          variant="primary"
          disabled={!city.trim()}
          onPress={() => router.push({ pathname: "/place-hub", params: { city: city.trim(), tab: "wear" } })}
        />
      </View>
    </JourneyScreen>
  );
}
