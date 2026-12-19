import {
  Building2,
  Film,
  Landmark,
  Palette,
  Store,
  Utensils,
} from 'lucide-react-native';
import { GUIDE as G } from '../../constants/colors';
import type { TrailTheme } from '../../lib/trails';

export const THEME_META: Record<
  TrailTheme,
  {
    label: string;
    accent: string;
    badgeBg: string;
    Icon: typeof Landmark;
  }
> = {
  heritage: {
    label: 'Heritage',
    accent: G.action,
    badgeBg: G.subtle,
    Icon: Landmark,
  },
  food: {
    label: 'Food',
    accent: G.emphasis,
    badgeBg: '#F9ECE6',
    Icon: Utensils,
  },
  market: {
    label: 'Markets',
    accent: G.warning,
    badgeBg: '#FAEDD5',
    Icon: Store,
  },
  cinema: {
    label: 'Cinema',
    accent: '#23325D',
    badgeBg: '#E9ECF5',
    Icon: Film,
  },
  architecture: {
    label: 'Architecture',
    accent: G.action,
    badgeBg: G.subtle,
    Icon: Building2,
  },
  textile: {
    label: 'Textiles',
    accent: G.emphasis,
    badgeBg: '#F9ECE6',
    Icon: Palette,
  },
};
