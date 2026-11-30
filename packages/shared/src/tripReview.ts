/** Only facts present in the itinerary are checked. No inferred opening or travel times. */
export interface ReviewDay {
  date: string; places?: string[]; estimated_cost: number;
  morning: string; afternoon: string; evening: string;
  stops?: { name: string; place_id: string | null; locked?: boolean }[];
}
export interface PlanCheck { code: string; status: 'conflict' | 'unknown'; message: string; day?: number }

function toMinutes(hour: number, minute: number, period?: string): number {
  if (!period) return hour * 60 + minute;
  return ((hour % 12) + (period.toLowerCase() === 'pm' ? 12 : 0)) * 60 + minute;
}

export function checkItinerary(days: ReviewDay[], total: number, cap?: number): PlanCheck[] {
  const checks: PlanCheck[] = [];
  if (!Number.isFinite(total) || total < 0 || (cap !== undefined && total > cap) || days.some(d => !Number.isFinite(d.estimated_cost) || d.estimated_cost < 0) || days.reduce((s,d)=>s+d.estimated_cost,0) > total + 1)
    checks.push({ code: 'budget', status: 'conflict', message: 'Estimated costs cannot fit the stated total or budget cap.' });
  days.forEach((d, day) => {
    const seen = new Set<string>();
    // places and stops are two representations of the same schedule, not duplicates.
    const stops = d.stops?.length ? d.stops : (d.places ?? []).map(name => ({ name, place_id: null }));
    for (const stop of stops) {
      const key = stop.place_id || stop.name.trim().toLowerCase();
      if (!key) continue;
      if (seen.has(key)) checks.push({ code: 'duplicate', status: 'conflict', day, message: `Day ${day+1} repeats stop ${stop.name}.` });
      seen.add(key);
    }
    const ranges: { start: number; end: number; slot: string }[] = [];
    let hasAmbiguousRange = false;
    for (const slot of ['morning','afternoon','evening'] as const) {
      const regex = /\b([01]?\d|2[0-3]):([0-5]\d)\b(?:\s*(am|pm)\b)?\s*[-–→]\s*([01]?\d|2[0-3]):([0-5]\d)\b(?:\s*(am|pm)\b)?/gi;
      for (const m of d[slot].matchAll(regex)) {
        const [, startHour, startMinute, startPeriod, endHour, endMinute, endPeriod] = m;
        if (
          Boolean(startPeriod) !== Boolean(endPeriod) ||
          (startPeriod && (+startHour < 1 || +startHour > 12 || +endHour < 1 || +endHour > 12))
        ) {
          hasAmbiguousRange = true;
          checks.push({ code: 'times', status: 'unknown', day, message: `Day ${day + 1}: the time range in ${slot} is ambiguous.` });
          continue;
        }
        const start = toMinutes(+startHour, +startMinute, startPeriod);
        const end = toMinutes(+endHour, +endMinute, endPeriod);
        if (end <= start) checks.push({code:'time',status:'conflict',day,message:`Day ${day+1} has an invalid time range in ${slot}.`});
        if (ranges.some(r => start < r.end && end > r.start)) checks.push({code:'overlap',status:'conflict',day,message:`Day ${day+1} has overlapping explicit time ranges.`});
        ranges.push({start,end,slot});
      }
    }
    if (!ranges.length && !hasAmbiguousRange) checks.push({code:'times',status:'unknown',day,message:`Day ${day+1}: exact visit times are unknown.`});
  });
  checks.push({code:'evidence',status:'unknown',message:'Opening hours, access restrictions and travel times are unknown unless independently verified. Fewer stops do not verify walking distance.'});
  return checks;
}
