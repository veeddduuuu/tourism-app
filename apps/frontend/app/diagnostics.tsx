import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useEffect, useState } from "react";
import { Switch, View } from "react-native";
import JourneyScreen, { Action } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import { utilityStyles as s } from "../components/common/utilityStyles";
import { deviceConsent, saveConsent } from "../lib/deviceConsent";

export default function DiagnosticsScreen() {
  const { t } = useAppLanguage();
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState<boolean>();
  useEffect(() => {
    deviceConsent()
      .then(setEnabled)
      .catch(() => setNotice("Couldn’t read your choice. Sharing is off for now."))
      .finally(() => setBusy(false));
  }, []);
  async function toggle(value: boolean) {
    setBusy(true);
    try {
      await saveConsent(value);
      setEnabled(value);
      setRetry(undefined);
      setNotice("Saved on this device.");
    } catch {
      setEnabled(false);
      setRetry(value);
      setNotice(
        "Couldn’t save your choice. Sharing is off for this session. Try saving again before you leave.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <JourneyScreen
      light
      parent="/profile"
      title={t("screenPrivacy")}
      intro={t("screenChooseWhetherToShareAnonymousUsageInformation")}
    >
      <View style={s.panel}>
        <View style={[s.row, { alignItems: "center" }]}>
          <Text style={[s.heading, { flex: 1 }]}>{t("screenShareUsageData")}</Text>
          <Switch
            disabled={busy}
            accessibilityLabel={t("screenShareUsageData")}
            value={enabled}
            onValueChange={toggle}
          />
        </View>
        <Text style={s.muted}>
          {t("screenOffByDefaultOnlyActionsAndScreen")}</Text>
        <Text style={s.tag} accessibilityLiveRegion="polite">
          {busy ? t("screenChecking") : enabled ? t("screenSharingOn") : t("screenSharingOff")} {notice}
        </Text>
        {retry !== undefined && <Action title={t("tryAgain")} disabled={busy} onPress={() => toggle(retry)} />}
      </View>
    </JourneyScreen>
  );
}
