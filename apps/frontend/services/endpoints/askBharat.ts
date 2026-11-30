import type { AskBharatAnswer, AskBharatRequest } from '@aaroh/shared';
import { apiPost } from '../http';
export function askBharat(input: AskBharatRequest): Promise<AskBharatAnswer> {
  return apiPost<AskBharatAnswer>('/ask-bharat', input);
}
