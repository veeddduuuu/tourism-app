import { View } from "react-native";
import { MONTHS } from "../../constants/festivalArt";
import { Choice } from "../discovery/CultureControls";
import { guideStyles as s } from "../common/JourneyScreen";
import Text from "../common/ReadableText";

export default function MonthSelector({ value, onChange }: {
  value: number | null; onChange: (month: number | null) => void;
}) {
  const current = new Date().getMonth() + 1;
  return <View style={s.group}>
    <Text style={s.body}>Month · {value ? MONTHS[value - 1] : "All year"}</Text>
    <View style={s.row}>
      <Choice label="All months" selected={value === null} onPress={() => onChange(null)}>All</Choice>
      {MONTHS.map((name, i) => <Choice key={name} label={name} selected={value === i + 1}
        onPress={() => onChange(i + 1)}>{name.slice(0, 3)}{current === i + 1 ? " •" : ""}</Choice>)}
    </View>
  </View>;
}
