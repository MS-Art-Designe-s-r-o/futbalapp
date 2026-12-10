import Image from 'next/image';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PageTop from '@/components/verejne/PageTop';
import ClubLogo from '@/components/verejne/ClubLogo';
import PublicMap from '@/components/verejne/PublicMap';
import StateBadge from '@/components/verejne/StateBadge';
import { pageMeta } from '@/lib/verejne/seo';
import { mapsSearchUrl } from '@/lib/maps';
import { getEvent } from '@/lib/verejne/public-api';
import { DEFAULT_TZ, STATE_LABEL, eventHeading, eventScore, fmtDate, fmtTime, fmtTimeRange, isMatchType } from '@/lib/verejne/format';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const d = await getEvent(id);
  if (!d) return { title: 'Udalosť nenájdená', robots: { index: false } };
  const tz = d.club.timezone || DEFAULT_TZ;
  const e = d.event;
  return pageMeta({
    title: `${eventHeading(e)} · ${e.teamName}`,
    description: `${fmtDate(e.startAt, tz)} o ${fmtTime(e.startAt, tz)}${e.location ? ` · ${e.location}` : ''}`,
    path: `/kalendar/${encodeURIComponent(id)}`,
  });
}

export default async function EventPage({ params }: Props) {
  const { id } = await params;
  const d = await getEvent(id);
  if (!d) notFound();
  const tz = d.club.timezone || DEFAULT_TZ;
  const e = d.event;
  const match = isMatchType(e.type);
  const m = e.match;
  const score = eventScore(e);

  return (
    <>
      <PageTop label={`${match ? 'ZÁPAS' : 'TRÉNING'} · ${e.teamName}`} title={eventHeading(e)} desc={match && m ? `${m.isHome ? 'Doma' : 'Vonku'}${m.competition ? ` · ${m.competition}` : ''}` : 'Tréningový proces'} />
      <section className="section">
        {m && (
          <>
            <div className="match-clubs" style={{ marginBottom: 24 }}>
              {m.isHome ? <Image src="/logo.png" alt="" width={31} height={49} /> : <ClubLogo src={m.opponentLogoUrl} name={m.homeName} />}
              <span className="club-name">{m.homeName}</span>
              <span className="versus">{score ?? 'VS'}</span>
              <span className="club-name">{m.awayName}</span>
              {m.isHome ? <ClubLogo src={m.opponentLogoUrl} name={m.awayName} /> : <Image src="/logo.png" alt="" width={31} height={49} />}
            </div>
            <div className="detail-row"><span>Domáci</span><b>{m.homeName}</b></div>
            <div className="detail-row"><span>Hostia</span><b>{m.awayName}</b></div>
          </>
        )}
        <div className="detail-row"><span>Dátum</span><b>{fmtDate(e.startAt, tz)}</b></div>
        <div className="detail-row"><span>Čas</span><b>{fmtTimeRange(e.startAt, e.endAt, tz)}</b></div>
        <div className="detail-row"><span>Miesto</span><b>{e.location ?? 'Neuvedené'}</b></div>
        {e.address && (
          <>
            <div className="detail-row"><span>Adresa</span><b><a href={mapsSearchUrl(e.address)} target="_blank" rel="noopener noreferrer" title="Otvoriť v Google Maps">{e.address}<span className="sr-only"> (otvorí sa v novom okne)</span></a></b></div>
            <PublicMap address={e.address} />
          </>
        )}
        <div className="detail-row"><span>Mužstvo</span><b>{e.teamName}</b></div>
        <div className="detail-row"><span>Stav</span><b>{STATE_LABEL[e.state] ? <StateBadge state={e.state} /> : 'Naplánovaný'}</b></div>
        {match && score && <div className="detail-row"><span>Skóre</span><b>{score}</b></div>}
        <div className="dialog-actions">
          <a className="btn" href={`/kalendar/${encodeURIComponent(e.id)}/ics`}>Pridať do kalendára ↓</a>
          <Link className="btn outline" href="/kalendar">Späť na program</Link>
        </div>
      </section>
    </>
  );
}
