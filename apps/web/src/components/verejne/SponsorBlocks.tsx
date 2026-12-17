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

/** Malá modrá tabuľa projektu v rohu úvodného obrázka (spolufinancovanie, napr. Košický samosprávny kraj). */
export function HeroSponsorBadge({ sponsor }: { sponsor: PublicSponsorDto }) {
  return (
    <Link className="hero-sponsor" href="/sponzori" aria-label={`${sponsor.name}: projekt klubu`}>
      <span className="hero-sponsor-label">PROJEKT SPOLUFINANCOVANÝ</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={publicPhotoSrc(sponsor.logoUrl)} alt={sponsor.name} />
    </Link>
  );
}

/** Pás „Podporujú nás“ pod úvodným obrázkom: loga zvýraznených sponzorov a odkaz na celú stránku. */
export function SponsorBand({ sponsors }: { sponsors: PublicSponsorDto[] }) {
  if (sponsors.length === 0) return null;
  return (
    <section className="sponsor-band" aria-label="Sponzori klubu">
      <span className="sponsor-band-title">PODPORUJÚ NÁS</span>
      <div className="sponsor-band-logos">
        {sponsors.map((s) => (
          <SponsorLogo key={s.id} s={s} className="sponsor-chip" />
        ))}
      </div>
      <Link className="text-link" href="/sponzori">
        Všetci sponzori <span>↗</span>
      </Link>
    </section>
  );
}
