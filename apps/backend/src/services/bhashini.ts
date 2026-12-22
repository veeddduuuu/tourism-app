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
      target: z.string().nullish(),
    })).nullish(),
  })),
});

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
  const translation = output[0]?.target?.trim();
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
