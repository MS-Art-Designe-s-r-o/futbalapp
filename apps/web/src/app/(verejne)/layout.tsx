import type { Metadata } from 'next';
import { Barlow, Barlow_Condensed } from 'next/font/google';
import type { CSSProperties } from 'react';
import './public.css';
import { SITE_NAME, SITE_URL } from '@/lib/verejne/site';
import PublicHeader from '@/components/verejne/PublicHeader';
import PublicFooter from '@/components/verejne/PublicFooter';
import { ChristmasBanner, NewYearBanner, HolidayStrip, NewYearDayBanner, SeasonFall } from '@/components/season-effects';
import { holidayStyle } from '@/lib/holiday-style';
import { isHolidayKey } from '@fkknv/shared';
import { getSeason } from '@/lib/verejne/public-api';

const body = Barlow({ subsets: ['latin', 'latin-ext'], weight: ['400', '500', '600', '700', '800'], display: 'swap' });
const head = Barlow_Condensed({ subsets: ['latin', 'latin-ext'], weight: ['500', '600', '700', '800', '900'], display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: { default: 'FK Košická Nová Ves — Naša štvrť. Náš futbal.', template: '%s · FK Košická Nová Ves' },
  description: 'FK Košická Nová Ves: mužstvá, zápasy, tréningy a príbeh klubu od roku 1935.',
};

/** Verejný web. Všetky štýly sú scoped pod `.fk-pub` (public.css), takže neovplyvnia portál. */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const season = await getSeason();
  const fonts = { '--head': `${head.style.fontFamily}, 'Arial Narrow', Impact, sans-serif`, '--body': `${body.style.fontFamily}, Arial, sans-serif` } as CSSProperties;
  return (
    <div className="fk-pub" style={{ ...fonts, ...holidayStyle(season) }} data-season={season?.toLowerCase()} data-holiday={season && isHolidayKey(season) ? '1' : undefined}>
      {season && <SeasonFall season={season} />}
      {season === 'CHRISTMAS' && <ChristmasBanner />}
      {season === 'NEWYEAR' && <NewYearBanner />}
      {season === 'NEWYEARDAY' && <NewYearDayBanner />}
      {season && isHolidayKey(season) && <HolidayStrip holiday={season} />}
      <a className="skip-link" href="#obsah">Preskočiť na obsah</a>
      <PublicHeader />
      <main id="obsah" tabIndex={-1}>{children}</main>
      <PublicFooter />
    </div>
  );
}
