import Link from 'next/link';
import type { PublicSponsorDto } from '@fkknv/shared';
import { publicPhotoSrc } from '@/lib/verejne/public-api';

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
 * vľavo generálny partner, uprostred posuvné loga ostatných sponzorov, vpravo projekt spolufinancovaný
 * z verejných zdrojov. Posun sa pri nabehnutí myšou alebo fokuse zastaví.
 */
export function SponsorBand({ sponsors, partner, project }: { sponsors: PublicSponsorDto[]; partner?: PublicSponsorDto | null; project?: PublicSponsorDto | null }) {
  if (sponsors.length === 0 && !partner && !project) return null;
  // Aby pás nebol prázdny, polovica trate sa opakuje, kým nemá aspoň 8 log.
  const half = sponsors.length ? Array.from({ length: Math.ceil(8 / sponsors.length) }, () => sponsors).flat() : [];
  return (
    <section className="sponsor-band" aria-label="Sponzori klubu">
      <span className="sponsor-band-title">PODPORUJÚ NÁS</span>
      {partner && (
        <div className="sponsor-lead">
          <span className="sponsor-lead-label">GENERÁLNY PARTNER</span>
          <SponsorLogo s={partner} className="sponsor-chip sponsor-chip-lead" />
        </div>
      )}
      {half.length > 0 && (
        <div className="sponsor-marquee">
          <div className="sponsor-track">
            {half.map((s, i) => (
              <SponsorLogo key={`a${i}`} s={s} className="sponsor-chip" />
            ))}
            {/* Kópia pre plynulú slučku: skrytá pre čítačky a klávesnicu. */}
            <div className="sponsor-dup" aria-hidden="true" {...{ inert: true }}>
              {half.map((s, i) => (
                <SponsorLogo key={`b${i}`} s={s} className="sponsor-chip" />
              ))}
            </div>
          </div>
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
