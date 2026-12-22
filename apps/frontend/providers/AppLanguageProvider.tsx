import { getLanguage } from "@aaroh/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import LanguageSelection from "../components/language/LanguageSelection";
import { GUIDE } from "../constants/colors";
import { getPref, setPref } from "../lib/prefs";
import catalogs from "../components/language/catalogs.json";
import onboarding from "../components/language/onboarding.json";
import errors from "../components/language/errors.json";
import map from "../components/language/map.json";
import secondary from "../components/language/secondary.json";
import screens from "../components/language/screens.json";
import translation from "../components/language/translate.json";

type Message = keyof typeof catalogs.en | keyof typeof onboarding.en | keyof typeof translation.en | keyof typeof screens.en | keyof typeof secondary.en | keyof typeof map.en | keyof typeof errors.en;
const english: Record<Message, string> = { ...catalogs.en, ...onboarding.en, ...translation.en, ...screens.en, ...secondary.en, ...map.en, ...errors.en };
const catalogsByScreen: Record<string, Partial<Record<Message, string>>>[] = [
  catalogs, onboarding, translation, screens, secondary, map, errors,
];
const catalogByLanguage = Object.fromEntries(
  Object.keys(catalogs).map(code => [code, Object.assign(
    {} as Partial<Record<Message, string>>,
    ...catalogsByScreen.map(catalog => catalog[code]),
  )])
);
const preferenceKey = "app_language";

type AppLanguage = {
  language: string;
  direction: "ltr" | "rtl";
  setLanguage: (code: string) => Promise<void>;
  t: (message: Message) => string;
};

const AppLanguageContext = createContext<AppLanguage | null>(null);

export function useAppLanguage() {
  const context = useContext(AppLanguageContext);
  if (!context) throw new Error("App language is unavailable outside AppLanguageProvider");
  return context;
}

export function appMessage(language: string, message: Message) {
  return catalogByLanguage[language]?.[message] ?? english[message];
}

export function AppLanguageProvider({ children }: { children: ReactNode }) {
  const [language, updateLanguage] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    void getPref(preferenceKey).then((value) => {
      if (active) updateLanguage(value && getLanguage(value) ? value : null);
    });
    return () => { active = false; };
  }, []);

  const setLanguage = useCallback(async (code: string) => {
    if (!getLanguage(code)) return;
    await setPref(preferenceKey, code);
    updateLanguage(code);
  }, []);

  const value = useMemo(() => ({
    language: language ?? "en",
    direction: getLanguage(language ?? "en")?.direction ?? "ltr",
    setLanguage,
    t: (message: Message) => appMessage(language ?? "en", message),
  }), [language, setLanguage]);

  if (language === undefined) return (
    <View style={{ flex: 1, justifyContent: "center", backgroundColor: GUIDE.canvas }}>
      <ActivityIndicator accessibilityLabel="Opening Aaroh" color={GUIDE.action} />
    </View>
  );

  return <AppLanguageContext.Provider value={value}>
    {language === null ? <LanguageSelection firstLaunch onConfirm={setLanguage} /> : children}
  </AppLanguageContext.Provider>;
}
