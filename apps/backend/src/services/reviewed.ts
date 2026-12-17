import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { distanceKm } from '@aaroh/shared';

export const review = z.object({
  approved:z.literal(true), reviewedAt:z.string().datetime(), expiresAt:z.string().datetime(),
});
export const source = z.string().url().startsWith('https://');
export const coordinates = z.object({lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180)});
export const incident = coordinates.extend({kind:z.enum(['overcharging','impersonation','ticket_fraud'])});
export const reports = review.merge(incident).extend({
  reporter:z.string().min(1), observedAt:z.string().datetime(),
});

export async function reviewed<S extends z.AnyZodObject>(key:string, schema:S):Promise<z.infer<S>[] | null> {
  const file = process.env[key];
  if (!file) return null;
  try {
    const records = schema.array().max(5000).parse(JSON.parse(await readFile(file,'utf8')));
    const now = Date.now();
    return records.filter(row => Date.parse(row.reviewedAt) <= now && now < Date.parse(row.expiresAt));
  } catch {
    return null;
  }
}

export function nearbyReports(rows:z.infer<typeof reports>[], point:z.infer<typeof coordinates>, now:number) {
  return incident.shape.kind.options.flatMap(kind => {
    const accounts = new Set(rows.filter(row => row.kind === kind &&
      Date.parse(row.observedAt) <= Date.parse(row.reviewedAt) &&
      now - Date.parse(row.observedAt) <= 6 * 3600000 &&
      distanceKm(point,row) <= 0.5).map(row=>row.reporter));
    return accounts.size >= 3 ? [{kind}] : [];
  });
}

export const conservation = review.extend({
  placeId:z.string().uuid(), partner:z.string().trim().min(1), source,
  updates:z.array(z.object({publishedAt:z.string().datetime(), summary:z.string().trim().min(1), source})),
});
export function projectHistory(rows:z.infer<typeof conservation>[], placeId:string) {
  return rows.filter(row=>row.placeId===placeId).map(row=>({
    partner:row.partner, source:row.source, reviewedAt:row.reviewedAt,
    updates:row.updates.filter(update=>Date.parse(update.publishedAt) <= Date.parse(row.reviewedAt))
      .sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt)),
  }));
}

export const workshop = review.extend({
  id:z.string().uuid(), artisan:z.string().trim().min(1), craft:z.string().trim().min(1),
  city:z.string().trim().min(1), source, startsAt:z.string().datetime(),
  endsAt:z.string().datetime(), inquiryUrl:source,
});
export const workshopQuery = z.object({
  city:z.string().trim().min(1).max(100), craft:z.string().trim().min(1).max(100).optional(),
}).strict();

export function sessions(rows:z.infer<typeof workshop>[], query:z.infer<typeof workshopQuery>, now:number) {
  return rows.filter(row=>row.city.toLowerCase()===query.city.toLowerCase() &&
    (!query.craft || row.craft.toLowerCase()===query.craft.toLowerCase()) &&
    Date.parse(row.startsAt)>now && Date.parse(row.endsAt)>Date.parse(row.startsAt))
    .sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt));
}
