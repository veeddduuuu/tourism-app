import { View } from 'react-native';
import { router } from 'expo-router';
import { distanceKm, validCoordinates, type Coordinates } from '@aaroh/shared';
import { useApiQuery } from '../../hooks/useApiQuery';
import { getPlaces } from '../../services/endpoints/places';
import { useTripTracking } from '../../providers/TripTrackingProvider';
import type { TripPlan } from '../../services/contracts';
import { tripStops } from '../../lib/tripCompanion';
import { desk, DeskButton } from './PlanningDesk';
import Text from '../common/ReadableText';

export default function TripExplore({
  plan,
  index,
  origin,
  anchor,
  minutes,
}: {
  plan: TripPlan;
  index: number;
  origin?: Coordinates;
  anchor: string;
  minutes: number;
}) {
  const day = plan.itinerary.days[index];
  const city = day.city || plan.destination;
  const { journey, remember } = useTripTracking();
  const { data, error, refetch } = useApiQuery((signal) => getPlaces({ city, limit: 40 }, signal), [city]);
  if (!journey || journey.id !== plan.trip_id) return null;
  const planned = plan.itinerary.days.flatMap((d) => tripStops(d));
  const interests = plan.request?.preferences?.interests ?? [];
  const saved = journey.picks ?? [];
  const ideas = (data?.items ?? [])
    .flatMap((p) => {
      if (
        !origin ||
        !validCoordinates(p) ||
        !(p.attribution?.url || p.wikipediaUrl) ||
        planned.some((s) => s.placeId === p.id || s.name.toLowerCase() === p.name.toLowerCase())
      )
        return [];
      const km = distanceKm(origin, p);
      const match = interests.find((i) => i.toLowerCase() === p.category?.toLowerCase());
      return km <= 3 ? [{ p, km, match }] : [];
    })
    .sort((a, b) => Number(!!b.match) - Number(!!a.match) || a.km - b.km)
    .slice(0, 2);
  return (
    <>
      <Text style={desk.title}>Explore {city}</Text>
      {saved.map((item) => (
        <DeskButton
          quiet
          key={item.id}
          title={'Saved · ' + item.name}
          onPress={() => router.push({ pathname: '/destination/[id]', params: { id: item.id } })}
        />
      ))}
      {error && <DeskButton quiet title="Retry nearby ideas" onPress={refetch} />}
      {ideas.map(({ p, km, match }) => (
        <View key={p.id} style={desk.surface}>
          <Text style={desk.label}>{p.name}</Text>
          <Text style={desk.text}>
            {km.toFixed(1)} km straight line from {anchor}
            {match ? ' · Matches ' + match : ''}
          </Text>
          <Text style={desk.note}>
            {p.timings || 'Hours unknown'} ·{' '}
            {p.entryFee == null ? 'Price unknown' : 'Listed entry ₹' + p.entryFee}
          </Text>
          <Text style={desk.note}>
            {minutes < 60
              ? 'Less than an hour remains in the day window. Save for another time.'
              : 'Travel and visit duration unconfirmed. Check before changing your route.'}
          </Text>
          <DeskButton
            quiet
            title="Details and sources"
            onPress={() => router.push({ pathname: '/destination/[id]', params: { id: p.id } })}
          />
          {!saved.some((item) => item.id === p.id) && (
            <DeskButton
              title="Save for later"
              onPress={() => remember({ ...journey, picks: [...saved, { id: p.id, name: p.name }] })}
            />
          )}
        </View>
      ))}
      <Text style={desk.label}>Your planned stops</Text>
    </>
  );
}
