import { Platform } from 'react-native';

// Professional Blue Color Palette - Walkzy Brand
const primaryBlue = '#0066FF';
const primaryBlueDark = '#0052CC';
const primaryBlueLight = '#3385FF';

// Backgrounds - Clean and High Contrast
const cleanWhite = '#FFFFFF';
const softBlueGray = '#F0F2F5'; // Professional background gray/blue
const surfaceGray = '#F8F9FA';

// Dark Mode - Deep Indigo/Blue tones
const deepIndigo = '#0F172A'; // Very dark blue instead of black
const surfaceIndigo = '#1E293B';
const textIndigo = '#F1F5F9';

export const Colors = {
  light: {
    text: '#1E293B',
    background: cleanWhite,
    tint: primaryBlue,
    icon: '#64748B',
    tabIconDefault: '#64748B',
    tabIconSelected: primaryBlue,
    primary: primaryBlue,
    primaryDark: primaryBlueDark,
    primaryLight: primaryBlueLight,
    accent: '#007AFF',
    backgroundLight: softBlueGray, // Solid professional background
    border: '#E2E8F0',
    cardBackground: cleanWhite, // Solid white cards
    shadow: 'rgba(0, 0, 0, 0.08)',
    price: '#EF4444', // Keep price somewhat distinct, but let's use a nice red or blue
    discountBadge: '#F59E0B', // Amber for badges
  },
  dark: {
    text: textIndigo,
    background: deepIndigo,
    tint: primaryBlueLight,
    icon: '#94A3B8',
    tabIconDefault: '#94A3B8',
    tabIconSelected: primaryBlueLight,
    primary: primaryBlue,
    primaryDark: primaryBlueDark,
    primaryLight: primaryBlueLight,
    accent: '#3882FF',
    backgroundLight: '#171E2E',
    border: '#334155',
    cardBackground: surfaceIndigo,
    shadow: 'rgba(0, 0, 0, 0.3)',
    price: '#F87171',
    discountBadge: '#FBBF24',
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
