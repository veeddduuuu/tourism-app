import { z } from 'zod';

const indicTrans = 'ai4bharat/indictrans-v2-all-gpu--t4';
const iiitHyderabad = 'bhashini/iiith/nmt-all';
const iiitLanguages = new Set(['brx', 'mai', 'pa', 'ur']);

export function getBhashiniTranslationModel(source: string, target: string): string {
  return iiitLanguages.has(source) || iiitLanguages.has(target) ? iiitHyderabad : indicTrans;
}

const pipelineSchema = z.object({
  pipelineResponse: z.array(z.object({
    taskType: z.string(),
    output: z.array(z.object({
      source: z.string().nullish(),
      target: z.union([z.string(), z.array(z.string())]).nullish(),
      langPrediction: z.array(z.object({ langCode: z.string() })).nullish(),
    })).nullish(),
  })),
});

export function getBhashiniAsrModel(source: string) {
  return source === 'sa' ? 'bhashini/ai4bharat/conformer-multilingual-asr' : 'bhashini/bodhan/asr-transcribe-flex';
}

async function runPipeline(
  key: string,
  timeoutMs: number,
  taskType: string,
  config: object,
  inputData: object
) {
  const response = await fetch('https://dhruva-api.bhashini.gov.in/services/inference/pipeline', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Authorization: key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ pipelineTasks: [{ taskType, config }], inputData }),
  });
  if (!response.ok) throw new Error(`BHASHINI returned HTTP ${response.status}`);
  const payload = pipelineSchema.parse(await response.json());
  return payload.pipelineResponse.find((task) => task.taskType === taskType)?.output ?? [];
}

export async function bhashiniTranslate(
  params: { key: string; source: string; target: string; text: string; timeoutMs: number }
): Promise<string> {
  const { key, source, target, text, timeoutMs } = params;
  const output = await runPipeline(key, timeoutMs, 'translation', {
    language: { sourceLanguage: source, targetLanguage: target },
    serviceId: getBhashiniTranslationModel(source, target),
  }, { input: [{ source: text }] });
  const targetText = output[0]?.target;
  const translation = typeof targetText === 'string' ? targetText.trim() : undefined;
  if (!translation) throw new Error('BHASHINI returned no translation');
  return translation;
}

export async function bhashiniReadPhoto(
  key: string, source: string, imageContent: string, timeoutMs: number
): Promise<string> {
  const output = await runPipeline(key, timeoutMs, 'ocr', {
    language: { sourceLanguage: source },
    serviceId: 'bhashini/bodhan/indic-doc/ocr',
  }, { image: [{ imageContent }] });
  return output.map(({ source }) => source?.trim()).filter(Boolean).join('\n');
}

export async function bhashiniDetectLanguage(key: string, text: string, timeoutMs: number) {
  const output = await runPipeline(key, timeoutMs, 'txt-lang-detection', {
    serviceId: 'bhashini/indic-lang-detection-all',
  }, { input: [{ source: text }] });
  return output[0]?.langPrediction?.[0]?.langCode.trim().toLowerCase();
}

export async function bhashiniRomanize(key: string, source: string, text: string, timeoutMs: number) {
  const output = await runPipeline(key, timeoutMs, 'transliteration', {
    language: { sourceLanguage: source, targetLanguage: 'en' },
    serviceId: 'ai4bharat/indicxlit--cpu-fsv2',
    isSentence: true,
    numSuggestions: 1,
  }, { input: [{ source: text }] });
  const target = output[0]?.target;
  const romanized = (Array.isArray(target) ? target[0] : target)?.trim();
  return romanized && romanized !== text && /[a-z]/i.test(romanized) && !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(romanized)
    ? romanized : null;
}

export async function bhashiniTranscribe(params: {
  key: string; source: string; audioContent: string; audioFormat: string; timeoutMs: number;
}): Promise<string> {
  const { key, source, audioContent, audioFormat, timeoutMs } = params;
  const output = await runPipeline(key, timeoutMs, 'asr', {
    language: { sourceLanguage: source },
    serviceId: getBhashiniAsrModel(source),
    audioFormat,
  }, { audio: [{ audioContent }] });
  const transcript = output.map(({ source }) => source?.trim()).filter(Boolean).join(' ');
  if (!transcript) throw new Error('BHASHINI returned no transcript');
  return transcript;
}
