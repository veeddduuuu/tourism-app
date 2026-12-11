import { editorialStyles } from "../../constants/editorialStyles";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { Bookmark, Trash2 } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import StatusMessage from "./StatusMessage";
import { describeApiError } from "./errors";
import COLORS from "../../constants/colors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppAuth } from "../../providers/authContext";
import {
  ApiError,
  deleteSavedPhrase,
  getSavedPhrases,
  type Paginated,
  type SavedPhrase,
} from "../../services/endpoints";

const PAGE_LIMIT = 50;

interface Props {
  /** Bump to reload after the screen saves a phrase. */
  refreshKey: number;
  /** Saved phrase currently shown in the result card, if any. */
  activeId: string | null;
  languageName: (code: string) => string;
  onSelect: (phrase: SavedPhrase) => void;
}

function goToSignIn() {
  router.push("/(auth)/login" as any);
}

/** The signed-in user's saved phrases; signed-out users get a sign-in prompt. */
export default function SavedPhrasesSection({
  refreshKey,
  activeId,
  languageName,
  onSelect,
}: Props) {
  const { isLoaded, isSignedIn } = useAppAuth();

  // Signed-out users never hit the endpoint (it is auth-only).
  const { data, loading, error, refetch } = useApiQuery<Paginated<SavedPhrase> | null>(
    (signal) =>
      isSignedIn ? getSavedPhrases({ limit: PAGE_LIMIT }, signal) : Promise.resolve(null),
    [isSignedIn, refreshKey]
  );

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<{ id: string; message: string } | null>(
    null
  );
  // Hidden right away on delete so the row doesn't linger until the refetch lands.
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(() => new Set());

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleDelete = async (phrase: SavedPhrase) => {
    if (deletingId) return;
    setDeletingId(phrase.id);
    setDeleteError(null);
    try {
      await deleteSavedPhrase(phrase.id);
      if (!mountedRef.current) return;
      setRemovedIds((prev) => new Set(prev).add(phrase.id));
      refetch();
    } catch (err) {
      if (!mountedRef.current) return;
      // 404: already gone (deleted elsewhere) — same outcome for the user.
      if (err instanceof ApiError && err.status === 404) {
        setRemovedIds((prev) => new Set(prev).add(phrase.id));
        refetch();
        return;
      }
      const info = describeApiError(err);
      if (info) setDeleteError({ id: phrase.id, message: info.message });
    } finally {
      if (mountedRef.current) setDeletingId(null);
    }
  };

  const items = (data?.items ?? []).filter((p) => !removedIds.has(p.id));
  const friendly = error ? describeApiError(error) : null;

  let body: React.ReactNode;
  if (!isLoaded) {
    body = <StatusMessage tone="loading" message="Checking your account…" />;
  } else if (!isSignedIn) {
    body = (
      <View style={styles.signIn}>
        <Bookmark color={COLORS.accent} size={22} />
        <Text style={styles.signInText}>
          Sign in to save translations and find them again on any device.
        </Text>
        <PressableScale
          style={styles.cta}
          onPress={goToSignIn}
          accessibilityRole="button"
          accessibilityLabel="Sign in"
          accessibilityHint="Opens the sign-in screen"
        >
          <Text style={styles.ctaText}>Sign in</Text>
        </PressableScale>
      </View>
    );
  } else if (loading && !data) {
    body = <StatusMessage tone="loading" message="Loading saved phrases…" />;
  } else if (friendly) {
    body = (
      <StatusMessage
        tone="error"
        message={friendly.message}
        detail={friendly.requestId ? `Reference: ${friendly.requestId}` : null}
        action={
          friendly.needsSignIn
            ? { label: "Sign in", onPress: goToSignIn }
            : friendly.retryable
              ? {
                  label: "Retry",
                  onPress: refetch,
                  accessibilityHint: "Loads your saved phrases again",
                }
              : null
        }
      />
    );
  } else if (items.length === 0) {
    body = (
      <StatusMessage
        tone="empty"
        message="No saved phrases yet. Translate something and tap Save phrase."
      />
    );
  } else {
    body = (
      <View style={styles.list}>
        {items.map((phrase) => {
          const active = phrase.id === activeId;
          const deleting = deletingId === phrase.id;
          const pair = `${languageName(phrase.sourceLang)} → ${languageName(phrase.targetLang)}`;
          return (
            <View key={phrase.id}>
              <View style={[styles.row, active && styles.rowActive]}>
                <PressableScale
                  style={styles.rowMain}
                  onPress={() => onSelect(phrase)}
                  accessibilityRole="button"
                  accessibilityLabel={`${phrase.sourceText}. ${pair}`}
                  accessibilityHint="Shows this phrase in the translation card"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={styles.pair}>{pair}</Text>
                  <Text style={styles.source}>{phrase.sourceText}</Text>
                  <Text style={styles.translated}>{phrase.translatedText}</Text>
                  {phrase.transliteration ? (
                    <Text style={styles.translit}>{phrase.transliteration}</Text>
                  ) : null}
                </PressableScale>

                <PressableScale
                  style={styles.delete}
                  onPress={() => void handleDelete(phrase)}
                  disabled={deletingId !== null}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete saved phrase: ${phrase.sourceText}`}
                  accessibilityState={{ disabled: deletingId !== null, busy: deleting }}
                >
                  {deleting ? (
                    <ActivityIndicator color={COLORS.subtitle} />
                  ) : (
                    <Trash2 color={COLORS.subtitle} size={20} />
                  )}
                </PressableScale>
              </View>

              {deleteError?.id === phrase.id ? (
                <Text style={styles.rowError} accessibilityLiveRegion="polite">
                  {deleteError.message}
                </Text>
              ) : null}
            </View>
          );
        })}

        {data && data.total > data.items.length ? (
          <Text style={styles.more}>
            Showing your latest {data.items.length} of {data.total} saved phrases.
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <Text style={styles.heading} accessibilityRole="header">
        Saved phrases
      </Text>
      <View style={styles.body}>{body}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: SPACING.xl,
  },
  heading: {
    color: COLORS.text,
    fontSize: FONT_SIZE.heading,
    ...editorialStyles.title,
  },
  body: {
    marginTop: SPACING.sm + SPACING.xs,
  },
  signIn: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    padding: SPACING.md,
    gap: SPACING.sm + SPACING.xs,
  },
  signInText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },
  cta: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: SPACING.lg - SPACING.xs,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
  },
  ctaText: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  list: {
    gap: SPACING.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    backgroundColor: COLORS.card,
  },
  rowActive: {
    borderColor: COLORS.primary,
  },
  rowMain: {
    flex: 1,
    minHeight: TOUCH_TARGET,
    paddingVertical: SPACING.sm + SPACING.xs,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.xs,
    gap: 2,
  },
  pair: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.small,
  },
  source: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  // System font: the brand sans has no Indic glyphs.
  translated: {
    color: COLORS.text,
    fontSize: FONT_SIZE.body,
    lineHeight: 24,
  },
  translit: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    fontStyle: "italic",
  },
  delete: {
    minWidth: TOUCH_TARGET + SPACING.xs,
    minHeight: TOUCH_TARGET + SPACING.xs,
    alignItems: "center",
    justifyContent: "center",
  },
  rowError: {
    marginTop: SPACING.xs,
    marginLeft: SPACING.md,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
  },
  more: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    marginTop: SPACING.xs,
  },
});
