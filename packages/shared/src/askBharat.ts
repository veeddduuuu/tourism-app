export type AskBharatCategory =
  | 'local_customs'
  | 'food'
  | 'historical_context'
  | 'festival_dates';

export type AskBharatProvenance =
  | 'reviewed_catalog'
  | 'conflict'
  | 'unsupported';

export interface AskBharatSuggestion {
  question: string;
  city: string;
  place?: string;
  category: AskBharatCategory;
}

export interface AskBharatLocalityCoverage {
  city: string;
  state: string;
  categories: AskBharatCategory[];
  suggestions: AskBharatSuggestion[];
}

export interface AskBharatSuggestionsResponse {
  corpusVersion: string;
  localities: AskBharatLocalityCoverage[];
  suggestions: AskBharatSuggestion[];
}

export interface AskBharatRequest {
  question: string;
  city: string;
  place?: string;
  date?: string;
  language?: string;
}

export interface AskBharatAnswer {
  status: 'answered' | 'unknown' | 'conflict' | 'unsupported_language';
  provenance?: AskBharatProvenance;
  category?: AskBharatCategory;
  message: string;
  question: string;
  context: { city: string; place?: string; date?: string };
  language: 'en';
  corpusVersion: string;
  facts: { text: string; citationIds: string[] }[];
  explanation: string | null;
  tips?: string[];
  followUps?: string[];
  suggestedQuestions?: AskBharatSuggestion[];
  citations: {
    id: string;
    title: string;
    publisher: string;
    url: string;
    section: string;
    reviewedAt: string;
    accessNote?: string;
  }[];
}
