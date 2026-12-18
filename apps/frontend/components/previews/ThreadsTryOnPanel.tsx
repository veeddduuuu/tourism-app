import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Platform, Switch, View } from "react-native";
import { router } from "expo-router";
import { ShieldCheck, Sparkles, Box, Camera, Trash2 } from "lucide-react-native";
import { Action } from "../common/JourneyScreen";
import { utilityStyles as s } from "../common/utilityStyles";
import Text from "../common/ReadableText";
import { Pressable, TextInput } from "../common/EditorialControls";
import PressableScale from "../common/PressableScale";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { generateTryOn } from "../../services/endpoints";
import { apiGet } from "../../services/http";
import { userMessage } from "../../services/userMessage";
import type { ClothingOutfit } from "../../services/contracts";
import { useSuvidha } from "../../stores/suvidhaStore";
import {
  detectDeviceCapabilities,
  evaluateTryOnCapabilities,
  type GarmentStory,
  type VisualModeId,
} from "../../lib/threads";
import {
  defaultPersonalMediaState,
  grantPersonalMediaConsent,
  removePersonalReferencePhoto,
  savePersonalReferencePhoto,
  setPersonalMediaRetention,
  withdrawPersonalMediaConsentAndDelete,
  type MediaStorage,
  type RetentionPolicy,
  type ThreadsPersonalMedia,
} from "../../lib/threadsMedia";
import {
  loadDevicePersonalMedia,
  syncDevicePersonalMedia,
} from "../../lib/threadsMediaStorage";

const web = Platform.OS === "web";

function createInMemoryBridge(current: ThreadsPersonalMedia): MediaStorage {
  let serialized: string | null = JSON.stringify(current);
  return {
    getItem: () => serialized,
    setItem: (_key, value) => {
      serialized = value;
    },
    removeItem: () => {
      serialized = null;
    },
  };
}

