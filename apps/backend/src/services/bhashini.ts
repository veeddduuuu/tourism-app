import { z } from 'zod';

const indicTrans = 'ai4bharat/indictrans-v2-all-gpu--t4';
const iiitHyderabad = 'bhashini/iiith/nmt-all';
const iiitLanguages = new Set(['brx', 'mai', 'pa', 'ur']);

export function getBhashiniTranslationModel(source: string, target: string): string {
  return iiitLanguages.has(source) || iiitLanguages.has(target) ? iiitHyderabad : indicTrans;
}

const translationSchema = z.object({
  pipelineResponse: z.array(z.object({
    taskType: z.string(),
    output: z.array(z.object({ target: z.string().trim().min(1) })).nullish(),
  })),
});

export async function bhashiniTranslate(
  params: { key: string; source: string; target: string; text: string; timeoutMs: number }
): Promise<string> {
  const { key, source, target, text, timeoutMs } = params;
  const response = await fetch('https://dhruva-api.bhashini.gov.in/services/inference/pipeline', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Authorization: key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      pipelineTasks: [{
        taskType: 'translation',
        config: {
          language: { sourceLanguage: source, targetLanguage: target },
          serviceId: getBhashiniTranslationModel(source, target),
        },
      }],
      inputData: { input: [{ source: text }] },
    }),
  });

  if (!response.ok) throw new Error(`BHASHINI translation returned HTTP ${response.status}`);
  const payload = translationSchema.safeParse(await response.json());
  const translation = payload.success
    ? payload.data.pipelineResponse.find(({ taskType }) => taskType === 'translation')?.output?.[0]?.target
    : undefined;
  if (!translation) throw new Error('BHASHINI returned no translation');
  return translation;
}
