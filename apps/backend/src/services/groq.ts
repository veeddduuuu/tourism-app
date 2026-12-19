import Groq from 'groq-sdk';
import type { StoryContext } from './catalog';
import {
  finalizeGroundedStory,
  storyFactsBlock,
  type GroundedStory,
} from './storyGrounding';
import { DEFAULT_GROQ_MODEL, reasoningParams } from '../utils/groqParams';

/** Thrown when the story model fails or returns unparseable output → 502. */
export class StoryGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StoryGenerationError';
  }
}

export class PlaceChatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlaceChatError';
  }
}

export interface StoryContent {
  title: string;
  monument: string;
  narration: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

let client: Groq | undefined;
export function getGroq() {
  return client ??= new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 30000, maxRetries: 1 });
}

const STORY_MODEL = process.env.GROQ_STORY_MODEL || DEFAULT_GROQ_MODEL;
const CHAT_MODEL = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL;

const STORY_SYSTEM_PROMPT = `You are a master storyteller who narrates the history, culture and spirit of Indian places as an immersive audio experience.
Given a state, city, or landmark, respond ONLY with a JSON object in this exact format:
{
  "title": "string — an evocative title for the story",
  "monument": "string — one iconic monument or landmark of that place",
  "narration": "string — a vivid second-person narration of 150-250 words that opens by inviting the listener to close their eyes and imagine the scene, then tells the most compelling historical or cultural story in short, flowing sentences"
}
No preamble, no markdown — only valid JSON.`;

function storyUserPrompt(target: { state?: string; city?: string; place?: string }): string {
  if (target.place && target.city) {
    return `Tell the story of ${target.place} in ${target.city}${target.state ? `, ${target.state}` : ''}, India.`;
  }
  if (target.place) {
    return `Tell the story of ${target.place}${target.state ? ` in ${target.state}` : ''}, India.`;
  }
  if (target.city) {
    return `Tell the story of the city of ${target.city}${target.state ? ` in ${target.state}` : ''}, India.`;
  }
  return `Tell the story of the Indian state of ${target.state ?? 'India'}.`;
}

/**
 * Generates an AI narration for an Indian state, city, or place.
 * Throws StoryGenerationError on an empty response or invalid JSON.
 */
export async function generateStory(
  state: string,
  extras: { city?: string; place?: string } = {}
): Promise<StoryContent> {
  const userPrompt = storyUserPrompt({
    state: state || undefined,
    city: extras.city,
    place: extras.place,
  });

  let content: string | null;
  try {
    const completion = await getGroq().chat.completions.create({
      model: STORY_MODEL,
      ...reasoningParams(STORY_MODEL),
      messages: [
        { role: 'system', content: STORY_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 1500,
      temperature: 0.7,
      response_format: { type: 'json_object' },
    });
    content = completion.choices[0]?.message?.content ?? null;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error';
    throw new StoryGenerationError(`Groq request failed: ${message}`);
  }

  if (!content) {
    throw new StoryGenerationError('Groq returned an empty response');
  }

  try {
    return JSON.parse(content) as StoryContent;
  } catch {
    throw new StoryGenerationError('Groq returned invalid JSON');
  }
}

const GROUNDED_STORY_SYSTEM_PROMPT = `You are a master storyteller who narrates the history, culture and spirit of Indian places as an immersive audio experience.
You will be given CATALOG FACTS from the Aaroh content database. Build the story ONLY from those facts:
- "monument" MUST be one of the PLACES names, copied exactly.
- Every historical claim (names, dates, rulers, events) must come from the facts. Do not add dates, numbers or people that are not in them.
- You may add sensory, atmospheric detail (light, sound, crowds) but not new facts.
Respond ONLY with a JSON object in this exact format:
{
  "title": "string — an evocative title for the story",
  "monument": "string — exact name of one place from PLACES",
  "narration": "string — a vivid second-person narration of 150-250 words that opens by inviting the listener to close their eyes and imagine the scene, then tells the most compelling story the facts support, in short, flowing sentences",
  "sources": ["refs of the facts you used, e.g. P1, H2"]
}
No preamble, no markdown — only valid JSON.`;

/**
 * Story generation grounded in retrieved catalog rows (Spec 02). The monument
 * is forced onto a catalog place and `sources` only cite retrieved rows.
 */
export async function generateGroundedStory(
  target: { state?: string; city?: string; place?: string },
  context: StoryContext
): Promise<GroundedStory> {
  const userPrompt =
    `${storyUserPrompt(target)}\n\nCATALOG FACTS:\n${storyFactsBlock(context)}`;

  let content: string | null;
  try {
    const completion = await getGroq().chat.completions.create({
      model: STORY_MODEL,
      ...reasoningParams(STORY_MODEL),
      messages: [
        { role: 'system', content: GROUNDED_STORY_SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 1500,
      temperature: 0.5,
      response_format: { type: 'json_object' },
    });
    content = completion.choices[0]?.message?.content ?? null;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error';
    throw new StoryGenerationError(`Groq request failed: ${message}`);
  }

  if (!content) {
    throw new StoryGenerationError('Groq returned an empty response');
  }

  try {
    return finalizeGroundedStory(JSON.parse(content), context);
  } catch (err) {
    throw new StoryGenerationError(
      `Groq returned an unusable story: ${err instanceof Error ? err.message : err}`
    );
  }
}

const PLACE_CHAT_SYSTEM =`You are Sthanik Gyaan, a warm, knowledgeable local guide for a specific Indian city or place.
Answer in 2–5 short paragraphs or bullet-worthy sentences. Be concrete: food, history, etiquette, nearby walks, what to wear.
Use only supplied FACTS for local claims. Acknowledge gaps and distinguish general advice.
Never invent opening hours, ticket prices, or live events as if they were confirmed.
If the user asks about something unrelated to this place, gently steer back.`;

export async function generatePlaceChatReply(opts: {
  language?: string;
  city: string;
  place?: string;
  destination?: string;
  date?: string;
  facts: string;
  messages: ChatTurn[];
}): Promise<string> {
  const focus = opts.place
    ? `${opts.place} in ${opts.city}`
    : opts.city;
  const where = opts.destination ? `${focus} (${opts.destination})` : focus;
  const dateContext = opts.date
    ? `\nVisit date context: ${opts.date}. Use this only to frame seasonal relevance; never invent live schedules or confirmed events for this date.`
    : '';

  const history = opts.messages.slice(-10).map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content,
  }));

  const last = history[history.length - 1];
  if (!last || last.role !== 'user') {
    throw new PlaceChatError('Last message must be from the user');
  }

  try {
    const completion = await getGroq().chat.completions.create({
      model: CHAT_MODEL,
      ...reasoningParams(CHAT_MODEL),
      messages: [
        {
          role: 'system',
          content:
            `${PLACE_CHAT_SYSTEM} ${opts.language ? "Answer in language code " + opts.language : "Match the user language."}\n\nYou are currently guiding: ${where}.${dateContext}\n\nFACTS:\n${opts.facts || '(none in catalog)'}`,
        },
        ...history,
      ],
      max_tokens: 700,
      temperature: 0.6,
    });
    const text = completion.choices[0]?.message?.content?.trim();
    if (!text) throw new PlaceChatError('Groq returned an empty reply');
    return text;
  } catch (err) {
    if (err instanceof PlaceChatError) throw err;
    const message = err instanceof Error ? err.message : 'unknown error';
    throw new PlaceChatError(`Groq request failed: ${message}`);
  }
}
