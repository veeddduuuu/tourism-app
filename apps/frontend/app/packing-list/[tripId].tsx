import LocalizedTravelText from "../../components/language/LocalizedTravelText";
import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { Pressable, TextInput } from '../../components/common/EditorialControls';
import Text from '../../components/common/ReadableText';
import { DeskButton, PlanningDesk, desk } from '../../components/trip/PlanningDesk';
import { usePackingList } from '../../hooks/usePackingList';
import { GUIDE as G } from '../../constants/colors';
import ProgressBar from '../../components/passport/ProgressBar';

export default function PackingListScreen() {
  const { t } = useAppLanguage();
  const { tripId } = useLocalSearchParams<{ tripId: string }>();
  const { list, loading, error, fetchList, mutate, saving, isSignedIn } = usePackingList(tripId ?? null);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const packed = list?.items.filter((item) => item.checked).length ?? 0;

  async function addItem() {
    const cleanName = name.trim();
    const cleanQty = quantity.trim() || '1';
    if (!cleanName) return;
    const ok = await mutate({ action: 'add', name: cleanName, quantity: cleanQty });
    if (ok) {
      setName('');
      setQuantity('1');
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Potli packing list' }} />
      <PlanningDesk
        title={t("screenPreparationPacking")}
        heading={list?.title ?? 'Potli packing list'}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/trips'))}
      >
        {!isSignedIn && !loading ? (
          <View style={desk.surface}>
            <Text style={desk.text}>{t("screenSignInToLoadYourPrivatePotli")}</Text>
            <DeskButton
              title={t("signIn")}
              onPress={() => router.push({ pathname: '/login', params: { next: `/packing-list/${tripId}` } })}
            />
          </View>
        ) : null}

        {loading ? (
          <View style={desk.surface} accessibilityLiveRegion="polite">
            <ActivityIndicator color={G.action} />
            <Text style={desk.text}>{t("screenLoadingYourPackingList")}</Text>
          </View>
        ) : null}

        {error ? (
          <View style={desk.surface} accessibilityRole="alert">
            <Text style={styles.error}>{error}</Text>
            <DeskButton quiet title={t("screenReloadChecklist")} onPress={fetchList} />
          </View>
        ) : null}

        {list ? (
          <>
            <View style={desk.surface}>
              {!!list.summary && <LocalizedTravelText text={list.summary} style={desk.text} />}
              <Text style={desk.note}>
                {t("screenBuiltFromYourTripItineraryCulturalContext")}</Text>
              {list.warnings.map((warning, index) => (
                <Text key={index} style={styles.warning}>
                  {warning}
                </Text>
              ))}
              <View
                style={styles.progress}
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: list.items.length || 1, now: packed }}
              >
                <Text accessibilityLiveRegion="polite" style={desk.label}>
                  {packed} of {list.items.length} packed{saving ? t("screenSaving") : ''}
                </Text>
                <ProgressBar current={packed} target={list.items.length} color={G.action} />
              </View>
              {tripId ? (
                <DeskButton
                  quiet
                  title={t("screenOpenItineraryBriefing")}
                  onPress={() => router.push({ pathname: '/itinerary', params: { id: tripId } })}
                />
              ) : null}
            </View>

            <View style={desk.surface}>
              <Text accessibilityRole="header" style={styles.subtitle}>
                {t("screenChecklistItems")}</Text>
              {list.items.map((item) => (
                <View key={item.id} style={styles.item}>
                  <View style={styles.itemRow}>
                    <Pressable
                      {...(Platform.OS === 'web'
                        ? {
                            onKeyDown: (event: { key: string; repeat: boolean; preventDefault: () => void }) => {
                              // RN Web handles Space for buttons but not role=checkbox.
                              if (event.key === ' ') {
                                event.preventDefault();
                                if (!event.repeat && !saving && !loading) {
                                  void mutate({ action: 'check', itemId: item.id, checked: !item.checked });
                                }
                              }
                            },
                          }
                        : {})}
                      accessibilityRole="checkbox"
                      aria-checked={Boolean(item.checked)}
                      accessibilityLabel={`${item.name}, ${item.quantity}`}
                      accessibilityState={{ checked: Boolean(item.checked), disabled: saving || loading }}
                      disabled={saving || loading}
                      onPress={() => void mutate({ action: 'check', itemId: item.id, checked: !item.checked })}
                      style={styles.check}
                    >
                      <Text style={desk.text}>
                        {item.checked ? '☑' : '☐'} {item.name} · {item.quantity}
                      </Text>
                      <Text style={desk.note}>
                        {[
                          item.category,
                          item.essential ? 'Essential' : null,
                          item.weatherLinked ? 'Weather-linked' : null,
                          item.custom ? 'Custom' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </Pressable>
                    {item.custom ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${item.name}`}
                        disabled={saving || loading}
                        onPress={() => void mutate({ action: 'remove', itemId: item.id })}
                        style={styles.removeBtn}
                      >
                        <Trash2 size={18} color={G.danger} />
                      </Pressable>
                    ) : null}
                  </View>
                  {item.reason ? <LocalizedTravelText text={item.reason} style={desk.note} /> : null}
                </View>
              ))}
            </View>

            <View style={desk.surface}>
              <Text accessibilityRole="header" style={styles.subtitle}>
                {t("screenAddYourOwnItem")}</Text>
              <TextInput
                accessibilityLabel={t("screenCustomPackingItem")}
                placeholder={t("screenItemName")}
                maxLength={120}
                value={name}
                onChangeText={setName}
                style={desk.input}
              />
              <TextInput
                accessibilityLabel={t("screenPackingQuantity")}
                maxLength={40}
                value={quantity}
                onChangeText={setQuantity}
                style={desk.input}
              />
              <DeskButton
                title={saving ? t("saving") : t("screenAddItem")}
                disabled={saving || loading || !name.trim() || !quantity.trim()}
                onPress={() => void addItem()}
              />
            </View>

            {list.tips.length > 0 ? (
              <View style={desk.surface}>
                <Text accessibilityRole="header" style={styles.subtitle}>
                  {t("screenPreparationNotes")}</Text>
                {list.tips.map((tip, index) => (
                  <Text key={index} style={desk.text}>
                    • {tip}
                  </Text>
                ))}
              </View>
            ) : null}
          </>
        ) : null}
      </PlanningDesk>
    </>
  );
}

const styles = StyleSheet.create({
  subtitle: { ...desk.label, fontSize: 18, lineHeight: 24 },
  warning: {
    ...desk.note,
    color: G.warning,
    backgroundColor: '#FAEDD5',
    padding: 10,
    borderRadius: 10,
  },
  item: { borderBottomWidth: 1, borderColor: G.line, paddingVertical: 8, gap: 4 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  check: { flex: 1, minHeight: 48, justifyContent: 'center', gap: 2 },
  removeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: G.canvas,
    borderWidth: 1,
    borderColor: G.edge,
  },
  error: { ...desk.text, color: G.danger },
  progress: { backgroundColor: G.subtle, padding: 12, borderRadius: 12, gap: 8 },
});
