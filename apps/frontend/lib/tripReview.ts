import { checkItinerary } from '@aaroh/shared';
import type { TripPlan, TripEditResult, WeatherAlternative } from '../services/contracts';
export { checkItinerary };
export interface LocalRevision { id: string; before: TripPlan; after: TripPlan; reply: string; changed: number[] }
export function proposeLocalEdit(plan: TripPlan, message: string): LocalRevision {
  const target = message.match(/day\s*(\d+|one|two|three)/i)?.[1]?.toLowerCase();
  const index = target ? ({one:0,two:1,three:2}[target] ?? Number(target)-1) : 1;
  if (!/cheaper|less walking|lighter|relaxed/i.test(message)) throw new Error('For a browser-local edit, ask “make day two cheaper” or “less walking”. Sign in for other conversational edits.');
  const before = structuredClone(plan), after = structuredClone(plan), day = after.itinerary.days[index];
  if (!day) throw new Error('That day is not in this trip. Specify an existing day.');
  day.places ??= []; day.stops ??= [];
  const unlocked = day.places.filter(name => !day.stops?.some(s => s.name === name && s.locked));
  if (day.places.length < 2 || !unlocked.length) throw new Error('No removable stops on this day. Locked stops are preserved.');
  const remove = unlocked[unlocked.length-1];
  if (day.stops.slice(day.stops.findIndex(stop => stop.name === remove) + 1).some(stop => stop.locked))
    throw new Error('Unlock later stops before changing their position.');
  day.places = day.places.filter(p => p !== remove);
  day.stops = day.stops.filter(s => s.name !== remove);
  for (const slot of ['morning','afternoon','evening'] as const) {
    if (day[slot].includes(remove)) {
      if ((before.itinerary.days[index].stops ?? []).some(s => s.locked && day[slot].includes(s.name))) throw new Error('This slot includes a locked stop. Unlock it before changing this slot.');
      day[slot] = day.places.filter(p => day[slot].includes(p)).join(', ') || 'Rest / free time';
    }
  }
  let reply = `Remove ${remove} from day ${index+1} and leave more rest time. Walking distance and transport times are unknown.`;
  if (/cheaper/i.test(message)) {
    // Only lower the discretionary activity allowance; no invented ticket price.
    const reduction = Math.min(after.budget.activities, Math.floor(day.estimated_cost * .15));
    if (!reduction) throw new Error('No discretionary activity allowance can be reduced safely.');
    day.estimated_cost -= reduction;
    after.budget.activities -= reduction;
    after.budget.total -= reduction;
    after.budget.variance -= reduction;
    reply += ` Reduce the activity spending allowance by ${reduction} ${after.budget.currency}; this is a proposed spending target, not verified ticket savings.`;
  }
  return {id:`local-${Date.now()}`,before,after,reply,changed:[index]};
}
export function proposeWeatherSwap(plan: TripPlan, index: number, alt: WeatherAlternative): LocalRevision {
  if (alt.kind !== 'place' || !alt.from_catalog || !alt.place_id || alt.category !== 'museum') throw new Error('Only catalog-backed indoor museum alternatives can be applied.');
  const before = structuredClone(plan), after = structuredClone(plan), day = after.itinerary.days[index];
  if (!day || day.places?.includes(alt.name) || day.stops?.some(stop => stop.place_id === alt.place_id))
    throw new Error('This stop is already present or the day is unavailable.');
  day.places ??= []; day.stops ??= [];
  const requestedSlot = alt.replaces.match(/^(morning|afternoon|evening):/)?.[1];
  const slots = (requestedSlot ? [requestedSlot] : ['morning','afternoon','evening']) as ('morning'|'afternoon'|'evening')[];
  const slot = slots.find(s => (day.places ?? []).some(p => day[s].includes(p)) && !(day.stops ?? []).some(stop => stop.locked && day[s].includes(stop.name)));
  if (!slot) throw new Error('No replaceable slot: locked stops and their slots must stay unchanged.');
  const removed = day.places.filter(p => day[slot].includes(p));
  day.places = day.places.flatMap(p => p === removed[0] ? [alt.name] : removed.includes(p) ? [] : [p]);
  const replacement = { name: alt.name, place_id: alt.place_id, from_catalog: true, category: alt.category, lat: alt.lat, lng: alt.lng };
  const removedStop = day.stops.find(stop => removed.includes(stop.name));
  day.stops = day.stops.flatMap(stop => stop === removedStop ? [replacement] : removed.includes(stop.name) ? [] : [stop]);
  if (!removedStop) day.stops.push(replacement);
  day[slot] = alt.name;
  return {id:`weather-${Date.now()}`,before,after,changed:[index],reply:`Replace ${removed.join(', ')} with ${alt.name}. Cost estimate unchanged; admission, opening hours, access and travel time need verification.`};
}
export function localResult(revision: LocalRevision): TripEditResult {
  return {trip_id:revision.before.trip_id,status:'proposed',mode:'patch',proposal_id:revision.id,reply:revision.reply,changed_days:revision.changed,
    before:revision.changed.map(index=>({index,day:revision.before.itinerary.days[index]})),after:revision.changed.map(index=>({index,day:revision.after.itinerary.days[index]})),plan:revision.after,messages:[]};
}

export function readReview(tripId: string): {pending: LocalRevision | null; undo: TripPlan | null} {
  try {
    const value = typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem(`aaroh.review.${tripId}`) || 'null') : null;
    return {pending:value?.pending ?? null,undo:value?.undo ?? null};
  } catch { return {pending:null,undo:null}; }
}
export function writeReview(tripId: string, pending: LocalRevision | null, undo: TripPlan | null) {
  if (typeof localStorage !== 'undefined') localStorage.setItem(`aaroh.review.${tripId}`,JSON.stringify({pending,undo}));
}
