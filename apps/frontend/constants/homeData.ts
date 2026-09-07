import {
  CalendarDays,
  CloudSun,
  Compass,
  Hotel,
  Landmark,
  Languages,
  MapPinned,
  UtensilsCrossed,
} from "lucide-react-native";

export const STATS = [
  {
    id: "1",
    number: "500+",
    title: "Destinations",
    color: "#FF6B35",
  },
  {
    id: "2",
    number: "300+",
    title: "Recipes",
    color: "#22C55E",
  },
  {
    id: "3",
    number: "22",
    title: "Languages",
    color: "#3B82F6",
  },
  {
    id: "4",
    number: "28",
    title: "States",
    color: "#A855F7",
  },
];

export const FEATURES = [
  {
    id: "1",
    title: "AI Trip Planner",
    subtitle: "Powered by AI",
    icon: Compass,
    color: "#FF6B35",
    route: "/trip-preferences",
  },
  {
    id: "2",
    title: "Food Guide",
    subtitle: "300+ Recipes",
    icon: UtensilsCrossed,
    color: "#22C55E",
    route: "/(tabs)/food",
  },
  {
    id: "3",
    title: "Festivals",
    subtitle: "100+ Festivals",
    icon: CalendarDays,
    color: "#A855F7",
    route: "/(tabs)/festivals",
  },
  {
    id: "4",
    title: "History",
    subtitle: "Ancient to Modern",
    icon: Landmark,
    color: "#3B82F6",
    route: "/(tabs)/history",
  },
  {
    id: "5",
    title: "Hotels",
    subtitle: "Best stays",
    icon: Hotel,
    color: "#EC4899",
    route: "/trip-preferences",
  },
  {
    id: "6",
    title: "Weather",
    subtitle: "Live forecasts",
    icon: CloudSun,
    color: "#F59E0B",
    route: "/map",
  },
  {
    id: "7",
    title: "Places",
    subtitle: "500+ Destinations",
    icon: MapPinned,
    color: "#14B8A6",
    route: "/map",
  },
  {
    id: "8",
    title: "Languages",
    subtitle: "22 Languages",
    icon: Languages,
    color: "#6366F1",
    route: "/guide-selector",
  },
];
