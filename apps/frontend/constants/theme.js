export const MONO_COLORS = {
  outerFrame: '#050505',
  outerGlow: 'rgba(255, 255, 255, 0.16)',
  canvas: '#FFFFFF',
  surfaceMuted: '#FAFAFA',
  surfaceSubtle: '#F5F5F5',
  borderHairline: '#E5E5E5',
  borderInteractive: '#D4D4D4',
  borderFocus: '#0A0A0A',
  textPrimary: '#0A0A0A',
  textSecondary: '#525252',
  textMuted: '#737373',
  primaryBg: '#0A0A0A',
  primaryPressed: '#262626',
  primaryText: '#FFFFFF',
  foundBg: '#171717',
  foundText: '#FFFFFF',
  backdrop: 'rgba(5, 5, 5, 0.55)',
};

export const SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 };
export const RADII = { sm: 8, md: 12, lg: 16, sheet: 28, pill: 999 };
export const MIN_TOUCH_SIZE = 48;

export const TYPOGRAPHY = {
  header: { fontFamily: 'Poppins_600SemiBold', fontSize: 20, lineHeight: 28, letterSpacing: -0.3 },
  title: { fontFamily: 'Poppins_600SemiBold', fontSize: 16, lineHeight: 22 },
  body: { fontFamily: 'Poppins_400Regular', fontSize: 14, lineHeight: 20 },
  bodyTabular: {
    fontFamily: 'Poppins_400Regular',
    fontSize: 14,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  label: { fontFamily: 'Poppins_500Medium', fontSize: 12, lineHeight: 16 },
  eyebrow: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 11, lineHeight: 16 },
};

export function useAppTheme() {
  return {
    colors: MONO_COLORS,
    spacing: SPACING,
    radii: RADII,
    typography: TYPOGRAPHY,
    minTouch: MIN_TOUCH_SIZE,
  };
}
