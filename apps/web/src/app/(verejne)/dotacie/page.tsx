import type { Metadata } from 'next';
import PageTop from '@/components/verejne/PageTop';
import DotacieView from '@/components/verejne/DotacieView';
import { pageMeta } from '@/lib/verejne/seo';

export const metadata: Metadata = pageMeta({
  title: 'Dotácie',
  description: 'Prehľad dotácií, grantov a podpory FK Košická Nová Ves v rokoch 2010 – 2026: mestská časť, Mesto Košice, KSK, Ministerstvo školstva, výskumu, vývoja a mládeže SR, 2 % z daní a sponzori.',
  path: '/dotacie',
});

export default function DotaciePage() {
  return (
    <>
      <PageTop label="FK KOŠICKÁ NOVÁ VES" title="DOTÁCIE." desc="Prehľad dotácií, grantov a podpory, ktoré klub získal v rokoch 2010 – 2026." />
      <section className="section dot">
        <DotacieView />
      </section>
    </>
  );
}
