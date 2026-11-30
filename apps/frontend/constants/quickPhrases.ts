/**
 * Offline quick phrases for the Translate tab (spec §5.7).
 *
 * A small bundled English → Hindi list so a traveller can show or play a
 * common phrase with no network. Only standard, gender-neutral Hindi that
 * reads correctly without context belongs here; everything else goes through
 * the online translator. `translit` is a plain Latin reading aid (not IAST),
 * written the way a visitor would sound it out.
 */
export interface QuickPhrase {
  id: string;
  /** English source text. */
  en: string;
  /** Hindi in Devanagari. */
  hi: string;
  /** Latin transliteration of `hi`. */
  translit: string;
}

export const QUICK_PHRASE_SOURCE = "en";
export const QUICK_PHRASE_TARGET = "hi";

export const QUICK_PHRASES: readonly QuickPhrase[] = [
  { id: "hello", en: "Hello", hi: "नमस्ते", translit: "Namaste" },
  { id: "thank-you", en: "Thank you", hi: "धन्यवाद", translit: "Dhanyavaad" },
  {
    id: "excuse-me",
    en: "Excuse me / Sorry",
    hi: "माफ़ कीजिए",
    translit: "Maaf kijiye",
  },
  {
    id: "need-help",
    en: "I need help",
    hi: "मुझे मदद चाहिए",
    translit: "Mujhe madad chahiye",
  },
  {
    id: "toilet",
    en: "Where is the toilet?",
    hi: "शौचालय कहाँ है?",
    translit: "Shauchalay kahaan hai?",
  },
  {
    id: "how-much",
    en: "How much is this?",
    hi: "यह कितने का है?",
    translit: "Yah kitne ka hai?",
  },
  {
    id: "dont-understand",
    en: "I didn't understand",
    hi: "मुझे समझ नहीं आया",
    translit: "Mujhe samajh nahin aaya",
  },
  {
    // Literally "Do you know English?" — the natural, gender-neutral way to ask.
    id: "speak-english",
    en: "Do you speak English?",
    hi: "क्या आपको अंग्रेज़ी आती है?",
    translit: "Kya aapko angrezi aati hai?",
  },
  {
    id: "station",
    en: "Where is the railway station?",
    hi: "रेलवे स्टेशन कहाँ है?",
    translit: "Railway station kahaan hai?",
  },
  {
    id: "vegetarian",
    en: "Is this vegetarian?",
    hi: "क्या यह शाकाहारी है?",
    translit: "Kya yah shakahari hai?",
  },
  {
    id: "water",
    en: "Water, please",
    hi: "कृपया पानी दीजिए",
    translit: "Kripya paani dijiye",
  },
  {
    id: "doctor",
    en: "Please call a doctor",
    hi: "कृपया डॉक्टर को बुलाइए",
    translit: "Kripya doctor ko bulaiye",
  },
];
