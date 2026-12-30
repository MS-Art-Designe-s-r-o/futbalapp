/** Dotácie klubu 2010 – 2026 (zdroj: súbor DOTACIE_2010-2026.xlsx, hárok Sumár). */
export type DotaciaZdroj = 'knv' | 'mesto' | 'dane' | 'ksk' | 'fps' | 'spons';

export interface Dotacia {
  rok: number;
  zdroj: DotaciaZdroj;
  suma: number;
  /** Poskytovatelia (len pri sponzoroch a grantoch). */
  pozn?: string;
}

export const DOTACIA_ZDROJE: { id: DotaciaZdroj; nazov: string; /** Kratší názov na kartu. */ skratka?: string; farba: string; logo?: string; logaPoskytovatelov?: { src: string; alt: string; width: number; height: number }[] }[] = [
  { id: 'knv', nazov: 'Mestská časť Košice - KNV', farba: '#2874ed', logo: '/dotacie/kosicka-nova-ves.png' },
  { id: 'mesto', nazov: 'Mesto Košice', farba: '#ff9a3c', logo: '/dotacie/mesto-kosice.png' },
  { id: 'dane', nazov: '2 % z daní', farba: '#c8f567' },
  { id: 'ksk', nazov: 'KSK dotácie', farba: '#b39ddb', logo: '/dotacie/ksk.png' },
  { id: 'fps', nazov: 'Ministerstvo školstva, výskumu, vývoja a mládeže SR', skratka: 'MŠVVaM SR', farba: '#ed1744', logo: '/dotacie/fps.png', logaPoskytovatelov: [
    { src: '/dotacie/ministerstvo-skolstva.png', alt: 'Ministerstvo školstva, výskumu, vývoja a mládeže SR', width: 524, height: 188 },
    { src: '/dotacie/fps.png', alt: 'Fond na podporu športu', width: 320, height: 147 },
  ] },
  { id: 'spons', nazov: 'Sponzori a granty', farba: '#a2b0b9' },
];

export const DOTACIE: Dotacia[] = [
  { rok: 2026, zdroj: 'dane', suma: 0 },
  { rok: 2026, zdroj: 'fps', suma: 305021 },
  { rok: 2026, zdroj: 'knv', suma: 18000 },
  { rok: 2026, zdroj: 'ksk', suma: 4500 },
  { rok: 2026, zdroj: 'mesto', suma: 33203 },
  { rok: 2025, zdroj: 'dane', suma: 4175 },
  { rok: 2025, zdroj: 'knv', suma: 18000 },
  { rok: 2025, zdroj: 'ksk', suma: 2249.1 },
  { rok: 2025, zdroj: 'mesto', suma: 27766 },
  { rok: 2025, zdroj: 'spons', suma: 12000, pozn: 'Úrad Vlády SR' },
  { rok: 2024, zdroj: 'dane', suma: 5674.14 },
  { rok: 2024, zdroj: 'knv', suma: 12000 },
  { rok: 2024, zdroj: 'ksk', suma: 3000 },
  { rok: 2024, zdroj: 'mesto', suma: 12231 },
  { rok: 2023, zdroj: 'dane', suma: 13256 },
  { rok: 2023, zdroj: 'knv', suma: 12000 },
  { rok: 2023, zdroj: 'ksk', suma: 4000 },
  { rok: 2023, zdroj: 'mesto', suma: 27350 },
  { rok: 2022, zdroj: 'dane', suma: 20197 },
  { rok: 2022, zdroj: 'knv', suma: 12000 },
  { rok: 2022, zdroj: 'ksk', suma: 1200 },
  { rok: 2022, zdroj: 'mesto', suma: 15795 },
  { rok: 2021, zdroj: 'dane', suma: 15080 },
  { rok: 2021, zdroj: 'fps', suma: 221654 },
  { rok: 2021, zdroj: 'knv', suma: 12000 },
  { rok: 2021, zdroj: 'ksk', suma: 4000 },
  { rok: 2021, zdroj: 'mesto', suma: 12128 },
  { rok: 2020, zdroj: 'dane', suma: 2811 },
  { rok: 2020, zdroj: 'knv', suma: 12000 },
  { rok: 2020, zdroj: 'ksk', suma: 3000 },
  { rok: 2020, zdroj: 'mesto', suma: 12538 },
  { rok: 2020, zdroj: 'spons', suma: 15300, pozn: 'OZ Blaho, NIKÉ,Veólia, SFZ' },
  { rok: 2019, zdroj: 'dane', suma: 5547 },
  { rok: 2019, zdroj: 'knv', suma: 12000 },
  { rok: 2019, zdroj: 'mesto', suma: 11982 },
  { rok: 2019, zdroj: 'spons', suma: 16000, pozn: 'Veólia, SPP' },
  { rok: 2018, zdroj: 'dane', suma: 377 },
  { rok: 2018, zdroj: 'knv', suma: 10000 },
  { rok: 2018, zdroj: 'mesto', suma: 9300 },
  { rok: 2018, zdroj: 'spons', suma: 3440, pozn: 'MAGNA' },
  { rok: 2017, zdroj: 'dane', suma: 2760 },
  { rok: 2017, zdroj: 'knv', suma: 9340 },
  { rok: 2017, zdroj: 'mesto', suma: 10880 },
  { rok: 2017, zdroj: 'spons', suma: 43300, pozn: 'SFZ, Mesto Košice, PIKARO' },
  { rok: 2016, zdroj: 'dane', suma: 614 },
  { rok: 2016, zdroj: 'knv', suma: 15500 },
  { rok: 2016, zdroj: 'mesto', suma: 690 },
  { rok: 2016, zdroj: 'spons', suma: 7000, pozn: 'SLSP, Úrad Vlády SR, VSFZ' },
  { rok: 2015, zdroj: 'knv', suma: 8742.92 },
  { rok: 2015, zdroj: 'spons', suma: 3000, pozn: 'SLSP' },
  { rok: 2014, zdroj: 'knv', suma: 12979.76 },
  { rok: 2013, zdroj: 'knv', suma: 13224.34 },
  { rok: 2012, zdroj: 'knv', suma: 11476.7 },
  { rok: 2011, zdroj: 'knv', suma: 14929 },
  { rok: 2010, zdroj: 'knv', suma: 9874 },
];
