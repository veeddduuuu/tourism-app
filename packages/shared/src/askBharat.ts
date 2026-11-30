export interface AskBharatRequest { question: string; city: string; place?: string; language?: string }
export interface AskBharatAnswer {
  status: 'answered' | 'unknown' | 'conflict' | 'unsupported_language';
  message: string;
  question: string;
  context: { city: string; place?: string };
  language: 'en';
  corpusVersion: string;
  facts: { text: string; citationIds: string[] }[];
  explanation: string | null;
  citations: { id: string; title: string; publisher: string; url: string; section: string; reviewedAt: string; accessNote?: string }[];
}
