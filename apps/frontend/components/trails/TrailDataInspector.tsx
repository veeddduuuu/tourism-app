import React, { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { ChevronDown, ChevronUp, Database, ExternalLink, TriangleAlert } from 'lucide-react-native';
import Text from '../common/ReadableText';
import { Pressable } from '../common/EditorialControls';
import { GUIDE as G } from '../../constants/colors';
import SPACING from '../../constants/spacing';
import { FONT_FAMILY, typeStyles } from '../../constants/typography';
import type { TrailDataCompleteness, TrailSource } from '../../lib/trails';

interface Props {
  completeness: TrailDataCompleteness;
  catalogResolved: boolean;
  sources: TrailSource[];
}

const MISSING_LABEL: Record<string, string> = {
  coordinates: 'coordinates',
  visitDuration: 'visit duration',
  travelDuration: 'travel time',
  hours: 'opening hours',
  accessibility: 'accessibility note',
  catalogLink: 'Places catalog entry',
};

export default function TrailDataInspector({ completeness, catalogResolved, sources }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);

  const openSource = (url: string) => {
    setLinkError(null);
    void Linking.openURL(url).catch(() => {
      setLinkError(`Could not open ${url}`);
    });
  };

  return (
    <View style={styles.panel}>
      <Pressable
        accessibilityLabel={
          expanded
            ? 'Hide route data coverage and sources'
            : 'Inspect route data coverage and sources'
        }
        accessibilityState={{ expanded }}
        onPress={() => setExpanded((v) => !v)}
        style={styles.header}
      >
        <View style={styles.headerLeft}>
          <Database size={18} color={G.action} />
          <View style={{ flex: 1 }}>
            <Text style={styles.heading}>Route data, gaps & sources</Text>
            <Text style={styles.caption}>
              {completeness.mappedCoordsStops}/{completeness.totalStops} mapped ·{' '}
              {completeness.catalogLinkedStops}/{completeness.totalStops} catalog-linked ·{' '}
              {sources.length} {sources.length === 1 ? 'source' : 'sources'}
            </Text>
          </View>
        </View>
        {expanded ? <ChevronUp size={20} color={G.action} /> : <ChevronDown size={20} color={G.action} />}
      </Pressable>

      {expanded && (
        <View style={styles.body}>
          <View style={styles.metricsGrid}>
            <Metric label="Coordinates mapped" value={`${completeness.mappedCoordsStops} / ${completeness.totalStops}`} />
            <Metric label="Catalog places linked" value={catalogResolved ? `${completeness.catalogLinkedStops} / ${completeness.totalStops}` : 'Offline / unqueried'} />
            <Metric label="Missing opening hours" value={String(completeness.missingHoursStops)} />
            <Metric label="Missing durations" value={String(completeness.missingDurationStops)} />
            <Metric label="Accessibility verified" value={completeness.accessibilityVerified ? 'Field verified' : 'Editorial only'} />
          </View>

          {completeness.warnings.length > 0 && (
            <View style={styles.warningBox}>
              <View style={styles.warningTitleRow}>
                <TriangleAlert size={16} color={G.warning} />
                <Text style={styles.warningTitle}>Missing or unverified route details</Text>
              </View>
              {completeness.warnings.map((w) => (
                <Text key={w} style={styles.warningText}>
                  • {w}
                </Text>
              ))}
            </View>
          )}

          {completeness.stopIssues.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.subhead}>Per-stop missing fields</Text>
              {completeness.stopIssues.map((issue) => (
                <Text key={issue.stopId} style={styles.issueLine}>
                  • {issue.stopName}: missing {issue.missing.map((m) => MISSING_LABEL[m] ?? m).join(', ')}
                </Text>
              ))}
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.subhead}>Verified editorial sources</Text>
            {sources.map((src) => (
              <Pressable
                key={src.url}
                accessibilityLabel={`Open source: ${src.title}`}
                onPress={() => openSource(src.url)}
                style={styles.sourceItem}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.sourceTitle}>{src.title}</Text>
                  <Text style={styles.sourceMeta}>
                    {src.publisher}
                    {src.license ? ` · ${src.license}` : ''} · Reviewed {src.reviewedAt}
                  </Text>
                </View>
                <ExternalLink size={16} color={G.action} />
              </Pressable>
            ))}
            {linkError && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {linkError}
              </Text>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: G.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: G.line,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  heading: {
    ...typeStyles.action,
    color: G.text,
  },
  caption: {
    ...typeStyles.secondary,
    fontSize: 13,
    color: G.secondary,
  },
  body: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    gap: 14,
    borderTopWidth: 1,
    borderTopColor: G.line,
    paddingTop: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metric: {
    backgroundColor: G.canvas,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 135,
    flexGrow: 1,
  },
  metricValue: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 15,
    color: G.text,
  },
  metricLabel: {
    ...typeStyles.secondary,
    fontSize: 12,
    color: G.secondary,
  },
  warningBox: {
    backgroundColor: '#FAEDD5',
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  warningTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  warningTitle: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 13,
    color: G.warning,
  },
  warningText: {
    ...typeStyles.secondary,
    fontSize: 13,
    color: G.warning,
  },
  section: {
    gap: 8,
  },
  subhead: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 14,
    color: G.text,
  },
  issueLine: {
    ...typeStyles.secondary,
    fontSize: 13,
    color: G.secondary,
  },
  sourceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: G.canvas,
    borderWidth: 1,
    borderColor: G.line,
  },
  sourceTitle: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 14,
    color: G.action,
  },
  sourceMeta: {
    ...typeStyles.secondary,
    fontSize: 12,
    color: G.secondary,
  },
  errorText: {
    ...typeStyles.secondary,
    color: G.danger,
  },
});
