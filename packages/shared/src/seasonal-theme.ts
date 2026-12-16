/**
 * Sezónna téma portálu a aplikácie (zima, jar, leto, jeseň). Režim nastavuje vedenie v Nastaveniach:
 * AUTO = podľa dátumu, konkrétna sezóna = vždy zapnutá, OFF = bez témy.
 */
export const THEME_MODES = ['AUTO', 'WINTER', 'CHRISTMAS', 'NEWYEAR', 'NEWYEARDAY', 'SPRING', 'SUMMER', 'AUTUMN', 'OFF'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export type ThemeSeason = 'WINTER' | 'CHRISTMAS' | 'NEWYEAR' | 'NEWYEARDAY' | 'SPRING' | 'SUMMER' | 'AUTUMN';

export const THEME_LABELS_SK: Record<ThemeMode, string> = {
  AUTO: 'Automaticky podľa dátumu',
  WINTER: 'Zima',
  CHRISTMAS: 'Vianoce',
  NEWYEAR: 'Silvester',
  NEWYEARDAY: 'Nový rok (1. január)',
  SPRING: 'Jar',
  SUMMER: 'Leto',
  AUTUMN: 'Jeseň',
  OFF: 'Vypnuté (bez témy)',
};

/** Témy, ktoré sú už hotové (ostatné pribudnú postupne; v automatike sa pre ne téma zatiaľ nezapne). */
export const IMPLEMENTED_THEMES: readonly ThemeSeason[] = ['WINTER', 'CHRISTMAS', 'NEWYEAR', 'NEWYEARDAY', 'SPRING', 'SUMMER', 'AUTUMN'];

/** Vianočný motív sa v automatike zapína len na Štedrý deň (24. 12.) podľa času v Bratislave. */
export const CHRISTMAS_MONTH = 12;
export const CHRISTMAS_DAY = 24;
/** Silvestrovský motív sa v automatike zapína len 31. 12. */
export const NEWYEAR_DAY = 31;
/** Novoročný motív sa v automatike zapína len 1. 1. */
export const NEWYEARDAY_MONTH = 1;
export const NEWYEARDAY_DAY = 1;

/** Sezóna podľa mesiaca v Bratislave: zima dec–feb (24. 12. Vianoce), jar mar–máj, leto jún–aug, jeseň sep–nov. */
export function themeSeasonForDate(date: Date = new Date()): ThemeSeason {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Bratislava', month: 'numeric', day: 'numeric' }).formatToParts(date);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  const day = Number(parts.find((p) => p.type === 'day')?.value);
  if (month === CHRISTMAS_MONTH && day === CHRISTMAS_DAY) return 'CHRISTMAS';
  if (month === CHRISTMAS_MONTH && day === NEWYEAR_DAY) return 'NEWYEAR';
  if (month === NEWYEARDAY_MONTH && day === NEWYEARDAY_DAY) return 'NEWYEARDAY';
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
