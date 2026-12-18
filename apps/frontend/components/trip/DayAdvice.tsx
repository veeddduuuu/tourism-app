import { useState } from 'react';
import { Platform, View } from 'react-native';
import { TextInput } from '../common/EditorialControls';
import Text from '../common/ReadableText';
import { DeskButton, desk } from './PlanningDesk';
import { RouteEstimates } from './RouteEstimates';
import { schedule, clockTime, timingRevision } from '../../lib/daySchedule';
import { useTripTracking } from '../../providers/TripTrackingProvider';
import { appStore } from '../../stores/appStore';
import type { TripPlan, Place } from '../../services/contracts';
import type { LocationFix } from '../../lib/tripCompanion';
import { distanceKm } from '@aaroh/shared';

export default function DayAdvice({
  plan,
  index,
  catalog,
  completed,
  edit,
  gps,
}: {
  plan: TripPlan;
  index: number;
  catalog: Map<string, Place>;
  completed: string[];
  edit: () => void;
  gps: LocationFix | null;
}) {
  const { journey, remember } = useTripTracking();
  const day = plan.itinerary.days[index];
  const [time, setTime] = useState('');
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [report, setReport] = useState(false);
  if (!journey || journey.id !== plan.trip_id) return null;
  const previous = journey.timings?.[day.date];
  const before = schedule(plan, day, catalog, previous);
  const valid = /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const from = valid ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : 540;
  const revision = timingRevision(plan, day);
  const proposal = { revision, completed, from };
  const after = valid ? schedule(plan, day, catalog, proposal) : before;
  const remaining = after.filter((r) => !completed.includes(r.stop.name));
  const conflict = remaining.find((r) => r.conflict);
  const changed = after.some(
    (r, i) =>
      !completed.includes(r.stop.name) && (r.start !== before[i].start || r.conflict !== before[i].conflict),
  );
  const blocked = after.some((r, i) => r.stop.locked && r.start !== before[i].start);
  const signature = JSON.stringify([
    proposal,
    after.map((r) => [r.start, r.conflict, r.place?.timings, r.place?.entryFee]),
  ]);
  const hidden = journey.dismissed === signature;
  const stale = preview && preview !== signature;
  const next = remaining.find((r) => !r.conflict);
  const cause = conflict
    ? conflict.stop.name + ' · ' + conflict.conflict
    : time + ' departure changes the remaining times.';
  function apply() {
    if (!journey) return;
    const current = appStore.getState().activePlan;
    let stored: string | null = null;
    try {
      if (Platform.OS === 'web') stored = window.localStorage.getItem('aaroh.active-trip.v1');
    } catch {
      setError('Storage unavailable. Reopen your trip before applying.');
      return;
    }
    if (
      !current ||
      !current.itinerary.days[index] ||
      timingRevision(current, current.itinerary.days[index]) !== revision ||
      (Platform.OS === 'web' && stored !== JSON.stringify(current)) ||
      stale ||
      blocked ||
      !changed
    ) {
      setError('The plan changed. Reopen the day before applying.');
      return;
    }
    remember({ ...journey, timings: { ...journey.timings, [day.date]: proposal }, dismissed: undefined });
    setPreview('');
    setTime('');
    setReport(false);
    setError('');
  }
  return (
    <View style={desk.surface}>
      <Text style={desk.label}>Aarohi · Today’s timing</Text>
      {!preview &&
        (report ? (
          <>
            <Text style={desk.note}>Leaving at (24-hour local time)</Text>
            <TextInput
              style={desk.input}
              accessibilityLabel="Leaving at"
              placeholder="HH:MM"
              value={time}
              maxLength={5}
              onChangeText={setTime}
            />
          </>
        ) : (
          <DeskButton quiet title="Update departure time" onPress={() => setReport(true)} />
        ))}
      {previous?.revision === revision && (
        <Text style={desk.note}>
          Adjusted from {clockTime(previous.from)} on this device. Route order and budget unchanged.
        </Text>
      )}
      {stale || error ? (
        <Text accessibilityRole="alert" style={desk.note}>
          {error || 'The schedule changed. Review again.'}
        </Text>
      ) : null}
      {hidden ? (
        <DeskButton
          quiet
          title="Reopen proposal"
          onPress={() => remember({ ...journey, dismissed: undefined })}
        />
      ) : (!report || valid) && (conflict || changed) ? (
        <>
          <Text style={desk.label}>
            {valid ? 'Leaving at ' + time + ' · ' : ''}
            {cause}
          </Text>
          {next && (
            <Text style={desk.text}>
              Keep {next.stop.name} at {clockTime(next.start!)}
              {gps && next.point ? ' · ' + distanceKm(gps, next.point).toFixed(1) + ' km straight line' : ''}
            </Text>
          )}
          <Text style={desk.note}>
            Keep all stops in order. Conflicts remain visible as unscheduled.{' '}
            {plan.request?.preferences?.pace || 'Standard'} pace · estimated day cost ₹{day.estimated_cost}.
            Check hours and travel times before leaving.
          </Text>
          {blocked || !changed ? (
            <Text style={desk.note}>
              {blocked ? 'This would shift a locked visit.' : 'No safe automatic change found.'}
            </Text>
          ) : preview ? (
            <>
              <Text style={desk.label}>
                Review day {index + 1} · {day.date}
              </Text>
              {after.map((row, i) => (
                <Text key={i} style={desk.text}>
                  {row.stop.name} ·{' '}
                  {completed.includes(row.stop.name)
                    ? 'Visited'
                    : (before[i].start === null ? 'Unscheduled' : clockTime(before[i].start!)) +
                      ' → ' +
                      (row.start === null ? 'Unscheduled · ' + row.conflict : clockTime(row.start))}
                  {row.stop.locked ? ' · Locked' : ''}
                </Text>
              ))}
              <RouteEstimates before={before} after={after} />
              <DeskButton title="Apply changes" disabled={!!stale || !!error} onPress={apply} />
            </>
          ) : (
            <DeskButton title="Preview changes" onPress={() => setPreview(signature)} />
          )}
          <DeskButton
            quiet
            title="Keep original"
            onPress={() => {
              setPreview('');
              setError('');
              remember({ ...journey, dismissed: signature });
            }}
          />
        </>
      ) : valid ? (
        <Text style={desk.note}>No timing changes needed.</Text>
      ) : null}
      {remaining.some((r) => !r.place?.timings || !r.point) && (
        <Text style={desk.note}>Some hours or distances are unknown. Times are estimates.</Text>
      )}
      <DeskButton quiet title="Edit stops" onPress={edit} />
    </View>
  );
}
