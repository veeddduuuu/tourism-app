import { View } from "react-native";
import { Tabs } from "expo-router";
import { Compass, Home, Languages, Sparkles, User } from "lucide-react-native";
import COLORS from "../../constants/colors";
import GuideCompanion from "../../components/guide/GuideCompanion";
import AnimatedTabBar from "../../components/home/AnimatedTabBar";

/**
 * Five primary tabs (spec §4.1): Home, Explore, AI Plan, Translate, Profile.
 * Food, festivals and history stay inside the tab navigator as Explore pages
 * (hidden from the bar) so the bar and the guide companion stay visible.
 */
export default function TabLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <AnimatedTabBar {...props} />}
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: "#A1A1AA",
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
          name="ai-plan"
          options={{
            title: "AI Plan",
            tabBarIcon: ({ color, size }) => <Sparkles color={color} size={size} />,
          }}
        />

        <Tabs.Screen
          name="translate"
          options={{
            title: "Translate",
            tabBarIcon: ({ color, size }) => <Languages color={color} size={size} />,
          }}
        />

        <Tabs.Screen
          name="profile"
          options={{
            title: "Profile",
            tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
          }}
        />

        <Tabs.Screen name="food" options={{ title: "Food", href: null }} />
        <Tabs.Screen name="festivals" options={{ title: "Festivals", href: null }} />
        <Tabs.Screen name="history" options={{ title: "History", href: null }} />
      </Tabs>

      <GuideCompanion />
    </View>
  );
}
