export type AccentTheme = 'teal' | 'ocean' | 'indigo' | 'forest';

export const ACCENT_THEME_KEY = 'ssrl_accent_theme';

export interface AccentThemeOption {
  id: AccentTheme;
  label: string;
  swatch: string;
  soft: string;
}

export const ACCENT_THEMES: AccentThemeOption[] = [
  { id: 'teal', label: 'Teal', swatch: '#0D9F8E', soft: '#D8F5F0' },
  { id: 'ocean', label: 'Ocean', swatch: '#1F6FB2', soft: '#E3EFFA' },
  { id: 'indigo', label: 'Indigo', swatch: '#4F46E5', soft: '#EEF0FF' },
  { id: 'forest', label: 'Forest', swatch: '#15803D', soft: '#E6F4EA' },
];

const VALID_ACCENTS: AccentTheme[] = ['teal', 'ocean', 'indigo', 'forest'];

export function loadAccentTheme(): AccentTheme {
  try {
    const raw = localStorage.getItem(ACCENT_THEME_KEY) as AccentTheme | null;
    if (raw && VALID_ACCENTS.includes(raw)) return raw;
  } catch {
    // Ignore storage errors
  }
  return 'teal';
}

export function saveAccentTheme(theme: AccentTheme): void {
  try {
    localStorage.setItem(ACCENT_THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function applyAccentTheme(theme: AccentTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.accent = theme;
}
