import { categoryForBirthDate, defaultCategoryRules, seasonForDate } from '@fkknv/shared';
import { CZ_NAMEDAYS } from './calendars/cz';
import { DE_NAMEDAYS } from './calendars/de';
import { HU_NAMEDAYS } from './calendars/hu';
import { PL_NAMEDAYS } from './calendars/pl';
import { SK_NAMEDAYS } from './calendars/sk';

/** Poradie kalendárov: meno sa hľadá najprv v slovenskom, potom maďarskom atď. Prvý nájdený kalendár rozhoduje o dni meniny. */
export const CALENDARS: ReadonlyArray<{ code: string; data: Record<string, string[]> }> = [
  { code: 'SK', data: SK_NAMEDAYS },
  { code: 'HU', data: HU_NAMEDAYS },
  { code: 'CZ', data: CZ_NAMEDAYS },
  { code: 'PL', data: PL_NAMEDAYS },
  { code: 'DE', data: DE_NAMEDAYS },
];

/** Bez diakritiky a veľkých písmen („Zoltán" = „zoltan"). */
export const normName = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/ł/g, 'l')
    .trim();

/** Zdrobneniny a varianty mien, ktoré v kalendároch nie sú (normalizovaný tvar → meno v kalendári). */
const ALIASES: Record<string, string> = {
  danka: 'dana',
  sandro: 'alexander',
};

type Index = Map<string, string[]>;
const INDEXES: Array<{ code: string; index: Index }> = CALENDARS.map((c) => {
  const index: Index = new Map();
  for (const [md, names] of Object.entries(c.data)) {
    for (const n of names) {
      const key = normName(n);
      const list = index.get(key) ?? [];
      if (!list.includes(md)) list.push(md);
      index.set(key, list);
    }
  }
  return { code: c.code, index };
});

export interface NamedayMatch {
  /** Kód kalendára (SK, HU, CZ, PL, DE), v ktorom sa meno našlo ako prvé. */
  calendar: string;
  /** Meno z krstných mien hráča, ktoré sa našlo. */
  name: string;
  /** Dni meniny vo formáte MM-DD. */
  dates: string[];
}

/** Nájde meniny podľa krstného mena (aj viac mien: „Ján Adam"); prvé nájdené meno a prvý kalendár podľa priority. */
export function namedayFor(firstName: string): NamedayMatch | null {
  const tokens = firstName.split(/[\s\-,]+/).filter((t) => t.length > 1);
  for (const token of tokens) {
    const key = ALIASES[normName(token)] ?? normName(token);
    for (const { code, index } of INDEXES) {
      const dates = index.get(key);
      if (dates) return { calendar: code, name: token, dates };
    }
  }
  return null;
}

export const mdOf = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
const isLeap = (y: number) => new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1;

/** Má dátum narodenia dnes? 29. 2. sa v nepriestupnom roku oslavuje 28. 2. */
export function isBirthdayToday(birthDate: Date, today: Date): boolean {
  const b = mdOf(birthDate);
  const t = mdOf(today);
  if (b === t) return true;
  return b === '02-29' && t === '02-28' && !isLeap(today.getUTCFullYear());
}

export const ageOn = (birthDate: Date, today: Date) => today.getUTCFullYear() - birthDate.getUTCFullYear();

export interface CategoryInfo {
  current: string | null;
  next: string | null;
}

/** Kategória hráča teraz a v budúcej sezóne (podľa ročníka narodenia). */
export function categoriesFor(birthDate: Date, today: Date): CategoryInfo {
  const season = seasonForDate(today);
  return {
    current: categoryForBirthDate(birthDate, defaultCategoryRules(season.startYear)),
    next: categoryForBirthDate(birthDate, defaultCategoryRules(season.startYear + 1)),
  };
}

export const ordinalAge = (age: number) => `${age}.`;

