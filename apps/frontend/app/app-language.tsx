import { router } from "expo-router";
import LanguageSelection from "../components/language/LanguageSelection";
import { useAppLanguage } from "../providers/AppLanguageProvider";

export default function AppLanguageScreen() {
  const { language, setLanguage, t } = useAppLanguage();
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/profile");
  };
  return <LanguageSelection initial={language} copy={{ title: t("appLanguage"), confirm: t("continue") }}
    onCancel={close} onConfirm={async (code) => {
      await setLanguage(code);
      close();
    }} />;
}
