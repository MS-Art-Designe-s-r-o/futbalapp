/**
 * Sezónna téma portálu a aplikácie (zima, jar, leto, jeseň). Režim nastavuje vedenie v Nastaveniach:
 * AUTO = podľa dátumu, konkrétna sezóna = vždy zapnutá, OFF = bez témy.
 */
export const HOLIDAY_KEYS = ['THREEKINGS', 'VALENTINE', 'EASTER', 'STATE', 'MOTHERS', 'CHILDREN', 'ALLSAINTS', 'MIKULAS', 'HALLOWEEN'] as const;
export type HolidayKey = (typeof HOLIDAY_KEYS)[number];
export const THEME_MODES = ['AUTO', 'WINTER', 'CHRISTMAS', 'NEWYEAR', 'NEWYEARDAY', ...HOLIDAY_KEYS, 'SPRING', 'SUMMER', 'AUTUMN', 'OFF'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
export type ThemeSeason = 'WINTER' | 'CHRISTMAS' | 'NEWYEAR' | 'NEWYEARDAY' | HolidayKey | 'SPRING' | 'SUMMER' | 'AUTUMN';

/** Padajúce (alebo stúpajúce) symboly cez celú stránku: emoji, smer, veľkosť v px a počet na obrazovke. */
export interface HolidayEffect {
  glyphs: readonly string[];
  dir: 'down' | 'up';
  size: readonly [number, number];
  count: number;
}
/** Vzhľad a pozdrav sviatku. Farby hlavičky (od → do), zlatý/svetlý akcent a okraj; efekt null = bez padajúcich symbolov. */
export interface HolidayTheme {
  label: string;
  icon: string;
  from: string;
  to: string;
  accent: string;
  border: string;
  effect: HolidayEffect | null;
  title: string;
  text: string;
  button: string;
}

export const HOLIDAYS: Record<HolidayKey, HolidayTheme> = {
  THREEKINGS: {
    label: 'Traja králi (6. január)',
    icon: '👑',
    from: '#2a0f4a',
    to: '#5a2a82',
    accent: '#ffd166',
    border: '#ffd166',
    effect: { glyphs: ['✨', '⭐', '✨'], dir: 'down', size: [14, 22], count: 16 },
    title: 'Traja králi',
    text: 'FK Košická Nová Ves praje všetkým hráčom, rodičom a trénerom požehnaný sviatok Troch kráľov. Nech sa nám v novom roku darí v tréningoch aj v zápasoch.',
    button: 'Ďakujeme, aj vám 👑',
  },
  VALENTINE: {
    label: 'Valentín (14. február)',
    icon: '💝',
    from: '#4a0f2a',
    to: '#a3194f',
    accent: '#ff8fb8',
    border: '#ff8fb8',
    effect: { glyphs: ['❤️', '💗', '💖'], dir: 'up', size: [14, 24], count: 14 },
    title: 'Pekný Valentín!',
    text: 'FK Košická Nová Ves praje všetkým, ktorí milujú futbal a majú radi svojich blízkych, krásny Valentín.',
    button: 'Ďakujeme 💝',
  },
  EASTER: {
    label: 'Veľká noc (Veľký piatok – Veľkonočný pondelok)',
    icon: '🐣',
    from: '#1d4a2a',
    to: '#3f7d3a',
    accent: '#ffe27a',
    border: '#ffe27a',
    effect: { glyphs: ['🥚', '🐣', '🌷', '🥚'], dir: 'down', size: [16, 24], count: 12 },
    title: 'Veselú Veľkú noc!',
    text: 'FK Košická Nová Ves praje všetkým hráčom, rodičom a trénerom pokojné Veľkonočné sviatky, veľa radosti a pevné zdravie.',
    button: 'Ďakujeme, aj vám 🐣',
  },
  STATE: {
    label: 'Štátne sviatky (1. 5., 8. 5., 5. 7., 29. 8., 1. 9., 17. 11.)',
    icon: '🇸🇰',
    from: '#0b3d91',
    to: '#7a1530',
    accent: '#e6efff',
    border: '#ee1c25',
    effect: null,
    title: 'Štátny sviatok',
    text: 'FK Košická Nová Ves praje všetkým hráčom, rodičom a trénerom pekný sviatok.',
    button: 'Ďakujeme',
  },
  MOTHERS: {
    label: 'Deň matiek (2. nedeľa v máji)',
    icon: '💐',
    from: '#4a1a3a',
    to: '#a8326b',
    accent: '#ffb3d1',
    border: '#ffb3d1',
    effect: { glyphs: ['🌷', '🌸', '💐'], dir: 'down', size: [16, 24], count: 12 },
    title: 'Pekný Deň matiek!',
    text: 'FK Košická Nová Ves ďakuje všetkým mamám, ktoré vozia, povzbudzujú a držia palce. Prajeme vám krásny Deň matiek.',
    button: 'Ďakujeme 💐',
  },
  CHILDREN: {
    label: 'Medzinárodný deň detí (1. jún)',
    icon: '🎈',
    from: '#0e3a6b',
    to: '#7a2d8a',
    accent: '#ffd166',
    border: '#ffd166',
    effect: { glyphs: ['🎈', '🎈', '⭐'], dir: 'up', size: [20, 30], count: 12 },
    title: 'Happy Deň detí!',
    text: 'Dnes patrí ihrisko vám! FK Košická Nová Ves praje všetkým svojim malým futbalistom veľa radosti, gólov a kamarátov.',
    button: 'Ďakujeme 🎈',
  },
  ALLSAINTS: {
    label: 'Všetkých svätých (1. november)',
    icon: '🕯️',
    from: '#16161d',
    to: '#2d2a35',
    accent: '#ffcf70',
    border: '#ffcf70',
    effect: null,
    title: 'Pamätný deň',
    text: 'Dnes si s úctou spomíname na tých, ktorí tu už nie sú.',
    button: 'Zavrieť',
  },
  HALLOWEEN: {
    label: 'Halloween (31. október)',
    icon: '🎃',
    from: '#1b0f2b',
    to: '#7a2e00',
    accent: '#ff8a1f',
    border: '#ff8a1f',
    effect: { glyphs: ['🎃', '🦇', '👻', '🕷️'], dir: 'down', size: [16, 26], count: 12 },
    title: 'Happy Halloween!',
    text: 'FK Košická Nová Ves praje všetkým malým aj veľkým strašidlám veselý Halloween. Pozor na strašidelné góly!',
    button: 'Bu! 🎃',
  },
  MIKULAS: {
    label: 'Mikuláš (6. december)',
    icon: '🎅',
    from: '#6b0f14',
    to: '#8f1d22',
    accent: '#ffffff',
    border: '#ffffff',
    effect: { glyphs: ['❄️', '⭐', '❄️'], dir: 'down', size: [14, 22], count: 16 },
    title: 'Mikuláš je tu!',
    text: 'FK Košická Nová Ves praje všetkým šikovným hráčom pekný Mikuláš. Nech v čižmičkách nájdete samé dobroty.',
    button: 'Ďakujeme 🎅',
  },
};

export function isHolidayKey(v: unknown): v is HolidayKey {
  return typeof v === 'string' && (HOLIDAY_KEYS as readonly string[]).includes(v);
}

/** Názvy a pozdravy jednotlivých štátnych sviatkov (kľúč mesiac-deň). */
const STATE_DAYS: Record<string, { title: string; text: string }> = {
  '5-1': { title: 'Sviatok práce', text: 'FK Košická Nová Ves praje všetkým pekný sviatok práce.' },
  '5-8': { title: 'Deň víťazstva nad fašizmom', text: 'Pripomíname si koniec druhej svetovej vojny a pamiatku jej obetí.' },
  '7-5': { title: 'Sviatok sv. Cyrila a Metoda', text: 'FK Košická Nová Ves praje všetkým pekný sviatok sv. Cyrila a Metoda.' },
  '8-29': { title: 'Výročie SNP', text: 'Pripomíname si výročie Slovenského národného povstania.' },
  '9-1': { title: 'Deň Ústavy Slovenskej republiky', text: 'FK Košická Nová Ves praje všetkým pekný Deň Ústavy Slovenskej republiky.' },
  '11-17': { title: 'Deň boja za slobodu a demokraciu', text: 'Pripomíname si Deň boja za slobodu a demokraciu.' },
};

/** Názov a text pozdravu pre sviatok (pri štátnych sviatkoch podľa dátumu, inak všeobecný text). */
export function holidayGreeting(key: HolidayKey, date: Date = new Date()): { title: string; text: string } {
  const h = HOLIDAYS[key];
  if (key === 'STATE') {
    const p = bratislavaParts(date);
    const d = STATE_DAYS[`${p.month}-${p.day}`];
    if (d) return d;
  }
  return { title: h.title, text: h.text };
}

function bratislavaParts(date: Date): { year: number; month: number; day: number; weekday: number } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Bratislava', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const year = get('year');
  const month = get('month');
  const day = get('day');
  return { year, month, day, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() }; // 0 = nedeľa
}