export interface GreetingContext {
  kind: 'BIRTHDAY' | 'NAMEDAY';
  firstName: string;
  /** deti → správa rodičom, dospelí → priamo hráčovi */
  toParent: boolean;
  sex: string | null;
  age: number | null;
  categories: CategoryInfo | null;
  /** mesiac-deň meniny (len NAMEDAY) */
  mdLabel?: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Slovenský vokatív pre pozdrav v hlavičke by bol zložitý — pozdrav používa základný tvar mena. */
export function buildPush(c: GreetingContext): { title: string; body: string } {
  if (c.kind === 'BIRTHDAY') {
    return c.toParent
      ? { title: `🎂 ${c.firstName} má dnes narodeniny!`, body: 'Sme radi, že ho máme v klube. Všetko najlepšie od trénerov a celého klubu!' }
      : { title: `🎂 ${c.firstName}, všetko najlepšie k narodeninám!`, body: 'Sme radi, že ťa máme v tíme. Tréneri a celý klub ti držia palce!' };
  }
  return c.toParent
    ? { title: `⚽ ${c.firstName} má dnes meniny!`, body: 'Gratulujeme v mene trénerov a celého klubu. Nech sa darí!' }
    : { title: `⚽ ${c.firstName}, všetko najlepšie k meninám!`, body: 'Gratulujeme v mene trénerov a celého klubu. Nech sa darí!' };
}

export function buildSubject(c: GreetingContext): string {
  if (c.kind === 'BIRTHDAY') return c.toParent ? `🎂 ${c.firstName} má dnes narodeniny — všetko najlepšie!` : `🎂 ${c.firstName}, všetko najlepšie k narodeninám!`;
  return c.toParent ? `⚽ ${c.firstName} má dnes meniny — gratulujeme!` : `⚽ ${c.firstName}, gratulujeme k meninám!`;
}

/** HTML e-mail. Text je návrh klubu; pre dieťa osloví rodičov, pre dospelého priamo hráča. */
export function buildEmailHtml(c: GreetingContext): string {
  const name = esc(c.firstName);
  const girl = c.sex === 'F';
  const he = c.toParent ? (girl ? 'ju' : 'ho') : 'ťa';
  const kid = girl ? 'dcéra' : 'syn';
  const hero = c.kind === 'BIRTHDAY' ? 'linear-gradient(135deg,#7f1020,#d81f26)' : 'linear-gradient(135deg,#0d3b1f,#15803d)';
  const emoji = c.kind === 'BIRTHDAY' ? '🎂⚽' : '⚽';
  const title = c.kind === 'BIRTHDAY' ? `Všetko najlepšie, ${name}!` : `${name} má meniny!`;
  const sub = c.kind === 'BIRTHDAY' ? `${c.age ?? ''}. NARODENINY · FK KOŠICKÁ NOVÁ VES` : 'FK KOŠICKÁ NOVÁ VES';
  const paras: string[] = [];
  paras.push(c.toParent ? '<p>Vážení rodičia,</p>' : `<p>Ahoj ${name},</p>`);
  if (c.kind === 'BIRTHDAY') {
    paras.push(
      c.toParent
        ? `<p>dnes oslavuje ${c.age ? `${c.age}. ` : ''}narodeniny vaša ${girl ? 'dcéra' : 'syn'} <b>${name}</b>. Chceme ${girl ? 'jej' : 'mu'} povedať, že sme radi, že ${he} v našom klube máme. Prináša do šatne úsmev a na ihrisko chuť hrať — a o to nám ide najviac.</p>`
        : `<p>dnes oslavuješ ${c.age ? `${c.age}. ` : ''}narodeniny a my ti chceme povedať, že sme radi, že ťa v našom klube máme. Prinášaš do šatne úsmev a na ihrisko chuť hrať — a o to nám ide najviac.</p>`,
    );
    const cat = c.categories;
    if (cat?.current) {
      const grows = cat.next && cat.next !== cat.current;
      paras.push(
        c.toParent
          ? `<p>Teraz hrá v kategórii <b>${cat.current}</b>${grows ? `, od budúcej sezóny ${girl ? 'jej' : 'mu'} dozrieva kategória <b>${cat.next}</b>` : ''}. Tešíme sa, ako sa bude zlepšovať a ktoré góly nám ešte pripraví.</p>`
          : `<p>Teraz hráš v kategórii <b>${cat.current}</b>${grows ? `, od budúcej sezóny ti dozrieva kategória <b>${cat.next}</b>` : ''}. Tešíme sa, ako sa budeš zlepšovať a ktoré góly nám ešte pripravíš.</p>`,
      );
    }
    paras.push(
      `<p style="background:#fff5f5;border-left:4px solid #d81f26;padding:12px 16px;font-weight:700;color:#7f1020">${
        c.toParent
          ? `Prajeme ${girl ? 'jej' : 'mu'} veľa zdravia, radosti z každého tréningu, parťákov, na ktorých sa môže spoľahnúť, a nech sa ${girl ? 'jej' : 'mu'} darí nielen vo futbale.`
          : 'Prajeme ti veľa zdravia, radosti z každého tréningu, parťákov, na ktorých sa môžeš spoľahnúť, a nech sa ti darí nielen vo futbale.'
      }</p>`,
    );
    if (c.toParent) paras.push(`<p>Ďakujeme vám, že ${he} k nám privádzate a stojíte pri ${girl ? 'nej' : 'ňom'} na tribúne.</p>`);
  } else {
    paras.push(
      c.toParent
        ? `<p>dnes má meniny vaša ${kid} <b>${name}</b> a my ${girl ? 'jej' : 'mu'} chceme poslať zápas plný radosti — bez striedania a bez nadstavenia.</p>`
        : `<p>dnes máš meniny a my ti chceme poslať zápas plný radosti — bez striedania a bez nadstavenia.</p>`,
    );
    paras.push(
      `<p style="background:#f0fdf4;border-left:4px solid #15803d;padding:12px 16px;font-weight:700;color:#14532d">${
        c.toParent
          ? `Nech sa ${girl ? 'jej' : 'mu'} darí na ihrisku aj mimo neho, nech ${girl ? 'jej' : 'mu'} prihrávky chodia presne na nohu a nech sa v šatni vždy teší s partiou, ktorá ${he} podrží.`
          : 'Nech sa ti darí na ihrisku aj mimo neho, nech ti prihrávky chodia presne na nohu a nech sa v šatni vždy tešíš s partiou, ktorá ťa podrží.'
      }</p>`,
    );
  }
  paras.push('<p style="font-weight:700">S pozdravom a tímovým objatím<br>tréneri a vedenie FK Košická Nová Ves</p>');
  return `<!doctype html><html><body style="margin:0;background:#e9edf0;font-family:Arial,Helvetica,sans-serif;color:#1f2937"><div style="max-width:640px;margin:0 auto;background:#fff"><div style="background:${hero};color:#fff;text-align:center;padding:32px 24px"><div style="font-size:40px">${emoji}</div><h1 style="margin:8px 0 6px;font-size:30px;text-transform:uppercase">${title}</h1><div style="font-weight:700;letter-spacing:.06em;color:#ffe3b0">${esc(sub)}</div></div><div style="padding:24px 28px;font-size:16px;line-height:1.6">${paras.join('')}</div><div style="background:#0d1718;color:#9fb0ba;font-size:12px;text-align:center;padding:14px">Klubový portál FK KNV · info@fkknv.sk</div></div></body></html>`;
}
