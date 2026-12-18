import { router } from "expo-router";
import { BookmarkCheck, RotateCcw, Trash2 } from "lucide-react-native";
import { StyleSheet, View } from "react-native";
import { GUIDE as G } from "../../constants/colors";
import type { CookbookEntry, CookbookState } from "../../lib/cookbook";
import { formatDishTiming } from "../../lib/foodDiscovery";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { styles as culture } from "../discovery/CultureControls";

interface Props {
  cookbook: CookbookState;
  busy: boolean;
  error: string | null;
  onRemove: (id: string) => void;
  onRestore: (id: string) => void;
  onDismissRemoved: (id: string) => void;
  onRetry: () => void;
}

function recordBadge(recordKind: CookbookEntry["recordKind"]): string {
  if (recordKind === "recipe") return "Full recipe";
  if (recordKind === "dish") return "Dish guide · No recipe yet";
  return "Saved dish";
}

export default function CookbookShelf({
  cookbook,
  busy,
  error,
  onRemove,
  onRestore,
  onDismissRemoved,
  onRetry,
}: Props) {
  return (
    <View style={s.group}>
      <Text accessibilityRole="header" style={s.heading}>
        Personal cookbook ({cookbook.saved.length})
      </Text>
      <Text style={s.secondary}>
        Saved on this device. Remove a dish anytime or restore it from your recent removals below.
      </Text>

      {error ? (
        <View style={culture.card}>
          <Text accessibilityRole="alert" style={[s.body, { color: G.danger }]}>
            {error}
          </Text>
          <Action title="Retry cookbook" onPress={onRetry} />
        </View>
      ) : null}

      {!cookbook.saved.length ? (
        <View style={culture.card}>
          <Text style={s.body}>
            Your cookbook is empty. Open any dish or tap Save to cookbook to keep recipes and regional favourites handy here.
          </Text>
        </View>
      ) : (
        cookbook.saved.map((entry) => {
          const timing = formatDishTiming(entry.prepTime, entry.difficulty);
          const meta = [entry.stateName, entry.category, timing.hasTiming ? timing.prepLabel : null]
            .filter(Boolean)
            .join(" · ");
          return (
            <View key={entry.id} style={culture.card}>
              <View style={styles.headerRow}>
                <BookmarkCheck color={G.action} size={18} />
                <Text style={styles.badge}>{recordBadge(entry.recordKind)}</Text>
              </View>
              <Text style={s.heading}>{entry.name}</Text>
              {meta ? <Text style={s.secondary}>{meta}</Text> : null}
              <View style={s.row}>
                <Action
                  title="Open dish"
                  variant="primary"
                  onPress={() => router.push(`/food/${entry.id}`)}
                />
                <Action
                  title="Remove"
                  disabled={busy}
                  onPress={() => onRemove(entry.id)}
                />
              </View>
            </View>
          );
        })
      )}

      {cookbook.removed.length > 0 ? (
        <View style={s.group}>
          <Text accessibilityRole="header" style={s.heading}>
            Recently removed ({cookbook.removed.length})
          </Text>
          <Text style={s.secondary}>Restore a removed dish to put it back in your cookbook.</Text>
          {cookbook.removed.map((entry) => (
            <View key={entry.id} style={[culture.card, styles.removedCard]}>
              <Text style={s.body}>{entry.name}</Text>
              {entry.stateName ? <Text style={s.secondary}>{entry.stateName}</Text> : null}
              <View style={s.row}>
                <PressableScale
                  style={styles.restoreBtn}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={`Restore ${entry.name} to cookbook`}
                  onPress={() => onRestore(entry.id)}
                >
                  <RotateCcw color={G.inverse} size={16} />
                  <Text style={styles.restoreText}>Restore</Text>
                </PressableScale>
                <PressableScale
                  style={styles.dismissBtn}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={`Dismiss ${entry.name} from removed list`}
                  onPress={() => onDismissRemoved(entry.id)}
                >
                  <Trash2 color={G.secondary} size={16} />
                  <Text style={styles.dismissText}>Dismiss</Text>
                </PressableScale>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  badge: { color: G.action, fontSize: 13, fontWeight: "700" },
  removedCard: { borderWidth: 1, borderColor: G.line, backgroundColor: G.canvas },
  restoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: G.action,
  },
  restoreText: { color: G.inverse, fontWeight: "700" },
  dismissBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.surface,
  },
  dismissText: { color: G.secondary, fontWeight: "600" },
});
