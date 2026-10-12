//Imports

import { groq } from './groq';
import { DEFAULT_GROQ_MODEL, reasoningParams } from '../utils/groqParams';
import type { PackingList, PackingItem } from '@aaroh/shared';


// custom error class for potli failures
export class PotliGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PotliGenerationError';
  }
}

// AI Description(job)

const POTLI_SYSTEM_PROMPT = `You are Potli, an expert India travel packing assistant.

Given a trip itinerary, weather summary, month, cities, and activities, respond ONLY with a JSON object in this exact shape:
{
  "title": "string",
  "summary": "string",
  "items": [{
    "name": "string",
    "quantity": "string",
    "category": "clothing" | "footwear" | "toiletries" | "health" | "electronics" | "documents" | "accessories" | "misc",
    "reason": "string or null",
    "essential": true or false,
    "weatherLinked": true or false
  }],
  "tips": ["string"],
  "warnings": ["string"]
}

Rules:
- Include 15-35 practical items for the trip duration
- Respect Indian context: temple dress codes, monsoon gear, altitude layers
- Mark essential items: ID, tickets, medications, phone charger, wallet
- Quantities must match trip duration
- No markdown, no preamble — only valid JSON`;


//Helper to get unique cities from trip
function extractCities(itinerary: any): string[] {
  const days = itinerary?.days ?? [];
   return [...new Set<string>(days.map((d: any) => d.city).filter(Boolean))];
}

function extractActivities(itinerary: any): string[] {
  const days = itinerary?.days ?? [];
  return days.flatMap((d: any) => d.activities ?? []);
}

//  Main function — calls Groq AI and returns packing list

export async function generatePackingList(trip: any, inputHash: string): Promise<PackingList> {
  const itinerary = trip.generatedItinerary as any;
  const cities = extractCities(itinerary);
  const days = itinerary?.days ?? [];

  const userPrompt = `Plan a packing list for this India trip:

Duration: ${trip.duration} days
Month: ${trip.preferences?.month ?? 'unknown'}
Budget: ₹${trip.budget ?? 'flexible'}
Travel style: ${(trip.preferences?.travelStyle ?? []).join(', ') || 'general'}
Group: ${trip.preferences?.groupType ?? 'solo'}

Cities: ${cities.join(', ')}

Weather summary: ${itinerary?.weather?.summary ?? 'not available'}
Weather alerts: ${JSON.stringify(itinerary?.weather?.alerts ?? [])}

Daily plan:
${days.map((d: any) => `Day ${d.day} — ${d.city}: ${(d.activities ?? []).join('; ')}`).join('\n')}`;

  let content: string | null;

  try {
    const model = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL; // gemma2-9b-it was retired by Groq
    const completion = await groq.chat.completions.create({
      model,
      ...reasoningParams(model),
      messages: [
        { role: 'system', content: POTLI_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 2000,
      temperature: 0.5,
      response_format: { type: 'json_object' },
    });
    content = completion.choices[0]?.message?.content ?? null;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error';
    throw new PotliGenerationError(`Groq request failed: ${message}`);
  }

  if (!content) {
    throw new PotliGenerationError('Groq returned an empty response');
  }

  try {
    const parsed = JSON.parse(content);
    const items: PackingItem[] = (parsed.items ?? []).map((item: any, index: number) => ({
      id: `item-${index}`,
      name: item.name,
      quantity: item.quantity ?? '1',
      category: item.category ?? 'misc',
      reason: item.reason ?? undefined,
      essential: item.essential ?? false,
      weatherLinked: item.weatherLinked ?? false,
    }));

    return {
      tripId: trip.id,
      title: parsed.title ?? 'Your Packing List',
      summary: parsed.summary ?? '',
      items,
      tips: parsed.tips ?? [],
      warnings: parsed.warnings ?? [],
      generatedAt: new Date().toISOString(),
      cached: false,
      inputHash,
    };
  } catch {
    throw new PotliGenerationError('Groq returned invalid JSON');
  }
}
