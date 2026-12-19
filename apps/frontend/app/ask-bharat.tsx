import { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Linking,
  StyleSheet,
  View,
  type ScrollView,
  type TextInput as Input,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { AskBharatSuggestion } from "@aaroh/shared";
import { Pressable, TextInput } from "../components/common/EditorialControls";
import JourneyScreen, {
  Action,
  guideStyles as s,
} from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import TranslateAction from "../components/common/TranslateAction";
import { GUIDE as G } from "../constants/colors";
import { FONT_FAMILY } from "../constants/typography";
import {
  buildPlaceChatHistory,
  categoryLabel,
  classifyRequestError,
  formatContextSummary,
  placeChatPrompts,
  provenanceBadge,
  type AskBharatMode,
  type ConversationTurn,
  type TurnContext,
} from "../lib/askBharat";
import {
  askBharat,
  getAskBharatSuggestions,
} from "../services/endpoints/askBharat";
import { sendPlaceChat } from "../services/endpoints/placeHub";

const QUICK_CITIES = ["Jaipur", "Pune"] as const;

const FALLBACK_SUGGESTIONS: AskBharatSuggestion[] = [
  {
    question: "Why does Teej matter in Jaipur?",
    city: "Jaipur",
    place: "Teej",
    category: "local_customs",
  },
  {
    question: "What is Kalbelia?",
    city: "Jaipur",
    place: "Kalbelia",
    category: "local_customs",
  },
  {
    question: "When was Teej in Jaipur in 2026?",
    city: "Jaipur",
    place: "Teej",
    category: "festival_dates",
  },
  {
    question: "What is the history of Shaniwar Wada in Pune?",
    city: "Pune",
    place: "Shaniwar Wada",
    category: "historical_context",
  },
  {
    question: "Why does Ganeshotsav matter in Pune?",
    city: "Pune",
    place: "Ganeshotsav",
    category: "local_customs",
  },
  {
    question: "What is Misal Pav in Pune?",
    city: "Pune",
    place: "Misal Pav",
    category: "food",
  },
];

function badgeColors(tone: ReturnType<typeof provenanceBadge>["tone"]) {
  switch (tone) {
    case "reviewed":
      return { bg: G.subtle, text: G.action, border: G.action };
    case "conflict":
      return { bg: "#FEF3E2", text: G.warning, border: G.warning };
    case "ai":
      return { bg: "#FBECE6", text: G.emphasis, border: G.emphasis };
    case "error":
      return { bg: "#FDECEC", text: G.danger, border: G.danger };
    default:
      return { bg: "#EEF1EF", text: G.secondary, border: G.edge };
  }
}

export default function AskBharatScreen() {
  const params = useLocalSearchParams<{
    city?: string;
    place?: string;
    date?: string;
    question?: string;
    mode?: string;
  }>();

  const initialCity = params.city?.trim() || "Jaipur";
  const [mode, setMode] = useState<AskBharatMode>(
    params.mode === "ai" ? "ai" : "reviewed"
  );
  const [city, setCity] = useState(initialCity);
  const [place, setPlace] = useState(params.place?.trim() || "");
  const [date, setDate] = useState(params.date?.trim() || "");
  const [showContext, setShowContext] = useState(
    Boolean(params.place?.trim() || params.date?.trim())
  );
  const [question, setQuestion] = useState(
    params.question?.trim() ||
      (initialCity.toLowerCase() === "pune"
        ? "What is the history of Shaniwar Wada in Pune?"
        : "Why does Teej matter in Jaipur?")
  );
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [suggestions, setSuggestions] = useState<AskBharatSuggestion[]>([]);
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);
  const [busy, setBusy] = useState(false);
  const [linkError, setLinkError] = useState("");

  const sending = useRef(false);
  const nextTurnId = useRef(1);
  const scroll = useRef<ScrollView>(null);
  const field = useRef<Input>(null);

  useEffect(() => {
    const controller = new AbortController();
    getAskBharatSuggestions(city.trim() || undefined, controller.signal)
      .then((res) => setSuggestions(res.suggestions))
      .catch(() => {
        const lower = city.trim().toLowerCase();
        const filtered = FALLBACK_SUGGESTIONS.filter(
          (item) => item.city.toLowerCase() === lower
        );
        setSuggestions(filtered.length ? filtered : FALLBACK_SUGGESTIONS);
      });
    return () => controller.abort();
  }, [city]);

  const activeSuggestions =
    mode === "ai"
      ? placeChatPrompts(city, showContext ? place : undefined)
      : suggestions.length
      ? suggestions
      : FALLBACK_SUGGESTIONS;

  function selectCity(nextCity: string) {
    setCity(nextCity);
    setPlace("");
    setShowAllSuggestions(false);
  }

  async function submitQuestion(opts?: {
    overrideQuestion?: string;
    overrideMode?: AskBharatMode;
    overrideContext?: TurnContext;
    retryTurnId?: string;
  }) {
    const q = (opts?.overrideQuestion ?? question).trim();
    const targetMode = opts?.overrideMode ?? mode;
    const ctx: TurnContext = opts?.overrideContext ?? {
      city: city.trim(),
      ...(showContext && place.trim() ? { place: place.trim() } : {}),
      ...(showContext && date.trim() ? { date: date.trim() } : {}),
    };

    if (sending.current || !q || !ctx.city) return;
    Keyboard.dismiss();
    sending.current = true;
    setBusy(true);
    setLinkError("");

    const turnId = opts?.retryTurnId ?? `turn-${nextTurnId.current++}`;

    try {
      if (targetMode === "reviewed") {
        const answer = await askBharat({
          question: q,
          city: ctx.city,
          ...(ctx.place ? { place: ctx.place } : {}),
          ...(ctx.date ? { date: ctx.date } : {}),
          language: "en",
        });
        const completed: ConversationTurn = {
          id: turnId,
          question: q,
          context: ctx,
          mode: "reviewed",
          status: answer.status,
          reviewed: answer,
        };
        setTurns((prev) =>
          opts?.retryTurnId
            ? prev.map((t) => (t.id === turnId ? completed : t))
            : [...prev, completed]
        );
        if (!opts?.overrideQuestion && !opts?.retryTurnId) {
          setQuestion("");
        }
      } else {
        const history = buildPlaceChatHistory(turns, ctx.city, q);
        const res = await sendPlaceChat({
          city: ctx.city,
          ...(ctx.place ? { place: ctx.place } : {}),
          ...(ctx.date ? { date: ctx.date } : {}),
          messages: history,
        });
        if (!res.reply?.trim()) {
          throw new Error("Empty reply");
        }
        const completed: ConversationTurn = {
          id: turnId,
          question: q,
          context: ctx,
          mode: "ai",
          status: "ai_reply",
          aiReply: { text: res.reply.trim(), sources: res.sources },
        };
        setTurns((prev) =>
          opts?.retryTurnId
            ? prev.map((t) => (t.id === turnId ? completed : t))
            : [...prev, completed]
        );
        if (!opts?.overrideQuestion && !opts?.retryTurnId) {
          setQuestion("");
        }
      }
    } catch (err) {
      const classified = classifyRequestError(err);
      const failedTurn: ConversationTurn = {
        id: turnId,
        question: q,
        context: ctx,
        mode: targetMode,
        status: "error",
        errorKind: classified.kind,
        errorMessage: classified.message,
      };
      setTurns((prev) =>
        opts?.retryTurnId
          ? prev.map((t) => (t.id === turnId ? failedTurn : t))
          : [...prev, failedTurn]
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <JourneyScreen
      light
      title="Ask Bharat"
      scrollRef={scroll}
      intro="Explore reviewed regional sources for Jaipur and Pune, or ask Sthanik Gyaan (AI guide) about any city, place, and visit date."
    >
      {/* Mode selector */}
      <View style={styles.modeRow} accessibilityRole="tablist">
        {(
          [
            { key: "reviewed", label: "Reviewed sources" },
            { key: "ai", label: "Sthanik Gyaan (AI)" },
          ] as const
        ).map((item) => {
          const active = mode === item.key;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              aria-selected={active}
              disabled={busy}
              onPress={() => setMode(item.key)}
              style={[
                styles.modeChip,
                active && {
                  backgroundColor: item.key === "ai" ? G.emphasis : G.action,
                  borderColor: item.key === "ai" ? G.emphasis : G.action,
                },
              ]}
            >
              <Text
                style={[styles.modeChipText, active && { color: G.inverse }]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={s.secondary}>
        {mode === "reviewed"
          ? "Reviewed sources answer only from verified cultural records with citations and clearly state when sources disagree or do not cover a topic."
          : "Sthanik Gyaan uses AI grounded in catalog facts for your city, place, and visit date. Always verify hours, tickets, and live schedules locally."}
      </Text>

      {/* Context controls */}
      <View style={styles.panel}>
        <View style={styles.quickCityRow}>
          <Text style={styles.label}>Reviewed localities</Text>
          <View style={s.row}>
            {QUICK_CITIES.map((locality) => {
              const selected =
                city.trim().toLowerCase() === locality.toLowerCase();
              return (
                <Pressable
                  key={locality}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  disabled={busy}
                  onPress={() => selectCity(locality)}
                  style={[
                    styles.cityPill,
                    selected && {
                      backgroundColor: G.subtle,
                      borderColor: G.action,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.cityPillText,
                      selected && { color: G.action },
                    ]}
                  >
                    {locality}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={s.group}>
          <Text style={styles.label}>City or region</Text>
          <TextInput
            accessibilityLabel="Current city or region"
            value={city}
            maxLength={100}
            editable={!busy}
            onChangeText={(v) => setCity(v)}
            style={styles.input}
            placeholder="e.g. Jaipur, Pune, Delhi"
          />
        </View>

        <Action
          title={
            showContext
              ? "Hide place and date context"
              : "Add place or visit date (optional)"
          }
          disabled={busy}
          onPress={() => setShowContext((v) => !v)}
        />

        {showContext && (
          <View style={s.group}>
            <Text style={styles.label}>Place or tradition</Text>
            <TextInput
              accessibilityLabel="Current place or tradition (optional)"
              value={place}
              maxLength={120}
              editable={!busy}
              onChangeText={setPlace}
              style={styles.input}
              placeholder="e.g. Shaniwar Wada, Teej, Hawa Mahal"
            />
            <Text style={styles.label}>Visit date (optional)</Text>
            <TextInput
              accessibilityLabel="Visit date (optional)"
              value={date}
              maxLength={32}
              editable={!busy}
              onChangeText={setDate}
              style={styles.input}
              placeholder="YYYY-MM-DD"
            />
          </View>
        )}

        <View style={s.group}>
          <Text style={styles.label}>Your question</Text>
          <TextInput
            ref={field}
            accessibilityLabel="Cultural question"
            value={question}
            editable={!busy}
            onChangeText={setQuestion}
            multiline
            maxLength={600}
            style={[
              styles.input,
              { minHeight: 84, textAlignVertical: "top" },
            ]}
            placeholder={
              mode === "reviewed"
                ? "Ask about local customs, history, food, or traditions"
                : `Ask Sthanik Gyaan about ${place.trim() || city.trim() || "this place"}`
            }
          />
          <View style={s.row}>
            <Action
              title={mode === "reviewed" ? "Ask reviewed sources" : "Ask Sthanik Gyaan"}
              variant="primary"
              loading={busy}
              disabled={!question.trim() || !city.trim()}
              onPress={() => void submitQuestion()}
            />
            {turns.length > 0 && (
              <Action
                title="New conversation"
                disabled={busy}
                onPress={() => {
                  setTurns([]);
                  setLinkError("");
                }}
              />
            )}
          </View>
        </View>
      </View>

      {/* Conversation thread */}
      {turns.length > 0 && (
        <View
          accessibilityLiveRegion="polite"
          style={s.group}
          onLayout={(event) => {
            const y = event.nativeEvent.layout.y;
            requestAnimationFrame(() =>
              scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: false })
            );
          }}
        >
          <Text accessibilityRole="header" style={s.heading}>
            Conversation
          </Text>

          {turns.map((turn) => {
            const badge = provenanceBadge(turn);
            const colors = badgeColors(badge.tone);
            const answer = turn.reviewed;

            return (
              <View key={turn.id} style={styles.turnCard}>
                {/* Provenance + Category header */}
                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: colors.bg, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: colors.text }]}>
                      {badge.label}
                    </Text>
                  </View>
                  {answer?.category && (
                    <View style={styles.categoryChip}>
                      <Text style={styles.categoryText}>
                        {categoryLabel(answer.category)}
                      </Text>
                    </View>
                  )}
                </View>

                <Text style={styles.questionText}>{turn.question}</Text>
                <Text style={s.secondary}>
                  {formatContextSummary(turn.context)}
                </Text>

                {/* Error / Timeout state */}
                {turn.status === "error" && (
                  <View style={s.group}>
                    <Text accessibilityRole="alert" style={s.body}>
                      {turn.errorMessage}
                    </Text>
                    <Action
                      title="Try again"
                      disabled={busy}
                      onPress={() =>
                        void submitQuestion({
                          overrideQuestion: turn.question,
                          overrideMode: turn.mode,
                          overrideContext: turn.context,
                          retryTurnId: turn.id,
                        })
                      }
                    />
                  </View>
                )}

                {/* AI reply state */}
                {turn.status === "ai_reply" && turn.aiReply && (
                  <View style={s.group}>
                    <Text style={styles.aiDisclaimer}>
                      AI-generated explanation · Verify opening hours, ticket prices, and live schedules with the venue.
                    </Text>
                    <Text selectable style={s.body}>
                      {turn.aiReply.text}
                    </Text>
                    {!!turn.aiReply.sources?.length && (
                      <Text style={s.secondary}>
                        Catalog context used: {turn.aiReply.sources.length} local record
                        {turn.aiReply.sources.length === 1 ? "" : "s"}.
                      </Text>
                    )}
                    <TranslateAction text={turn.aiReply.text} />
                  </View>
                )}

                {/* Reviewed / Conflict / Unsupported states */}
                {answer && (
                  <View style={s.group}>
                    {answer.status === "conflict" && (
                      <Text style={[s.body, { color: G.warning }]}>
                        {answer.message}
                      </Text>
                    )}

                    {!answer.facts.length && (
                      <View style={s.group}>
                        <Text style={s.body}>{answer.message}</Text>
                        {answer.status === "unknown" && (
                          <Action
                            title="Ask Sthanik Gyaan (AI guide) instead"
                            disabled={busy}
                            onPress={() => {
                              setMode("ai");
                              void submitQuestion({
                                overrideQuestion: turn.question,
                                overrideMode: "ai",
                                overrideContext: turn.context,
                              });
                            }}
                          />
                        )}
                      </View>
                    )}

                    {!!answer.facts.length && (
                      <View style={s.group}>
                        <Text style={styles.subHeading}>What the sources say</Text>
                        {answer.facts.map((fact, idx) => (
                          <View key={idx} style={s.group}>
                            <Text selectable style={s.body}>
                              {fact.text}
                            </Text>
                            {answer.citations
                              .filter(
                                (source) =>
                                  fact.citationIds.includes(source.id) &&
                                  !answer.facts
                                    .slice(idx + 1)
                                    .some((other) =>
                                      other.citationIds.includes(source.id)
                                    )
                              )
                              .map((source) => (
                                <View key={source.id} style={styles.citationBox}>
                                  <Action
                                    title={`${source.publisher} · ${source.section} ↗`}
                                    onPress={() => {
                                      setLinkError("");
                                      void Linking.openURL(source.url).catch(
                                        () => setLinkError(`${turn.id}:${source.id}`)
                                      );
                                    }}
                                  />
                                  <Text style={s.secondary}>
                                    {source.title} · Reviewed {source.reviewedAt}
                                  </Text>
                                  {!!source.accessNote && (
                                    <Text style={s.secondary}>
                                      {source.accessNote}
                                    </Text>
                                  )}
                                  {linkError === `${turn.id}:${source.id}` && (
                                    <Text selectable style={s.body}>
                                      Couldn’t open the source. Copy this address to your browser: {source.url}
                                    </Text>
                                  )}
                                </View>
                              ))}
                          </View>
                        ))}
                      </View>
                    )}

                    {!!answer.explanation && (
                      <View style={styles.interpretationBox}>
                        <Text style={styles.subHeading}>
                          Editorial interpretation
                        </Text>
                        <Text style={s.body}>{answer.explanation}</Text>
                      </View>
                    )}

                    {!!answer.tips?.length && (
                      <View style={s.group}>
                        <Text style={styles.subHeading}>Practical tips</Text>
                        {answer.tips.map((tip, idx) => (
                          <Text key={idx} style={s.body}>
                            • {tip}
                          </Text>
                        ))}
                      </View>
                    )}

                    {!!answer.followUps?.length && (
                      <View style={s.group}>
                        <Text style={styles.subHeading}>Follow-up questions</Text>
                        <View style={s.row}>
                          {answer.followUps.map((followUp) => (
                            <Action
                              key={followUp}
                              title={followUp}
                              disabled={busy}
                              onPress={() =>
                                void submitQuestion({
                                  overrideQuestion: followUp,
                                  overrideMode: "reviewed",
                                  overrideContext: turn.context,
                                })
                              }
                            />
                          ))}
                        </View>
                      </View>
                    )}

                    {!!answer.facts.length && (
                      <TranslateAction
                        text={[
                          answer.message,
                          ...answer.facts.map((fact) => fact.text),
                          answer.explanation,
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      />
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* Suggested questions */}
      <View style={s.group}>
        <Text accessibilityRole="header" style={s.heading}>
          {mode === "ai"
            ? `Suggested prompts for ${place.trim() || city.trim() || "your city"}`
            : `Suggested reviewed questions${city.trim() ? ` · ${city.trim()}` : ""}`}
        </Text>
        {(showAllSuggestions
          ? activeSuggestions
          : activeSuggestions.slice(0, 3)
        ).map((item) => (
          <View key={`${item.city}-${item.question}`} style={styles.suggestionRow}>
            <Text style={s.secondary}>
              {categoryLabel(item.category)} · {item.city}
            </Text>
            <Action
              title={item.question}
              disabled={busy}
              onPress={() => {
                setCity(item.city);
                if (item.place) {
                  setPlace(item.place);
                  setShowContext(true);
                }
                setQuestion(item.question);
                field.current?.focus();
              }}
            />
          </View>
        ))}
        {activeSuggestions.length > 3 && (
          <Action
            title={showAllSuggestions ? "Show fewer suggestions" : "More suggestions"}
            onPress={() => setShowAllSuggestions((v) => !v)}
          />
        )}
      </View>
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  modeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  modeChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: G.line,
    backgroundColor: G.surface,
    minHeight: 44,
    justifyContent: "center",
  },
  modeChipText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 14,
    color: G.text,
  },
  panel: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: G.surface,
    borderWidth: 1,
    borderColor: G.line,
    gap: 14,
  },
  quickCityRow: {
    gap: 8,
  },
  cityPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: G.line,
    backgroundColor: G.canvas,
    minHeight: 40,
    justifyContent: "center",
  },
  cityPillText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 14,
    color: G.text,
  },
  label: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 14,
    color: G.text,
  },
  input: {
    fontSize: 16,
    paddingVertical: 12,
    minHeight: 48,
  },
  turnCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: G.surface,
    borderWidth: 1,
    borderColor: G.line,
    gap: 10,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12,
  },
  categoryChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: G.canvas,
    borderWidth: 1,
    borderColor: G.line,
  },
  categoryText: {
    fontFamily: FONT_FAMILY.sans,
    fontSize: 12,
    color: G.secondary,
  },
  questionText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 17,
    lineHeight: 24,
    color: G.text,
  },
  subHeading: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 15,
    color: G.text,
  },
  citationBox: {
    gap: 4,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: G.action,
  },
  interpretationBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: G.canvas,
    gap: 6,
  },
  aiDisclaimer: {
    fontFamily: FONT_FAMILY.sans,
    fontSize: 13,
    lineHeight: 19,
    color: G.emphasis,
  },
  suggestionRow: {
    gap: 6,
  },
});