/** Dátum Veľkonočnej nedele (gregoriánsky kalendár). Vráti [mesiac, deň]. */
export function easterSunday(year: number): [number, number] {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}

/** Sviatok (kľúč témy), ktorý pripadá na daný deň v Bratislave, alebo null. */
export function holidayForDate(date: Date = new Date()): HolidayKey | null {
  const { year, month, day, weekday } = bratislavaParts(date);
  const md = `${month}-${day}`;
  if (md === '1-6') return 'THREEKINGS';
  if (md === '2-14') return 'VALENTINE';
  if (md === '6-1') return 'CHILDREN';
  if (md === '11-1') return 'ALLSAINTS';
  if (md === '12-6') return 'MIKULAS';
  if (md === '10-31') return 'HALLOWEEN';
  if (md in STATE_DAYS) return 'STATE';
  if (month === 5 && weekday === 0 && day >= 8 && day <= 14) return 'MOTHERS'; // 2. nedeľa v máji
  // Veľká noc: Veľký piatok až Veľkonočný pondelok
  const [em, ed] = easterSunday(year);
  const easter = Date.UTC(year, em - 1, ed);
  const today = Date.UTC(year, month - 1, day);
  const diff = Math.round((today - easter) / 86_400_000);
  if (diff >= -2 && diff <= 1) return 'EASTER';
  return null;
}

