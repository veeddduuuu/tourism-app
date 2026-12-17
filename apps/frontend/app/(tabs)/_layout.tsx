import { EDITORIAL } from "../../constants/colors";
import { View, useWindowDimensions } from "react-native";
import { Tabs, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Compass, Home, Luggage } from "lucide-react-native";
import COLORS from "../../constants/colors";
import GuideCompanion from "../../components/guide/GuideCompanion";
import AnimatedTabBar from "../../components/home/AnimatedTabBar";

export default function TabLayout() {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const wide = useWindowDimensions().width >= 1000;
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <AnimatedTabBar {...props} wide={wide} />}
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarPosition: wide ? "left" : "bottom",
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: EDITORIAL.muted,
          sceneStyle: { backgroundColor: COLORS.background },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ color, size }) => <Home color={color} size={size} />,
          }}
        />

        <Tabs.Screen
          name="explore"
          options={{
            title: "Explore",
            tabBarIcon: ({ color, size }) => <Compass color={color} size={size} />,
          }}
        />

        <Tabs.Screen
          name="my-trips"
          options={{
            title: "My Trips",
            tabBarIcon: ({ color, size }) => <Luggage color={color} size={size} />,
          }}
        />

        <Tabs.Screen name="ai-plan" options={{ title: "AI Plan", href: null }} />
        <Tabs.Screen name="translate" options={{ title: "Translate", href: null }} />
        <Tabs.Screen name="profile" options={{ title: "Profile", href: null }} />

        <Tabs.Screen name="food" options={{ title: "Food", href: null }} />
        <Tabs.Screen name="festivals" options={{ title: "Festivals", href: null }} />
        <Tabs.Screen name="history" options={{ title: "History", href: null }} />
      </Tabs>

      {(isHome || pathname === "/explore") && <StatusBar style="dark" />}
      {pathname === "/explore" && <GuideCompanion />}
    </View>
  );
}
