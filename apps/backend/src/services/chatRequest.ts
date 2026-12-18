import { z } from 'zod';
import { isSupportedLanguage } from './languages';

export const chatLanguage = z.string().refine(isSupportedLanguage).optional();
export const chatTurns = z.array(z.object({
  role: z.enum(['user','assistant']),
  content: z.string().trim().min(1).max(4000),
})).min(1).max(20).refine(turns => turns.at(-1)?.role === 'user');