export const THEME_LABELS_SK: Record<ThemeMode, string> = {
  AUTO: 'Automaticky podľa dátumu',
  WINTER: 'Zima',
  CHRISTMAS: 'Vianoce',
  NEWYEAR: 'Silvester',
  NEWYEARDAY: 'Nový rok (1. január)',
  SPRING: 'Jar',
  SUMMER: 'Leto',
  AUTUMN: 'Jeseň',
  ...(Object.fromEntries(HOLIDAY_KEYS.map((k) => [k, HOLIDAYS[k].label])) as Record<HolidayKey, string>),
  OFF: 'Vypnuté (bez témy)',
};

/** Témy, ktoré sú už hotové (ostatné pribudnú postupne; v automatike sa pre ne téma zatiaľ nezapne). */
export const IMPLEMENTED_THEMES: readonly ThemeSeason[] = ['WINTER', 'CHRISTMAS', 'NEWYEAR', 'NEWYEARDAY', ...HOLIDAY_KEYS, 'SPRING', 'SUMMER', 'AUTUMN'];

/** Vianočný motív sa v automatike zapína 24., 25. a 26. 12. podľa času v Bratislave. */
export const CHRISTMAS_MONTH = 12;
export const CHRISTMAS_DAY = 24;
export const CHRISTMAS_LAST_DAY = 26;
/** Silvestrovský motív sa v automatike zapína len 31. 12. */
export const NEWYEAR_DAY = 31;
/** Novoročný motív sa v automatike zapína len 1. 1. */
export const NEWYEARDAY_MONTH = 1;
export const NEWYEARDAY_DAY = 1;

/** Sezóna podľa mesiaca v Bratislave: zima dec–feb (24. 12. Vianoce), jar mar–máj, leto jún–aug, jeseň sep–nov. */
export function themeSeasonForDate(date: Date = new Date()): ThemeSeason {
  const { month, day } = bratislavaParts(date);
  if (month === CHRISTMAS_MONTH && day >= CHRISTMAS_DAY && day <= CHRISTMAS_LAST_DAY) return 'CHRISTMAS';
  if (month === CHRISTMAS_MONTH && day === NEWYEAR_DAY) return 'NEWYEAR';
  if (month === NEWYEARDAY_MONTH && day === NEWYEARDAY_DAY) return 'NEWYEARDAY';
  const holiday = holidayForDate(date);
  if (holiday) return holiday;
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
