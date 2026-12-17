import { getGroq } from './groq';
import { DEFAULT_GROQ_MODEL, reasoningParams } from '../utils/groqParams';

export class TranslationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TranslationError';
  }
}

/**
 * Translates text from sourceLang to targetLang using Groq.
 */
export async function translateText(text: string, sourceLang: string, targetLang: string): Promise<string> {
  try {
    const prompt = `Translate the following text from ${sourceLang} to ${targetLang}. Return ONLY the translated text, with no markdown, no quotes, and no preamble:\n\n${text}`;
    
    const model = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL;
    const completion = await getGroq().chat.completions.create({
      model,
      ...reasoningParams(model),
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 1024,
      temperature: 0.1,
    });
    
    const translated = completion.choices[0]?.message?.content?.trim();
    if (translated) {
      return translated;
    }
  } catch (err) {
    console.error(`[translation] Groq translation failed for ${sourceLang} -> ${targetLang}:`, err);
  }
  
  throw new TranslationError('Translation service failed.');
}
