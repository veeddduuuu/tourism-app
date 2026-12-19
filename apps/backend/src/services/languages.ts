/**
 * Centralized language registry for English plus all 22 scheduled Indian
 * languages. Capabilities are tracked separately for text translation,
 * speech-to-text (ASR) and device speech synthesis (TTS).
 *
 * Unbenchmarked capabilities stay marked `experimental` until verified
 * against real OpenRouter inference and human/reference review.
 */

export type LanguageDirection = 'ltr' | 'rtl';
export type TextCapabilityState = 'supported' | 'experimental' | 'unavailable';
export type AsrCapabilityState = 'supported' | 'experimental' | 'unavailable';
export type TtsCapabilityState = 'device_dependent';

export interface LanguageEntry {
  code: string;
  name: string;
  nativeName: string;
  locale: string;
  defaultScript: string;
  scripts: readonly string[];
  direction: LanguageDirection;
  capabilities: {
    text: TextCapabilityState;
    asr: AsrCapabilityState;
    tts: TtsCapabilityState;
  };
}

export const AUTO_DETECT_CODE = 'auto';

export const LANGUAGE_REGISTRY: readonly LanguageEntry[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    locale: 'en-IN',
    defaultScript: 'Latn',
    scripts: ['Latn'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    locale: 'hi-IN',
    defaultScript: 'Deva',
    scripts: ['Deva'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'as',
    name: 'Assamese',
    nativeName: 'অসমীয়া',
    locale: 'as-IN',
    defaultScript: 'Beng',
    scripts: ['Beng'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'bn',
    name: 'Bengali',
    nativeName: 'বাংলা',
    locale: 'bn-IN',
    defaultScript: 'Beng',
    scripts: ['Beng'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'brx',
    name: 'Bodo',
    nativeName: 'बड़ो',
    locale: 'brx-IN',
    defaultScript: 'Deva',
    scripts: ['Deva'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'doi',
    name: 'Dogri',
    nativeName: 'डोगरी',
    locale: 'doi-IN',
    defaultScript: 'Deva',
    scripts: ['Deva', 'Arab'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'gu',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    locale: 'gu-IN',
    defaultScript: 'Gujr',
    scripts: ['Gujr'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    locale: 'kn-IN',
    defaultScript: 'Knda',
    scripts: ['Knda'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'ks',
    name: 'Kashmiri',
    nativeName: 'کٲشُر / कॉशुर',
    locale: 'ks-IN',
    defaultScript: 'Arab',
    scripts: ['Arab', 'Deva'],
    direction: 'rtl',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'gom',
    name: 'Konkani',
    nativeName: 'कोंकणी',
    locale: 'gom-IN',
    defaultScript: 'Deva',
    scripts: ['Deva', 'Latn', 'Knda'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'mai',
    name: 'Maithili',
    nativeName: 'मैथिली',
    locale: 'mai-IN',
    defaultScript: 'Deva',
    scripts: ['Deva', 'Tirh'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    locale: 'ml-IN',
    defaultScript: 'Mlym',
    scripts: ['Mlym'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'mni',
    name: 'Manipuri (Meitei)',
    nativeName: 'ꯃꯩꯇꯩꯂꯣꯟ / মৈতৈলোন্',
    locale: 'mni-IN',
    defaultScript: 'Mtei',
    scripts: ['Mtei', 'Beng'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'mr',
    name: 'Marathi',
    nativeName: 'मराठी',
    locale: 'mr-IN',
    defaultScript: 'Deva',
    scripts: ['Deva'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'ne',
    name: 'Nepali',
    nativeName: 'नेपाली',
    locale: 'ne-IN',
    defaultScript: 'Deva',
    scripts: ['Deva'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'or',
    name: 'Odia',
    nativeName: 'ଓଡ଼ିଆ',
    locale: 'or-IN',
    defaultScript: 'Orya',
    scripts: ['Orya'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'pa',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    locale: 'pa-IN',
    defaultScript: 'Guru',
    scripts: ['Guru', 'Arab'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'sa',
    name: 'Sanskrit',
    nativeName: 'संस्कृतम्',
    locale: 'sa-IN',
    defaultScript: 'Deva',
    scripts: ['Deva'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'sat',
    name: 'Santali',
    nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ',
    locale: 'sat-IN',
    defaultScript: 'Olck',
    scripts: ['Olck', 'Deva', 'Beng'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'sd',
    name: 'Sindhi',
    nativeName: 'سنڌي / सिन्धी',
    locale: 'sd-IN',
    defaultScript: 'Arab',
    scripts: ['Arab', 'Deva'],
    direction: 'rtl',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    locale: 'ta-IN',
    defaultScript: 'Taml',
    scripts: ['Taml'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    locale: 'te-IN',
    defaultScript: 'Telu',
    scripts: ['Telu'],
    direction: 'ltr',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
  {
    code: 'ur',
    name: 'Urdu',
    nativeName: 'اردو',
    locale: 'ur-IN',
    defaultScript: 'Arab',
    scripts: ['Arab'],
    direction: 'rtl',
    capabilities: { text: 'experimental', asr: 'experimental', tts: 'device_dependent' },
  },
];

const BY_CODE = new Map<string, LanguageEntry>(
  LANGUAGE_REGISTRY.map((entry) => [entry.code, entry])
);

/** Backward-compatible map of ISO 639 language codes to English names. */
export const SUPPORTED_LANGUAGES: Record<string, string> = Object.fromEntries(
  LANGUAGE_REGISTRY.map((entry) => [entry.code, entry.name])
);

export function getLanguage(code: string): LanguageEntry | undefined {
  return BY_CODE.get(code.trim().toLowerCase());
}

export function isSupportedLanguage(code: string): boolean {
  return BY_CODE.has(code.trim().toLowerCase());
}

export function isValidSourceLanguage(code: string): boolean {
  const normalized = code.trim().toLowerCase();
  return normalized === AUTO_DETECT_CODE || BY_CODE.has(normalized);
}

export function isRtlLanguage(code: string): boolean {
  return getLanguage(code)?.direction === 'rtl';
}

export function expectsRomanTransliteration(targetCode: string): boolean {
  const entry = getLanguage(targetCode);
  return Boolean(entry && entry.defaultScript !== 'Latn');
}
