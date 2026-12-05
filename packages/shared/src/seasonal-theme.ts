/**
 * Sezónna téma portálu a aplikácie (zima, jar, leto, jeseň). Režim nastavuje vedenie v Nastaveniach:
 * AUTO = podľa dátumu, konkrétna sezóna = vždy zapnutá, OFF = bez témy.
 */
export const THEME_MODES = ['AUTO', 'WINTER', 'SPRING', 'SUMMER', 'AUTUMN', 'OFF'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export type ThemeSeason = 'WINTER' | 'SPRING' | 'SUMMER' | 'AUTUMN';

export const THEME_LABELS_SK: Record<ThemeMode, string> = {
  AUTO: 'Automaticky podľa dátumu',
  WINTER: 'Zima',
  SPRING: 'Jar',
  SUMMER: 'Leto',
  AUTUMN: 'Jeseň',
  OFF: 'Vypnuté (bez témy)',
};

/** Témy, ktoré sú už hotové (ostatné pribudnú postupne; v automatike sa pre ne téma zatiaľ nezapne). */
export const IMPLEMENTED_THEMES: readonly ThemeSeason[] = ['WINTER', 'SPRING', 'SUMMER', 'AUTUMN'];

/** Sezóna podľa mesiaca v Bratislave: zima dec–feb, jar mar–máj, leto jún–aug, jeseň sep–nov. */
export function themeSeasonForDate(date: Date = new Date()): ThemeSeason {
  const month = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Bratislava', month: 'numeric' }).format(date));
  if (month === 12 || month <= 2) return 'WINTER';
  if (month <= 5) return 'SPRING';
  if (month <= 8) return 'SUMMER';
  return 'AUTUMN';
}

/** Ktorá téma sa má zobraziť (null = žiadna): OFF → nič, AUTO → podľa dátumu, inak zvolená; len hotové témy. */
export function resolveThemeSeason(mode: ThemeMode, date: Date = new Date()): ThemeSeason | null {
  if (mode === 'OFF') return null;
  const season = mode === 'AUTO' ? themeSeasonForDate(date) : mode;
  return IMPLEMENTED_THEMES.includes(season) ? season : null;
}

export function isThemeMode(v: unknown): v is ThemeMode {
  return typeof v === 'string' && (THEME_MODES as readonly string[]).includes(v);
}
