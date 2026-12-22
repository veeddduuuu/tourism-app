import { useAppLanguage } from "../providers/AppLanguageProvider";
import { utilityStyles as s } from "../components/common/utilityStyles";
import Text from "../components/common/ReadableText";
import React from "react";
import { Image, Linking, View } from "react-native";
import JourneyScreen, { Action } from "../components/common/JourneyScreen";
import { CURATED_MEDIA, HISTORIC_TAJ } from "../constants/curatedMedia";

export default function CreditsScreen() {
  const { t } = useAppLanguage();
  const [failed, setFailed] = React.useState("");
  function open(url: string) {
    setFailed("");
    Linking.openURL(url).catch(() => setFailed(url));
  }
  return (
    <JourneyScreen
      light
      parent="/profile"
      title={t("screenPhotoCredits")}
      intro={t("screenMeetThePhotographersAndCheckHowEach")}
    >
      <View style={s.row}>
        {[...CURATED_MEDIA, HISTORIC_TAJ].map((media) => (
          <View
            key={media.id}
            style={[s.panel, { flexShrink: 1, flexBasis: 290, flexGrow: 1, maxWidth: 510 }]}
          >
            <Image
              accessibilityLabel={media.place}
              source={media.image}
              style={{ height: 190, width: "100%", borderRadius: 14 }}
              resizeMode="cover"
            />
            <Text style={s.tag}>{media.state.toUpperCase()}</Text>
            <Text style={s.heading}>{media.place}</Text>
            <Text style={s.muted}>
              Photograph: {media.author} · {media.license}
            </Text>
            <View style={s.row}>
              <Action
                title={t("screenViewSource")}
                onPress={() => {
                  open(media.sourceUrl);
                }}
              />
              <Action
                title={t("screenReadLicense")}
                onPress={() => {
                  open(media.licenseUrl);
                }}
              />
            </View>
            {[media.sourceUrl, media.licenseUrl].includes(failed) && (
              <Text accessibilityRole="alert" style={s.muted}>
                {t("screenCouldnTOpenTheLinkCheckYour")}</Text>
            )}
          </View>
        ))}
      </View>
      <Text style={s.muted}>
        {t("screenImagesAreUsedAtThumbnailResolutionUi")}</Text>
    </JourneyScreen>
  );
}
