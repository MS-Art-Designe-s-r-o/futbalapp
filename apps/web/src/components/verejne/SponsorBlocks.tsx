import Link from 'next/link';
import type { PublicSponsorDto } from '@fkknv/shared';
import { publicPhotoSrc } from '@/lib/verejne/public-api';
import RailScroll from './RailScroll';

/** Logo sponzora (obrázok z verejného API); odkaz na jeho web, ak ho má. */
export function SponsorLogo({ s, className }: { s: PublicSponsorDto; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={publicPhotoSrc(s.logoUrl)} alt={s.name} loading="lazy" />;
  return s.url ? (
    <a className={className} href={s.url} target="_blank" rel="noopener noreferrer sponsored" aria-label={`${s.name} (otvorí web sponzora)`}>
      {img}
    </a>
  ) : (
    <span className={className}>{img}</span>
  );
}

/**
 * Pás „Podporujú nás“ pod úvodným obrázkom (obrázok ostáva voľný, aby bolo vidno hráčov v dresoch):
 * vľavo generálny partner, uprostred loga ostatných sponzorov (každé práve raz), vpravo projekt
 * spolufinancovaný z verejných zdrojov.
 */
export function SponsorBand({ sponsors, partner, project }: { sponsors: PublicSponsorDto[]; partner?: PublicSponsorDto | null; project?: PublicSponsorDto | null }) {
  if (sponsors.length === 0 && !partner && !project) return null;
  return (
    <section className="sponsor-band" aria-label="Sponzori klubu">
      <span className="sponsor-band-title">PODPORUJÚ NÁS</span>
      {partner && (
        <div className="sponsor-lead">
          <span className="sponsor-lead-label">GENERÁLNY PARTNER</span>
          <SponsorLogo s={partner} className="sponsor-chip sponsor-chip-lead" />
        </div>
      )}
      {sponsors.length > 0 && (
        <div className="sponsor-band-logos">
          {sponsors.map((s) => (
            <SponsorLogo key={s.id} s={s} className="sponsor-chip" />
          ))}
        </div>
      )}
      {project && (
        <div className="sponsor-lead">
          <span className="sponsor-lead-label">PROJEKT SPOLUFINANCOVANÝ</span>
          <SponsorLogo s={project} className="sponsor-chip sponsor-chip-lead" />
        </div>
      )}
      <Link className="text-link" href="/sponzori">
        Všetci sponzori <span>↗</span>
      </Link>
    </section>
  );
}

/**
 * Zvislý pás sponzorov na ľavom okraji úvodného obrázka (od 1100 px; na užších obrazovkách ho nahrádza
 * vodorovný SponsorBand). Generálny partner a projekt sú pripnuté. Pás sa prispôsobuje počtu sponzorov:
 * pár log je nehybných, keď sa nezmestia, posúvajú sa zhora nadol (každé je naraz vidno najviac raz).
 */
export function SponsorRail({ sponsors, partner, project }: { sponsors: PublicSponsorDto[]; partner?: PublicSponsorDto | null; project?: PublicSponsorDto | null }) {
  if (sponsors.length === 0 && !partner && !project) return null;
  return (
    <aside className="sponsor-rail" aria-label="Sponzori klubu">
      {partner && (
        <div className="rail-lead">
          <span className="rail-label rail-label-lime">GENERÁLNY PARTNER</span>
          <SponsorLogo s={partner} className="sponsor-chip sponsor-chip-lead" />
        </div>
      )}
      {sponsors.length > 0 && (
        <>
          <span className="rail-label">PODPORUJÚ NÁS</span>
          <RailScroll>
            {sponsors.map((s) => (
              <SponsorLogo key={s.id} s={s} className="sponsor-chip" />
            ))}
          </RailScroll>
        </>
      )}
      {project && (
        <div className="rail-lead">
          <span className="rail-label">PROJEKT SPOLUFINANCOVANÝ</span>
          <SponsorLogo s={project} className="sponsor-chip sponsor-chip-lead" />
        </div>
      )}
      <Link className="rail-all" href="/sponzori">Všetci sponzori ↗</Link>
    </aside>
  );
}

/** Banner s výzvou pre nových partnerov. */
export function PartnerCta() {
  return (
    <section className="partner-cta">
      <div>
        <span className="partner-cta-k">PARTNERSTVO S KLUBOM</span>
        <h2>TVOJA FIRMA NA NAŠOM DRESE.</h2>
        <p>Dres, bránka, reklamná plocha alebo zápas v réžii vašej značky. Ozvite sa a pripravíme ponuku na mieru.</p>
      </div>
      <Link className="btn" href="/klub/kontakt">Chcem sa stať partnerom <span>↗</span></Link>
    </section>
  );
}

/** „Zápas predstavuje“: logo partnera na karte zápasu (bez odkazu, karta je sama odkaz). */
export function MatchPresenter({ sponsor }: { sponsor: PublicSponsorDto }) {
  return (
    <div className="match-presenter">
      <span>ZÁPAS PREDSTAVUJE</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={publicPhotoSrc(sponsor.logoUrl)} alt={sponsor.name} loading="lazy" />
    </div>
  );
}
