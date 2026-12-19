import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { HelpCircle, Sparkles } from "lucide-react-native";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import {
  HERITAGE_TRIVIA,
  MONUMENT_QUIZ_ITEMS,
  type ExplainedTrivia,
} from "../../constants/historyEnrichment";
import { typeStyles } from "../../constants/typography";

export function MonumentQuiz() {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [showClueTwo, setShowClueTwo] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);

  const q = MONUMENT_QUIZ_ITEMS[questionIndex];
  const isCorrect = picked === q.answer;

  const choose = (option: string) => {
    if (picked !== null) return;
    setPicked(option);
    setAnsweredCount((c) => c + 1);
    if (option === q.answer) setScore((prev) => prev + 1);
  };

  const next = () => {
    setQuestionIndex((i) => (i + 1) % MONUMENT_QUIZ_ITEMS.length);
    setPicked(null);
    setShowClueTwo(false);
    setImageFailed(false);
  };

  return (
    <View style={styles.card}>
      <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
        <View style={[s.row, { alignItems: "center", gap: 8 }]}>
          <HelpCircle color={G.action} size={20} />
          <Text accessibilityRole="header" style={s.heading}>
            Guess the monument
          </Text>
        </View>
        <Text style={s.secondary}>
          {questionIndex + 1} / {MONUMENT_QUIZ_ITEMS.length} · Score {score}/{answeredCount}
        </Text>
      </View>

      {!imageFailed ? (
        <View style={styles.photoBox}>
          <Image
            source={q.image}
            onError={() => setImageFailed(true)}
            resizeMode="cover"
            style={{ width: "100%", height: "100%" }}
            accessibilityLabel={`Mystery monument clue photograph (${q.stateName})`}
          />
        </View>
      ) : (
        <View style={styles.photoFallback}>
          <Text style={s.secondary}>Photograph unavailable — use the architectural clues below.</Text>
        </View>
      )}
      <Text style={s.secondary}>
        Photo: {q.photoCredit} · {q.photoLicense} · {q.stateName}
      </Text>

      <Text style={s.body}>Clue 1: {q.cluePrimary}</Text>
      {showClueTwo ? (
        <Text style={s.body}>Clue 2: {q.clueSecondary}</Text>
      ) : (
        picked === null && (
          <Action title="Reveal second clue" onPress={() => setShowClueTwo(true)} />
        )
      )}

      <View style={styles.optionsGrid}>
        {q.options.map((option) => {
          const selected = picked === option;
          const right = picked !== null && option === q.answer;
          const wrong = selected && option !== q.answer;
          return (
            <PressableScale
              key={option}
              accessibilityRole="button"
              accessibilityLabel={`Answer: ${option}`}
              accessibilityState={{ selected, disabled: picked !== null }}
              disabled={picked !== null}
              onPress={() => choose(option)}
              style={[
                styles.optionBtn,
                right && styles.optionCorrect,
                wrong && styles.optionWrong,
              ]}
            >
              <Text
                style={[
                  styles.optionText,
                  (right || wrong) && { color: G.inverse },
                ]}
              >
                {option}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      {picked !== null && (
        <View style={styles.feedbackBox} accessibilityLiveRegion="polite">
          <Text style={[styles.verdict, { color: isCorrect ? G.success : G.emphasis }]}>
            {isCorrect ? `Correct — ${q.placeName}` : `Answer: ${q.placeName}`}
          </Text>
          <Text style={s.body}>{q.explanation}</Text>
          <Text style={s.secondary}>Source: {q.source}</Text>
          <View style={s.row}>
            <Action
              title={`Open ${q.placeName}`}
              onPress={() => router.push(`/destination/${q.placeId}`)}
            />
            <Action variant="primary" title="Next monument" onPress={next} />
          </View>
        </View>
      )}
    </View>
  );
}

export function ExplainedTriviaSection({
  items = HERITAGE_TRIVIA,
  title = "Explained trivia",
}: {
  items?: ExplainedTrivia[];
  title?: string;
}) {
  const [openIds, setOpenIds] = useState<string[]>([items[0]?.id ?? ""]);
  const toggle = (id: string) =>
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <View style={styles.card}>
      <View style={[s.row, { alignItems: "center", gap: 8 }]}>
        <Sparkles color={G.emphasis} size={20} />
        <Text accessibilityRole="header" style={s.heading}>
          {title}
        </Text>
      </View>
      {items.map((item) => {
        const expanded = openIds.includes(item.id);
        return (
          <View key={item.id} style={styles.triviaCard}>
            <Text style={styles.topic}>{item.topic}</Text>
            <Text style={styles.question}>{item.question}</Text>
            <Text style={styles.verdict}>Summary: {item.verdict}</Text>
            <Action
              title={expanded ? "Hide explanation" : "Read explanation"}
              onPress={() => toggle(item.id)}
            />
            {expanded && (
              <View style={{ gap: 6 }}>
                <Text style={s.body}>{item.explanation}</Text>
                <Text style={s.secondary}>Source: {item.source}</Text>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: G.surface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: G.line,
  },
  photoBox: {
    width: "100%",
    aspectRatio: 16 / 10,
    maxHeight: 280,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: G.subtle,
  },
  photoFallback: {
    backgroundColor: G.subtle,
    borderRadius: 14,
    padding: 14,
  },
  optionsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  optionBtn: {
    flexGrow: 1,
    flexBasis: 140,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
  optionCorrect: { backgroundColor: G.success, borderColor: G.success },
  optionWrong: { backgroundColor: G.danger, borderColor: G.danger },
  optionText: { ...typeStyles.action, color: G.action, textAlign: "center" },
  feedbackBox: {
    backgroundColor: G.canvas,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  verdict: { ...typeStyles.body, fontWeight: "700", color: G.action },
  triviaCard: {
    backgroundColor: G.canvas,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  topic: {
    ...typeStyles.secondary,
    color: G.emphasis,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  question: { ...typeStyles.body, fontWeight: "700", color: G.text },
});
