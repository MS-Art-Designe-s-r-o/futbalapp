import type { Metadata } from 'next';
import Link from 'next/link';
import PageTop from '@/components/verejne/PageTop';
import { SponsorLogo } from '@/components/verejne/SponsorBlocks';
import { getSponsors } from '@/lib/verejne/public-api';
import { pageMeta } from '@/lib/verejne/seo';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = pageMeta({
  title: 'Sponzori',
  description: 'Sponzori a partneri FK Košická Nová Ves a projekty spolufinancované z verejných zdrojov.',
  path: '/sponzori',
});

export default async function SponzoriPage() {
  const sponsors = await getSponsors();
  const projects = sponsors.filter((s) => s.kind === 'PROJECT');
  const partners = sponsors.filter((s) => s.kind === 'PARTNER');
  return (
    <>
      <PageTop label="FK KOŠICKÁ NOVÁ VES" title="SPONZORI A PARTNERI." desc="Vďaka nim môžu naše deti športovať, zlepšovať ihriská a rásť. Ďakujeme za podporu." />
      {sponsors.length === 0 && (
        <section className="section">
          <div className="empty">Zoznam sponzorov pripravujeme.</div>
        </section>
      )}
      {projects.length > 0 && (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>SPOLUFINANCOVANÉ PROJEKTY.</h2>
              <p>Projekty klubu podporené dotáciami</p>
            </div>
          </div>
          <div className="project-grid">
            {projects.map((s) => (
              <article key={s.id} className="project-card">
                <SponsorLogo s={s} className="project-logo" />
                <div>
                  <h3>{s.name}</h3>
                  {s.description && <p>{s.description}</p>}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
      {partners.length > 0 && (
        <section className="section alt">
          <div className="section-head">
            <div>
              <h2>NAŠI PARTNERI.</h2>
              <p>Firmy a ľudia, ktorí stoja pri klube</p>
            </div>
          </div>
          <div className="partner-grid">
            {partners.map((s) => (
              <article key={s.id} className="partner-card">
                <SponsorLogo s={s} className="partner-logo" />
                <h3>{s.name}</h3>
                {s.description && <p>{s.description}</p>}
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="join-banner">
        <div>
          <h2>CHCETE NÁS PODPORIŤ?</h2>
          <p>Staňte sa partnerom klubu. Ozvite sa nám a dohodneme spoluprácu.</p>
        </div>
        <Link className="btn" href="/klub/kontakt">Kontaktujte nás <span>↗</span></Link>
      </section>
    </>
  );
}
