import path from 'node:path';
import dotenv from 'dotenv';
import { LANGUAGE_REGISTRY } from '../services/languages';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const inferenceUrl = 'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';
const indicTrans = 'ai4bharat/indictrans-v2-all-gpu--t4';
const iiitHyderabad = 'bhashini/iiith/nmt-all';
const additionalLanguages = new Set(['brx', 'mai', 'pa', 'ur']);
const travelPhrase = 'Where is the nearest railway station?';

type ProbeResult = { ok: true; text: string } | { ok: false; reason: string };

async function probe(
  key: string, serviceId: string, sourceLanguage: string, targetLanguage: string, source: string
): Promise<ProbeResult> {
  try {
    const response = await fetch(inferenceUrl, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: { Authorization: key, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        pipelineTasks: [{ taskType: 'translation', config: { language: { sourceLanguage, targetLanguage }, serviceId } }],
        inputData: { input: [{ source }] },
      }),
    });
    if (!response.ok) return { ok: false, reason: `HTTP ${response.status}` };

    const payload = await response.json() as {
      pipelineResponse?: { taskType?: string; output?: { target?: unknown }[] }[];
    } | null;
    const text = payload?.pipelineResponse?.find((task) => task.taskType === 'translation')?.output?.[0]?.target;
    if (typeof text !== 'string' || !text.trim()) return { ok: false, reason: 'missing translation' };
    if (text.trim().normalize() === source.trim().normalize()) return { ok: false, reason: 'unchanged output' };
    return { ok: true, text };
  } catch {
    return { ok: false, reason: 'request or response error' };
  }
}

async function main() {
  const key = process.env.BHASHINI_INFERENCE_KEY?.trim();
  if (!key) {
    console.error('Set BHASHINI_INFERENCE_KEY to run the live coverage check.');
    process.exitCode = 1;
    return;
  }

  const describe = (result: ProbeResult) => result.ok ? 'output received' : result.reason;
  let roundTrips = 0;
  const languages = LANGUAGE_REGISTRY.filter(({ code }) => code !== 'en');
  for (const { code } of languages) {
    const serviceId = additionalLanguages.has(code) ? iiitHyderabad : indicTrans;
    const outward = await probe(key, serviceId, 'en', code, travelPhrase);
    if (!outward.ok) {
      console.log(`en → ${code}: ${describe(outward)} | ${code} → en: skipped | ${serviceId}`);
      continue;
    }
    const inward = await probe(key, serviceId, code, 'en', outward.text);
    console.log(`en → ${code}: ${describe(outward)} | ${code} → en: ${describe(inward)} | ${serviceId}`);
    if (inward.ok) roundTrips++;
  }

  console.log(`Round-trip smoke coverage: ${roundTrips}/${languages.length}. Translation quality requires separate review.`);
  if (roundTrips !== languages.length) process.exitCode = 1;
}

void main();
