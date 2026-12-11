import { Redirect } from "expo-router";

export default function LegacyPlanner() {
  return <Redirect href={"/(tabs)/my-trips" as never} />;
}
