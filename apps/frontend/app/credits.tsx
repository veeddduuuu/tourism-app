import { utilityStyles as s } from "../components/common/utilityStyles";
import Text from "../components/common/ReadableText";
import React from "react";
import { Image, Linking, View } from "react-native";
import JourneyScreen, { Action } from "../components/common/JourneyScreen";
import { CURATED_MEDIA, HISTORIC_TAJ } from "../constants/curatedMedia";

export default function CreditsScreen() {
  const [failed, setFailed] = React.useState("");
  function open(url: string) {
    setFailed("");
    Linking.openURL(url).catch(() => setFailed(url));
  }
  return (
    <JourneyScreen
      light
      parent="/profile"
      title="Photo credits"
      intro="Meet the photographers and check how each image can be reused."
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
                title="View source ↗"
                onPress={() => {
                  open(media.sourceUrl);
                }}
              />
              <Action
                title="Read license ↗"
                onPress={() => {
                  open(media.licenseUrl);
                }}
              />
            </View>
            {[media.sourceUrl, media.licenseUrl].includes(failed) && (
              <Text accessibilityRole="alert" style={s.muted}>
                Couldn’t open the link. Check your connection and try again.
              </Text>
            )}
          </View>
        ))}
      </View>
      <Text style={s.muted}>
        Images are used at thumbnail resolution. UI cropping and dark overlays are display treatments. A
        historic image and a modern image of the Taj Mahal were taken from different viewpoints; they are not
        aligned reconstructions.
      </Text>
    </JourneyScreen>
  );
}
