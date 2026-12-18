import { View, useWindowDimensions } from "react-native";
import { Tabs, usePathname } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { Compass, Home, Luggage, UserRound, Wrench } from "lucide-react-native";
import GuideCompanion from "../../components/guide/GuideCompanion";
import AnimatedTabBar from "../../components/home/AnimatedTabBar";
import { GUIDE } from "../../constants/colors";
import { primaryTabs } from "../../constants/navigation";

const tabs = {
  index: { title: "Home", Icon: Home },
  explore: { title: "Explore", Icon: Compass },
  "my-trips": { title: "Trips", Icon: Luggage },
  tools: { title: "Tools", Icon: Wrench },
  profile: { title: "You", Icon: UserRound },
};

export default function TabLayout() {
  const pathname = usePathname();
  const focused = useIsFocused();
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 1000 && width / fontScale >= 700;
  const light = ["/", "/explore", "/tools", "/food", "/festivals", "/history", "/my-trips", "/profile"].includes(pathname);
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <AnimatedTabBar {...props} wide={wide} />}
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarPosition: wide ? "left" : "bottom",
          sceneStyle: { backgroundColor: GUIDE.canvas },
        }}
      >
        {primaryTabs.map(name => {
          const { title, Icon } = tabs[name];
          return <Tabs.Screen key={name} name={name} options={{
            title, tabBarIcon: ({ color, size }) => <Icon color={color} size={size} />,
          }} />;
        })}
        <Tabs.Screen name="ai-plan" options={{ href: null }} />
        <Tabs.Screen name="translate" options={{ href: null }} />
        <Tabs.Screen name="food" options={{ href: null }} />
        <Tabs.Screen name="festivals" options={{ href: null }} />
        <Tabs.Screen name="history" options={{ href: null }} />
      </Tabs>
      {focused && <StatusBar style={light ? "dark" : "light"} />}
      {pathname === "/explore" && <GuideCompanion />}
    </View>
  );
}
