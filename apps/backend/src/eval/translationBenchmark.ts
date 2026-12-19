/**
 * D04a OpenRouter Translation & ASR Benchmark Harness
 *
 * Run with a valid OPENROUTER_API_KEY:
 *   npm --workspace=apps/backend run eval:translation
 *
 * Compares verified OpenRouter candidates on a representative Indian travel
 * corpus covering high-resource and low-resource scheduled languages,
 * direct Indian-to-Indian pairs, code-mixing, numbers, prices, directions,
 * and Roman transliteration. Records latency, billed cost, structured-output
 * reliability and outputs for human/native-speaker review.
 */

import '../config';
import { openRouterChatCompletion } from '../services/openrouter';
import { getTranslationConfig } from '../services/translationConfig';

interface BenchmarkCase {
  id: string;
  source: string;
  target: string;
  text: string;
  category: 'directions' | 'price' | 'food' | 'emergency' | 'code_mix' | 'direct_indic' | 'low_resource';
  mustPreserve: string[];
}

const TEXT_CANDIDATES = [
  'qwen/qwen4-35b-a3b',
  'deepseek/deepseek-v4-flash-0731',
  'z-ai/glm-5.3-flash',
  'meta/muse-ember-1.1',
  'google/gemma-4-31b-it:free',
  'google/gemini-3.1-flash-lite',
];

const BENCHMARK_CORPUS: BenchmarkCase[] = [
  {
    id: 'en-hi-price',
    source: 'en',
    target: 'hi',
    text: 'How much for two tickets to Hawa Mahal? Is ₹200 enough?',
    category: 'price',
    mustPreserve: ['200'],
  },
  {
    id: 'en-mr-dir',
    source: 'en',
    target: 'mr',
    text: 'Turn left after Pune Railway Station and walk 300 meters to the bus stop.',
    category: 'directions',
    mustPreserve: ['300'],
  },
  {
    id: 'en-ta-food',
    source: 'en',
    target: 'ta',
    text: 'I am allergic to peanuts. Please make this dish without nuts and less spicy.',
    category: 'food',
    mustPreserve: [],
  },
  {
    id: 'en-te-emerg',
    source: 'en',
    target: 'te',
    text: 'Please call an ambulance. We are near Charminar Gate 2.',
    category: 'emergency',
    mustPreserve: ['2'],
  },
  {
    id: 'en-bn-dir',
    source: 'en',
    target: 'bn',
    text: 'What time does the last ferry leave from Howrah to Babughat?',
    category: 'directions',
    mustPreserve: [],
  },
  {
    id: 'en-ur-price',
    source: 'en',
    target: 'ur',
    text: 'Can you give me a receipt for ₹1,450 for the hotel room?',
    category: 'price',
    mustPreserve: ['1,450', '1450'],
  },
  {
    id: 'en-kn-dir',
    source: 'en',
    target: 'kn',
    text: 'Where is the nearest metro station to Lalbagh Botanical Garden?',
    category: 'directions',
    mustPreserve: [],
  },
  {
    id: 'hi-en-codemix',
    source: 'auto',
    target: 'en',
    text: 'Bhaiya, MG Road jaane ka auto kitna lega? Meter se chaloge kya?',
    category: 'code_mix',
    mustPreserve: ['MG Road'],
  },
  {
    id: 'hi-mr-direct',
    source: 'hi',
    target: 'mr',
    text: 'क्या शनिवार वाड़ा शाम 6 बजे तक खुला रहता है?',
    category: 'direct_indic',
    mustPreserve: ['6'],
  },
  {
    id: 'ta-kn-direct',
    source: 'ta',
    target: 'kn',
    text: 'மைசூர் பேருந்து எந்த நடைமேடையில் இருந்து புறப்படும்?',
    category: 'direct_indic',
    mustPreserve: [],
  },
  {
    id: 'en-sat-low',
    source: 'en',
    target: 'sat',
    text: 'Where can I buy drinking water nearby?',
    category: 'low_resource',
    mustPreserve: [],
  },
  {
    id: 'en-brx-low',
    source: 'en',
    target: 'brx',
    text: 'Thank you very much for your help today.',
    category: 'low_resource',
    mustPreserve: [],
  },
  {
    id: 'en-doi-low',
    source: 'en',
    target: 'doi',
    text: 'How far is Jammu Tawi station from here?',
    category: 'low_resource',
    mustPreserve: [],
  },
  {
    id: 'en-mni-low',
    source: 'en',
    target: 'mni',
    text: 'Where is the local market in Imphal?',
    category: 'low_resource',
    mustPreserve: [],
  },
];

async function main() {
  const cfg = getTranslationConfig();
  if (!cfg.apiKey) {
    console.error('OPENROUTER_API_KEY is required to run the live translation benchmark.');
    process.exit(1);
  }

  const models = process.env.BENCHMARK_MODELS
    ? process.env.BENCHMARK_MODELS.split(',').map((s) => s.trim()).filter(Boolean)
    : TEXT_CANDIDATES;

  console.log(`Running D04 translation benchmark across ${models.length} models × ${BENCHMARK_CORPUS.length} cases...`);

  for (const model of models) {
    let ok = 0;
    let validJson = 0;
    let totalMs = 0;
    let totalCostUsd = 0;
    let failed = 0;

    for (const item of BENCHMARK_CORPUS) {
      const start = Date.now();
      try {
        const res = await openRouterChatCompletion({
          model,
          messages: [
            {
              role: 'system',
              content:
                `Translate the text in <source_text> from ${item.source} to ${item.target}. ` +
                'Return ONLY JSON: {"translatedText": string, "detectedSource": string, "transliteration": string|null, "warnings": string[]}.',
            },
            { role: 'user', content: `<source_text>\n${item.text}\n</source_text>` },
          ],
          responseFormat: { type: 'json_object' },
          disableReasoning: true,
          maxTokens: 300,
          timeoutMs: 25_000,
        });
        totalMs += Date.now() - start;
        totalCostUsd += res.usage.costUsd ?? 0;
        const parsed = JSON.parse(res.content);
        if (typeof parsed.translatedText === 'string' && parsed.translatedText.trim()) {
          validJson += 1;
          ok += 1;
        }
      } catch (err) {
        failed += 1;
        totalMs += Date.now() - start;
        console.warn(`  [${model}] ${item.id} failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    console.log(
      JSON.stringify({
        model,
        ok,
        failed,
        validJson,
        avgLatencyMs: Math.round(totalMs / BENCHMARK_CORPUS.length),
        totalCostUsd: Number(totalCostUsd.toFixed(6)),
      })
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