export default function ThreadsTryOnPanel({
  garment,
  city,
  onChangeCity,
  activeMode,
  onChangeMode,
  onReturnToIllustration,
}: {
  garment: GarmentStory;
  city: string;
  onChangeCity: (next: string) => void;
  activeMode: VisualModeId;
  onChangeMode: (next: VisualModeId) => void;
  onReturnToIllustration: () => void;
}) {
  const { reducedMotion } = useSuvidha();
  const [capabilities] = useState(() => detectDeviceCapabilities(reducedMotion, Platform.OS));

  // Regional concept illustration state (optional AI · fictional traveller)
  const [gender, setGender] = useState<"anyone" | "women" | "men">("anyone");
  const [outfits, setOutfits] = useState<ClothingOutfit[]>([]);
  const [selectedOutfitId, setSelectedOutfitId] = useState<string | null>(null);
  const [conceptImageUrl, setConceptImageUrl] = useState<string | null>(null);
  const [conceptBusy, setConceptBusy] = useState(false);
  const [conceptError, setConceptError] = useState<string | null>(null);
  const [conceptDisclosure, setConceptDisclosure] = useState<string | null>(null);

  // Personal media consent, retention and removal state (strictly local)
  const [media, setMedia] = useState<ThreadsPersonalMedia>(() => defaultPersonalMediaState());
  const [mediaBlocked, setMediaBlocked] = useState(false);
  const [mediaStatus, setMediaStatus] = useState<string>("");
  const [mediaBusy, setMediaBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    loadDevicePersonalMedia()
      .then((loaded) => {
        if (active) setMedia(loaded);
      })
      .catch((err) => {
        if (!active) return;
        setMediaBlocked(true);
        setMediaStatus(
          err instanceof Error
            ? err.message
            : "Saved media preferences could not be read. Existing data is preserved.",
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const evaluatedModes = evaluateTryOnCapabilities({
    garment,
    capabilities: { ...capabilities, reducedMotion },
    consentGranted: media.consentGranted,
    personalFittingVerified: false,
    city,
  });
  const threeDCapability = evaluatedModes.find((m) => m.id === "3d")!;
  const personalCapability = evaluatedModes.find((m) => m.id === "personal")!;

  async function loadAndPreviewConcept(overrideOutfitId?: string) {
    const trimmed = city.trim();
    if (!trimmed) {
      setConceptError("Enter a city name first to load regional outfits.");
      return;
    }
    setConceptBusy(true);
    setConceptError(null);
    try {
      let currentOutfits = outfits;
      if (!overrideOutfitId || currentOutfits.length === 0) {
        const res = await apiGet<{ outfits: ClothingOutfit[] }>("/ai/try-on/outfits", {
          city: trimmed,
        });
        currentOutfits = res.outfits ?? [];
        setOutfits(currentOutfits);
      }
      const targetId = overrideOutfitId ?? selectedOutfitId ?? currentOutfits[0]?.id;
      if (!targetId) {
        setConceptError(`No regional outfits returned for ${trimmed}. Try another city.`);
        return;
      }
      setSelectedOutfitId(targetId);
      setConceptImageUrl(null);
      const result = await generateTryOn({
        city: trimmed,
        outfitId: targetId,
        gender,
      });
      setConceptImageUrl(result.imageUrl);
      setConceptDisclosure(
        "External AI illustration · fictional traveller · not a personal fit or live try-on.",
      );
    } catch (err) {
      setConceptError(userMessage(err).text);
    } finally {
      setConceptBusy(false);
    }
  }

  async function updateMedia(
    updater: (bridge: MediaStorage) => ThreadsPersonalMedia,
    notice: string,
    deleteAll = false,
  ) {
    if (mediaBlocked && !deleteAll) return;
    setMediaBusy(true);
    try {
      const bridge = createInMemoryBridge(media);
      const next = updater(bridge);
      await syncDevicePersonalMedia(next, deleteAll);
      setMedia(next);
      setMediaBlocked(false);
      setMediaStatus(notice);
    } catch (err) {
      setMediaStatus(err instanceof Error ? err.message : "Could not update local media settings.");
    } finally {
      setMediaBusy(false);
    }
  }

  async function handleWebFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    setMediaBusy(true);
    setMediaStatus("");
    try {
      const { importJournalPhoto } = await import("../../lib/journalPhoto");
      const prepared = await importJournalPhoto(file);
      const bridge = createInMemoryBridge(media);
      const next = savePersonalReferencePhoto(bridge, prepared.dataUrl, file.name, media);
      await syncDevicePersonalMedia(next);
      setMedia(next);
      setMediaStatus(
        next.retention === "session"
          ? "Reference photo held for this session only. It will clear on reload or close."
          : "Reference photo saved on this device until you remove it.",
      );
    } catch (err) {
      setMediaStatus(
        err instanceof Error
          ? err.message
          : "Could not read this photo. Educational previews remain available.",
      );
    } finally {
      setMediaBusy(false);
    }
  }

  async function handleNativePick() {
    setMediaBusy(true);
    setMediaStatus("");
    try {
      const picker = await import("expo-image-picker");
      const permission = await picker.requestMediaLibraryPermissionsAsync();
      if (permission.status !== "granted") {
        setMediaStatus(
          "Photo access was denied. Educational illustrations and regional concept previews remain available.",
        );
        return;
      }
      const { pickJournalPhotos } = await import("../../lib/pickJournalPhoto");
      const tasks = await pickJournalPhotos(1);
      if (tasks.length === 0) return;
      const prepared = await tasks[0]();
      const bridge = createInMemoryBridge(media);
      const next = savePersonalReferencePhoto(bridge, prepared.dataUrl, "Device photo", media);
      await syncDevicePersonalMedia(next);
      setMedia(next);
      setMediaStatus(
        next.retention === "session"
          ? "Reference photo held for this session only."
          : "Reference photo saved on this device until you remove it.",
      );
    } catch {
      setMediaStatus(
        "Photo selection is unavailable on this device. Educational illustrations remain available.",
      );
    } finally {
      setMediaBusy(false);
    }
  }

  const iconForMode = (id: VisualModeId) => {
    if (id === "concept") return <Sparkles size={16} color={activeMode === id ? G.inverse : G.action} />;
    if (id === "3d") return <Box size={16} color={activeMode === id ? G.inverse : G.action} />;
    if (id === "personal") return <Camera size={16} color={activeMode === id ? G.inverse : G.action} />;
    return <ShieldCheck size={16} color={activeMode === id ? G.inverse : G.action} />;
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={s.panel}>
        <Text style={s.tag}>OPTIONAL TRY-ON & VISUAL MODES</Text>
        <Text style={s.heading}>Explore how each garment preview works</Text>
        <Text style={s.muted}>
          Educational illustrations stay active on every device. Optional regional concepts, 3D models and
          personal photo tools are kept clearly separate.
        </Text>

        <View style={s.row} accessibilityRole="tablist">
          {evaluatedModes.map((mode) => {
            const active = activeMode === mode.id;
            return (
              <Pressable
                key={mode.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                aria-selected={active}
                onPress={() => onChangeMode(mode.id)}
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
                  paddingVertical: 8,
                }}
              >
                {iconForMode(mode.id)}
                <Text
                  style={[
                    typeStyles.action,
                    { fontSize: 14, color: active ? G.inverse : G.text, flexShrink: 1 },
                  ]}
                >
                  {mode.shortLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ gap: 8 }}>
          {evaluatedModes.map((mode) => {
            const selected = mode.id === activeMode;
            return (
              <PressableScale
                key={mode.id}
                onPress={() => onChangeMode(mode.id)}
                accessibilityLabel={`${mode.title}: ${mode.statusLabel}`}
                style={{
                  padding: 12,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: selected ? G.action : G.line,
                  backgroundColor: selected ? G.subtle : G.canvas,
                  gap: 4,
                }}
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 }}>
                  <Text style={[typeStyles.action, { fontSize: 15, color: G.text }]}>{mode.title}</Text>
                  <Text
                    style={{
                      ...typeStyles.secondary,
                      fontSize: 12,
                      color: mode.enabled ? G.success : G.emphasis,
                    }}
                  >
                    {mode.statusLabel}
                  </Text>
                </View>
                <Text style={s.muted}>{mode.summary}</Text>
              </PressableScale>
            );
          })}
        </View>
      </View>

      {activeMode === "3d" && (
        <View style={s.panel} accessibilityLiveRegion="polite">
          <Text style={s.tag}>3D GARMENT READINESS</Text>
          <Text style={s.heading}>{garment.name} · 3D & fabric drape status</Text>
          <Text style={s.muted}>Device check: {capabilities.webglLabel}</Text>
          <Text style={s.muted}>
            Motion setting:{" "}
            {reducedMotion
              ? "Reduced motion is on — continuous auto-rotation stays disabled."
              : "Standard motion enabled."}
          </Text>
          <View
            style={{
              padding: 12,
              borderRadius: 12,
              backgroundColor: G.canvas,
              borderWidth: 1,
              borderColor: G.line,
              gap: 6,
            }}
          >
            <Text style={[typeStyles.action, { fontSize: 15, color: G.emphasis }]}>
              {threeDCapability.status === "unsupported_device"
                ? "3D preview unavailable on this device"
                : "Licensed 3D garment model required"}
            </Text>
            <Text style={s.muted}>{threeDCapability.summary}</Text>
            <Text style={s.muted}>
              Fabric reference ({garment.fabric}): {garment.drapeNotes}
            </Text>
          </View>
          <Action title="Use educational illustration" onPress={onReturnToIllustration} />
        </View>
      )}

      {activeMode === "personal" && (
        <View style={s.panel} accessibilityLiveRegion="polite">
          <Text style={s.tag}>PERSONAL MEDIA & CONSENT CONTROLS</Text>
          <Text style={s.heading}>Reference photo preferences</Text>
          <Text style={s.muted}>{personalCapability.summary}</Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              padding: 12,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: G.line,
              backgroundColor: G.canvas,
            }}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[typeStyles.action, { fontSize: 15, color: G.text }]}>
                Allow local reference photo
              </Text>
              <Text style={s.muted}>
                Requested only on demand. No photo is uploaded or simulated as a personal fit.
              </Text>
            </View>
            <Switch
              accessibilityLabel="Allow local reference photo"
              value={media.consentGranted}
              disabled={mediaBusy || mediaBlocked}
              trackColor={{ false: G.edge, true: G.action }}
              onValueChange={(value) => {
                if (value) {
                  void updateMedia(
                    (bridge) => grantPersonalMediaConsent(bridge, media.retention, media),
                    "Consent recorded for local reference media only. Automated fitting remains disabled.",
                  );
                } else {
                  void updateMedia(
                    (bridge) => withdrawPersonalMediaConsentAndDelete(bridge),
                    "Consent withdrawn and personal media deleted.",
                    true,
                  );
                }
              }}
            />
          </View>

          <View style={{ gap: 8 }}>
            <Text style={s.tag}>RETENTION CONTROL</Text>
            <View style={s.row}>
              {(
                [
                  ["session", "Session only (clears on close)"],
                  ["device", "Keep on device until removed"],
                ] as const
              ).map(([policy, label]) => {
                const selected = media.retention === policy;
                return (
                  <Pressable
                    key={policy}
                    accessibilityLabel={`Retention ${label}`}
                    accessibilityState={{ selected }}
                    disabled={mediaBusy || mediaBlocked}
                    onPress={() =>
                      void updateMedia(
                        (bridge) => setPersonalMediaRetention(bridge, policy as RetentionPolicy, media),
                        policy === "session"
                          ? "Retention set to session only. Any saved copy on device storage was cleared."
                          : "Retention set to keep locally until you remove it.",
                      )
                    }
                    style={{
                      minHeight: 48,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: selected ? G.action : G.edge,
                      backgroundColor: selected ? G.action : G.surface,
                      justifyContent: "center",
                    }}
                  >
                    <Text style={[typeStyles.action, { fontSize: 13, color: selected ? G.inverse : G.text }]}>
                      {selected ? "✓ " : ""}
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={s.row}>
            <Action
              title={mediaBusy ? "Checking…" : "Choose reference photo"}
              variant="primary"
              disabled={!media.consentGranted || !capabilities.photoPickerSupported || mediaBusy || mediaBlocked}
              onPress={() => {
                if (web) fileInputRef.current?.click();
                else void handleNativePick();
              }}
            />
            {!!media.photoDataUrl && (
              <Action
                title="Remove photo"
                disabled={mediaBusy}
                onPress={() =>
                  void updateMedia(
                    (bridge) => removePersonalReferencePhoto(bridge, media),
                    "Reference photo removed.",
                  )
                }
              />
            )}
          </View>

          {(media.consentGranted || !!media.photoDataUrl || mediaBlocked) && (
            <Action
              title="Delete all personal media & withdraw consent"
              variant="danger"
              icon={<Trash2 size={16} color={G.danger} />}
              disabled={mediaBusy}
              onPress={() =>
                void updateMedia(
                  (bridge) => withdrawPersonalMediaConsentAndDelete(bridge),
                  "All personal media deleted and consent withdrawn.",
                  true,
                )
              }
            />
          )}

          {web && (
            <input
              hidden
              ref={fileInputRef}
              type="file"
              aria-label="Choose local reference photo"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files || []);
                event.currentTarget.value = "";
                void handleWebFiles(files);
              }}
            />
          )}

          {!!media.photoDataUrl && (
            <View
              style={{
                padding: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: G.line,
                backgroundColor: G.canvas,
                gap: 8,
              }}
            >
              <Text style={s.muted}>
                Local reference photo ({media.photoLabel || "Image"}) · No fit prediction or server upload
              </Text>
              <Image
                source={{ uri: media.photoDataUrl }}
                accessibilityLabel={media.photoLabel || "Local reference photo"}
                style={{ width: "100%", height: 220, borderRadius: 10 }}
                resizeMode="contain"
              />
            </View>
          )}

          {!!mediaStatus && (
            <Text accessibilityLiveRegion="polite" style={s.muted}>
              {mediaStatus}
            </Text>
          )}
        </View>
      )}

      <View style={s.panel}>
        <Text style={s.tag}>REGIONAL CONCEPT ILLUSTRATION</Text>
        <Text style={s.heading}>Regional outfits</Text>
        <Text style={s.muted}>
          Choose a city to explore local clothing. Optional AI illustrations show a fictional traveller. They
          use no camera or personal photo. Your choices above stay here.
        </Text>
        {city.trim().toLowerCase() !== garment.cityHub.toLowerCase() && (
          <View style={s.row}>
            <Action
              title={`Use ${garment.cityHub} (${garment.state})`}
              onPress={() => {
                onChangeCity(garment.cityHub);
                setOutfits([]);
                setConceptImageUrl(null);
                setConceptError(null);
              }}
            />
          </View>
        )}
        <TextInput
          accessibilityLabel="City for regional outfits"
          placeholder="City"
          value={city}
          onChangeText={(next) => {
            onChangeCity(next);
            setOutfits([]);
            setConceptError(null);
          }}
          style={s.input}
        />
        <View style={s.row}>
          <Action
            title="Browse outfits by city"
            variant="primary"
            disabled={!city.trim()}
            onPress={() =>
              router.push({ pathname: "/place-hub", params: { city: city.trim(), tab: "wear" } })
            }
          />
          <Action
            title={conceptBusy ? "Loading concept…" : "Preview fictional concept here"}
            disabled={!city.trim() || conceptBusy}
            onPress={() => {
              onChangeMode("concept");
              void loadAndPreviewConcept();
            }}
          />
        </View>

        {activeMode === "concept" && (
          <View style={{ gap: 10, paddingTop: 4 }}>
            <View style={s.row}>
              {(["anyone", "women", "men"] as const).map((option) => {
                const selected = gender === option;
                return (
                  <Pressable
                    key={option}
                    accessibilityLabel={`Traveller presentation ${option}`}
                    accessibilityState={{ selected }}
                    disabled={conceptBusy}
                    onPress={() => {
                      setGender(option);
                      setConceptImageUrl(null);
                    }}
                    style={{
                      minHeight: 44,
                      paddingHorizontal: 12,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: selected ? G.action : G.edge,
                      backgroundColor: selected ? G.subtle : G.surface,
                      justifyContent: "center",
                    }}
                  >
                    <Text style={[typeStyles.action, { fontSize: 13, color: G.text }]}>{option}</Text>
                  </Pressable>
                );
              })}
            </View>
            {outfits.length > 0 && (
              <View style={s.row}>
                {outfits.map((outfit) => {
                  const selected = selectedOutfitId === outfit.id;
                  return (
                    <PressableScale
                      key={outfit.id}
                      disabled={conceptBusy}
                      onPress={() => void loadAndPreviewConcept(outfit.id)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: selected ? G.action : G.line,
                        backgroundColor: selected ? G.subtle : G.canvas,
                      }}
                    >
                      <Text style={[typeStyles.action, { fontSize: 13, color: G.text }]}>
                        {outfit.name}
                      </Text>
                      <Text style={s.muted}>{outfit.region}</Text>
                    </PressableScale>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {conceptBusy && <ActivityIndicator color={G.action} style={{ marginTop: 8 }} />}
        {!!conceptError && (
          <Text accessibilityRole="alert" style={[s.muted, { color: G.danger }]}>
            {conceptError}
          </Text>
        )}
        {!!conceptImageUrl && (
          <View style={{ gap: 8 }}>
            <Text style={s.muted}>{conceptDisclosure}</Text>
            <Image
              source={{ uri: conceptImageUrl }}
              accessibilityLabel="Optional external AI illustration of a fictional traveller"
              style={{ width: "100%", aspectRatio: 3 / 4, borderRadius: 12 }}
              resizeMode="cover"
              onError={() => {
                setConceptImageUrl(null);
                setConceptError(
                  "The external illustration could not load. Textile stories and vector previews remain available.",
                );
              }}
            />
          </View>
        )}
      </View>
    </View>
  );
}
