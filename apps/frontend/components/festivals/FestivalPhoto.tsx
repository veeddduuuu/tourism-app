import type { ImageSourcePropType } from "react-native";
import { FESTIVAL_IMAGES } from "../../constants/festivalArt";
import { CulturePhoto } from "../discovery/CultureControls";

const local: Record<string, ImageSourcePropType> = {
  "Ganesh Chaturthi": require("../../assets/images/festivals/ganesh.jpg"),
  "Gudi Padwa": require("../../assets/images/festivals/gudipadwa.jpg"),
  "Kala Ghoda Arts Festival": require("../../assets/images/festivals/kalaghoda.jpg"),
};

export default function FestivalPhoto({ name }: { name: string }) {
  const uri = FESTIVAL_IMAGES[name];
  return <CulturePhoto key={name} label={name} source={uri ? { uri } : local[name]} />;
}
