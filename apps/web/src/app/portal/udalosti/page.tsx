'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  WEEKDAY_SHORT_SK,
  SURFACE_CODES,
  SURFACE_LABELS_SK,
  addMinutesToHhmm,
  defaultEventMinutes,
  formatEventDateTimeSk,
  formatEventTimeSk,
  formatEventEndTimeSk,
  formatEventTimeRangeSk,
  groupGreetingsByDay,
  todayIsoBratislava,
  type SurfaceCode,
  type TrainingItem,
} from '@fkknv/shared';
import { categoryColor, eventTypeColor } from '@/lib/colors';
import { api, ApiError } from '@/lib/api';
import { canManage, canManageTeam, coachTeams, isStaff, useMe, type Me } from '@/lib/auth';
import { Button, Card, ErrorText, Modal, inputCls, labelCls } from '@/components/ui';
import { ClubPicker } from '@/components/club-picker';
import { OpponentPicker } from '@/components/opponent-picker';
import { MatchMediaChips, MediaBadge } from '@/components/video-icon';
import { ParentMeetingIcon, TrainingIcon, trainingLabel } from '@/components/training-icon';
import { JerseyBadges, JerseyIcon, JerseyPicker, type JerseyColor } from '@/components/jersey';
import { PitchPicker, TournamentInfoFields } from '@/components/pitch-picker';
import { KINDS } from '@/components/upcoming-events';
import { TrainingNotesFields, TrainingNotesView } from '@/components/training-notes';
import { ParentMeetingModal } from '@/components/parent-meeting-modal';

interface Team {
  id: string;
  name: string;
  teamCategory: { code: string; name: string; sortOrder: number };
  isGoalkeeperGroup?: boolean;
}
/** Narodeniny / meniny v kalendári: len krstné meno, druh a družstvo. */
interface Greeting {
  date: string;
  kind: 'BIRTHDAY' | 'NAMEDAY';
  firstName: string;
  teamName: string | null;
}

const greetingLabel = (g: Greeting) => `${g.kind === 'BIRTHDAY' ? '🎂' : '🎉'} ${g.firstName}`;

interface Pitch {
  id: string;
  name: string;
  surface: SurfaceCode;
}
interface Occupancy {
  id: string;
  pitchId: string;
  type: string;
  title: string;
  startAt: string;
  endAt: string | null;
  teamName: string | null;
}
interface EventItem {
  id: string;
  type: string;
  title: string;
  startAt: string;
  endAt: string | null;
  location: string | null;
  address: string | null;
  surface: SurfaceCode | null;
  recurrenceGroupId: string | null;
  team: { id: string; name: string; isGoalkeeperGroup?: boolean; teamCategory: { code: string } } | null;
  audienceTeams?: Array<{ id: string; name: string }>;
  parentEventId?: string | null;
  parent?: { id: string; title: string } | null;
  _count?: { photos: number; videos: number };
  logoUrl?: string | null;
  infoText?: string | null;
  bringItems?: string[];
  ballSize?: number | null;
  tournamentOrder?: number | null;
  match: {
    isFriendly?: boolean;
    id: string;
    state: string;
    scoreUs: number | null;
    scoreThem: number | null;
    opponent: string;
    isHome: boolean;
    opponentLogo: string | null;
    meetAt: string | null;
    notes: string | null;
    jerseyColors?: ('DARK' | 'LIGHT')[];
    videoUrl?: string | null;
    highlightsUrl?: string | null;
    _count?: { photos: number; videos: number };
  } | null;
}

/** Miesto udalosti: zvolená plocha (pitchId) alebo text + povrch. */
function placeFields(pitchId: string, location: string, surface: string) {
  return pitchId
    ? { pitchId }
    : { location: location || undefined, surface: surface || undefined };
}

/** Názov typu udalosti; tréning rozlišuje futbalový a brankársky. */
function typeLabel(e: { type: string; team?: { isGoalkeeperGroup?: boolean } | null }): string {
  if (e.type === 'TRAINING') return trainingLabel(!!e.team?.isGoalkeeperGroup);
  return typeLabels[e.type] ?? e.type;
}

const typeLabels: Record<string, string> = {
  TRAINING: 'Tréning',
  MATCH: 'Zápas',
  TOURNAMENT: 'Turnaj',
  CLUB_EVENT: 'Podujatie',
  PARENT_MEETING: 'Rodičovské združenie',
};

/**
 * Odkaz na detail udalosti; `null` = detail sa neotvára.
 * Zápas otvorí každý, kto ho vidí; detail tréningu (dochádzku) len vedenie klubu
 * a tréner daného družstva. Rodičovské združenie má vlastný detail (úprava/odstránenie).
 */
function eventHref(me: Me | null, e: EventItem): string | null {
  if (e.type === 'TOURNAMENT') return `/portal/turnaje/${e.id}`;
  if (e.match) return `/portal/zapasy/${e.match.id}`;
  if (e.type === 'PARENT_MEETING') return `/portal/rodicovske/${e.id}`;
  return canManageTeam(me, e.team?.id) ? `/portal/dochadzka/${e.id}` : null;
}

/** Štítok turnajového/priateľského zápasu. */
function extraBadges(e: EventItem, tournamentTitles: Map<string, string>): string[] {
  const out: string[] = [];
  if (e.parentEventId || e.parent) {
    const title = e.parent?.title ?? (e.parentEventId ? tournamentTitles.get(e.parentEventId) : undefined) ?? '';
    out.push(`Turnaj: ${title}${e.tournamentOrder != null ? ` · ${e.tournamentOrder}. zápas` : ''}`.replace('Turnaj: ·', 'Turnaj ·'));
  }
  if (e.match?.isFriendly) out.push('Priateľský');
  return out;
}

/** Kompaktný názov družstva pre kalendár (úspora miesta, bez medzier): „U 13 A" → „U13A". */
function compactTeam(name: string | null | undefined): string {
  return (name ?? '').replace(/\s+/g, '');
}

/** Komu je udalosť určená (rodičovské združenie): zoznam družstiev alebo „celý klub". */
function audienceLabel(e: EventItem): string | null {
  if (e.type !== 'PARENT_MEETING') return null;
  if (e.audienceTeams && e.audienceTeams.length > 0) return e.audienceTeams.map((t) => compactTeam(t.name)).join(', ');
  return 'celý klub';
}

/** Čas zrazu zápasu: explicitný meetAt, inak hodina pred začiatkom. */
function matchMeetTime(e: EventItem): Date | null {
  if (!e.match) return null;
  if (e.match.meetAt) return new Date(e.match.meetAt);
  return new Date(new Date(e.startAt).getTime() - 3_600_000);
}

// logo nášho klubu (FK Košická Nová Ves) z futbalnetu
const OUR_LOGO = 'https://api.sportnet.online/data/ppo/fk-kosicka-nova-ves.futbalnet.sk/logo';

function Logo({ src, size = 20 }: { src: string; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      style={{ width: size, height: size }}
      className="inline-block object-contain align-text-bottom"
      onError={(ev) => (ev.currentTarget.style.visibility = 'hidden')}
    />
  );
}

/** Zápas ako mini-tabuľka: domáci hore, hostia dole (s logami a skóre). */
function MatchTeams({ e }: { e: EventItem }) {
  const m = e.match!;
  const our = { name: compactTeam(e.team?.name) || 'FK KNV', logo: OUR_LOGO };
  const opp = { name: m.opponent, logo: m.opponentLogo };
  const home = m.isHome ? our : opp;
  const away = m.isHome ? opp : our;
  const hasScore = m.scoreUs !== null && m.scoreThem !== null;
  const homeScore = m.isHome ? m.scoreUs : m.scoreThem;
  const awayScore = m.isHome ? m.scoreThem : m.scoreUs;
  return (
    <div className="mt-2 space-y-1">
      <div className="flex items-center gap-2">
        {home.logo && <Logo src={home.logo} size={24} />}
        <span className="font-medium text-club-900">{home.name}</span>
        {hasScore && <span className="ml-auto text-lg font-bold text-club-800">{homeScore}</span>}
      </div>
      <div className="flex items-center gap-2">
        {away.logo && <Logo src={away.logo} size={24} />}
        <span className="font-medium text-club-900">{away.name}</span>
        {hasScore && <span className="ml-auto text-lg font-bold text-club-800">{awayScore}</span>}
      </div>
    </div>
  );
}

interface CalPoll {
  id: string;
  question: string;
  closesAt: string;
  myOptionId: string | null;
  canVote: boolean;
  teams: Array<{ name: string }>;
}
const pollDay = (p: CalPoll) => {
  const d = new Date(p.closesAt);
  return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() };
};

/** Otvorené ankety s uzávierkou — kalendárový prehľad (odkaz na hlasovanie). */
function PollDeadlines({ polls }: { polls: CalPoll[] }) {
  if (polls.length === 0) return null;
  const sorted = [...polls].sort((a, b) => a.closesAt.localeCompare(b.closesAt));
  return (
    <section>
      <h2 className="mb-2 font-semibold text-club-800">Ankety — uzávierka</h2>
      <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(270px,1fr))]">
        {sorted.map((p) => {
          const { d, m } = pollDay(p);
          return (
            <a key={p.id} href="/portal/ankety" className="flex items-center gap-3 rounded-xl border border-club-100 bg-white px-3.5 py-2.5 hover:bg-club-50">
              <span className="text-2xl">🗳</span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-club-900">{p.question}</b>
                <span className="text-xs text-gray-500">
                  do {d}. {m + 1}. · {p.teams.length ? p.teams.map((t) => t.name).join(', ') : 'Celý klub'}
                </span>
              </span>
              {p.canVote && !p.myOptionId && <span className="rounded bg-[var(--lime)] px-1.5 text-xs font-bold text-[#0d1718]">Hlasovať</span>}
            </a>
          );
        })}
      </div>
    </section>
  );
}

export default function EventsPage() {
  const { me } = useMe();
  const [teams, setTeams] = useState<Team[]>([]);
  const [teamFilter, setTeamFilter] = useState('');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [trainingOpen, setTrainingOpen] = useState(false);
  const [gkTraining, setGkTraining] = useState(false);
  const [matchOpen, setMatchOpen] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [nominatedMatchIds, setNominatedMatchIds] = useState<Set<string>>(new Set());
  const [venues, setVenues] = useState<string[]>([]);
  const [pitches, setPitches] = useState<Pitch[]>([]);
  const [occupancy, setOccupancy] = useState<Occupancy[]>([]);
  const [pitchFilter, setPitchFilter] = useState('');
  const [greetings, setGreetings] = useState<Greeting[]>([]);
  const [polls, setPolls] = useState<CalPoll[]>([]);
  const [dayOpen, setDayOpen] = useState<string | null>(null);
  const [initialDate, setInitialDate] = useState('');
  const [opponents, setOpponents] = useState<string[]>([]);
  const [view, setView] = useState<'list' | 'month'>('list');
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // tréner vidí len svoje družstvá; vedenie všetky
  const availableTeams = useMemo(() => {
    if (isStaff(me)) return teams;
    const coachIds = new Set(coachTeams(me).map((t) => t.id));
    return teams.filter((t) => coachIds.has(t.id));
  }, [teams, me]);

  // bežné družstvá (zápasy, rodičovské) a skupiny Brankári (tréningy brankárov)
  const regularTeams = useMemo(() => availableTeams.filter((t) => !t.isGoalkeeperGroup), [availableTeams]);
  const gkTeams = useMemo(() => availableTeams.filter((t) => t.isGoalkeeperGroup), [availableTeams]);

  // zapamätané zobrazenie kalendára (Najbližšie/Mesiac) pre daného používateľa
  const viewKey = me ? `fkknv:cal-view:${me.id}` : null;
  useEffect(() => {
    if (!viewKey) return;
    try {
      const v = localStorage.getItem(viewKey);
      if (v === 'list' || v === 'month') setView(v);
    } catch {
      /* localStorage nedostupný — ignoruj */
    }
  }, [viewKey]);
  function changeView(v: 'list' | 'month') {
    setView(v);
    try {
      if (viewKey) localStorage.setItem(viewKey, v);
    } catch {
      /* ignoruj */
    }
  }

  const load = useCallback(async () => {
    try {
      const q = teamFilter ? `&team=${teamFilter}` : '';
      let url: string;
      if (view === 'month') {
        const from = new Date(month.getFullYear(), month.getMonth(), 1);
        const to = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59);
        url = `/events?from=${from.toISOString()}&to=${to.toISOString()}${q}`;
      } else {
        const from = new Date();
        from.setMonth(from.getMonth() - 1);
        url = `/events?from=${from.toISOString()}${q}`;
      }
      const list = await api<EventItem[]>(url);
      setEvents(list);
      {
        const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const gFrom = view === 'month' ? new Date(month.getFullYear(), month.getMonth(), 1) : new Date();
        const gTo = view === 'month' ? new Date(month.getFullYear(), month.getMonth() + 1, 0) : new Date(Date.now() + 30 * 86_400_000);
        api<Greeting[]>(`/greetings/calendar?from=${ymd(gFrom)}&to=${ymd(gTo)}${teamFilter ? `&team=${teamFilter}` : ''}`).then(setGreetings).catch(() => setGreetings([]));
      }
      api<Array<CalPoll & { open: boolean }>>('/polls').then((l) => setPolls(l.filter((p) => p.open))).catch(() => setPolls([]));
      if (canManage(me)) {
        const from = new Date(month.getFullYear(), month.getMonth(), 1);
        const to = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59);
        api<Occupancy[]>(`/pitches/occupancy?from=${from.toISOString()}&to=${to.toISOString()}`)
          .then(setOccupancy)
          .catch(() => setOccupancy([]));
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Načítanie zlyhalo');
    }
  }, [teamFilter, view, month, me]);

  useEffect(() => {
    api<Team[]>('/seasons/teams?withGk=1').then(setTeams).catch(() => {});
    api<string[]>('/events/locations').then(setVenues).catch(() => {});
    api<Pitch[]>('/pitches').then(setPitches).catch(() => {});
    api<Array<{ matchId: string }>>('/matches/my/nominated')
      .then((rows) => setNominatedMatchIds(new Set(rows.map((r) => r.matchId))))
      .catch(() => {});
    Promise.all([
      api<string[]>('/matches/opponents').catch(() => []),
      api<Array<{ name: string }>>('/clubs').catch(() => []),
    ])
      .then(([opp, clubs]) => {
        const names = new Set<string>([...opp, ...clubs.map((c) => c.name)]);
        setOpponents([...names].sort((a, b) => a.localeCompare(b, 'sk')));
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const tournamentTitles = useMemo(
    () => new Map(events.filter((e) => e.type === 'TOURNAMENT').map((e) => [e.id, e.title] as const)),
    [events],
  );

  const grouped = useMemo(() => {
    const now = Date.now();
    return {
      upcoming: events.filter((e) => new Date(e.startAt).getTime() >= now - 3 * 3600_000),
      past: events.filter((e) => new Date(e.startAt).getTime() < now - 3 * 3600_000).reverse(),
    };
  }, [events]);

  return (
    <div className="space-y-6">
      <datalist id="venue-list">
        {venues.map((v) => (
          <option key={v} value={v} />
        ))}
      </datalist>
      <datalist id="opponent-list">
        {opponents.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-club-900">Kalendár</h1>
        {canManage(me) && (
          <div className="flex flex-wrap gap-2">
            {regularTeams.length > 0 && (
              <Button variant="ghost" onClick={() => { setGkTraining(false); setTrainingOpen(true); }}>
                + Tréning
              </Button>
            )}
            {gkTeams.length > 0 && (
              <Button variant="ghost" onClick={() => { setGkTraining(true); setTrainingOpen(true); }}>
                + Tréning brankárov
              </Button>
            )}
            {regularTeams.length > 0 && (
              <Button variant="ghost" onClick={() => setMeetingOpen(true)}>
                + Rodičovské
              </Button>
            )}
            {regularTeams.length > 0 && <Button onClick={() => setMatchOpen(true)}>+ Zápas / turnaj</Button>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {/* filter družstiev len pre vedenie/trénerov; rodič/hráč vidí len svoje družstvá */}
        {canManage(me) && (
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600">Družstvo:</label>
            <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} className="rounded-md border border-gray-300 px-2 py-1 text-sm">
              <option value="">Všetky</option>
              {availableTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {/* prepínač zobrazenia — voľba sa pamätá pre daného používateľa */}
        <div className="ml-auto inline-flex overflow-hidden rounded-md border border-club-200">
          <button
            onClick={() => changeView('list')}
            className={`px-3 py-1 text-sm ${view === 'list' ? 'bg-club-600 text-white' : 'bg-white text-club-700'}`}
          >
            Najbližšie
          </button>
          <button
            onClick={() => changeView('month')}
            className={`px-3 py-1 text-sm ${view === 'month' ? 'bg-club-600 text-white' : 'bg-white text-club-700'}`}
          >
            Mesiac
          </button>
        </div>
      </div>

      {view === 'month' && (
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}>
            ‹
          </Button>
          <input
            type="month"
            value={`${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`}
            onChange={(e) => {
              const [y, mo] = e.target.value.split('-').map(Number);
              if (y && mo) setMonth(new Date(y, mo - 1, 1));
            }}
            className="rounded-md border border-gray-300 px-2 py-1 text-sm"
          />
          <Button variant="ghost" onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}>
            ›
          </Button>
          <Button variant="ghost" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); }}>
            Dnes
          </Button>
          {canManage(me) && pitches.length > 0 && (
            <div className="ml-2 flex items-center gap-2">
              <label className="text-sm text-gray-600">Obsadenosť plochy:</label>
              <select value={pitchFilter} onChange={(e) => setPitchFilter(e.target.value)} className="rounded-md border border-gray-300 px-2 py-1 text-sm">
                <option value="">— zobraziť udalosti —</option>
                {pitches.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      <ErrorText>{error}</ErrorText>

      {view === 'list' ? (
        <>
          <PollDeadlines polls={polls} />
          <GreetingsList greetings={greetings} />
          <UpcomingDayCards tournamentTitles={tournamentTitles} me={me} nominated={nominatedMatchIds} events={grouped.upcoming} />
          {grouped.past.length > 0 && <UpcomingDayCards tournamentTitles={tournamentTitles} me={me} nominated={nominatedMatchIds} title="Odohrané" newestFirst events={grouped.past.slice(0, 60)} />}
        </>
      ) : (
        <MonthView
          me={me}
          nominated={nominatedMatchIds}
          month={month}
          events={events}
          greetings={greetings}
          polls={polls}
          pitchOccupancy={pitchFilter ? occupancy.filter((o) => o.pitchId === pitchFilter) : null}
          onDayClick={canManage(me) ? setDayOpen : undefined}
         
        />
      )}

      <DayModal
        day={dayOpen}
        pitches={pitches}
        occupancy={occupancy}
        onClose={() => setDayOpen(null)}
        showRegular={regularTeams.length > 0}
        showGk={gkTeams.length > 0}
        onPick={(kind) => {
          setInitialDate(dayOpen ?? '');
          setDayOpen(null);
          if (kind === 'meeting') {
            setMeetingOpen(true);
            return;
          }
          if (kind === 'training' || kind === 'gk') {
            setGkTraining(kind === 'gk');
            setTrainingOpen(true);
          }
          else setMatchOpen(true);
        }}
      />
      <TrainingModal
        open={trainingOpen}
        goalkeeper={gkTraining}
        initialDate={initialDate}
        pitches={pitches}
        onClose={() => {
          setTrainingOpen(false);
          setInitialDate('');
        }}
        teams={gkTraining ? gkTeams : regularTeams}
        onDone={() => {
          setTrainingOpen(false);
          void load();
        }}
      />
      <MatchModal
        open={matchOpen}
        initialDate={initialDate}
        pitches={pitches}
        onClose={() => {
          setMatchOpen(false);
          setInitialDate('');
        }}
        teams={regularTeams}
        onDone={() => {
          setMatchOpen(false);
          void load();
        }}
      />
      <ParentMeetingModal
        open={meetingOpen}
        initialDate={initialDate}
        onClose={() => {
          setMeetingOpen(false);
          setInitialDate('');
        }}
        teams={regularTeams}
        canWholeClub={isStaff(me)}
        onDone={() => {
          setMeetingOpen(false);
          setInitialDate('');
          void load();
        }}
      />
    </div>
  );
}

const DAY_FILTERS: Array<{ key: string; label: string; match: (e: EventItem) => boolean }> = [
  { key: 'ALL', label: 'Všetko', match: () => true },
  { key: 'MATCH', label: 'Zápasy', match: (e) => !!e.match },
  { key: 'TRAINING', label: 'Tréningy', match: (e) => e.type === 'TRAINING' },
  { key: 'TOURNAMENT', label: 'Turnaje', match: (e) => e.type === 'TOURNAMENT' },
  { key: 'OTHER', label: 'Ostatné', match: (e) => !e.match && e.type !== 'TRAINING' && e.type !== 'TOURNAMENT' },
];
const DAYS_PAGE = 12;

/** Najbližšie udalosti ako karty dní (rovnaký štýl ako narodeniny a meniny); zobrazia sa len dni s udalosťami. */
function UpcomingDayCards({
  tournamentTitles,
  me,
  nominated,
  events,
  title = 'Najbližšie',
  newestFirst = false,
}: {
  tournamentTitles: Map<string, string>;
  me: Me | null;
  nominated: Set<string>;
  events: EventItem[];
  title?: string;
  newestFirst?: boolean;
}) {
  const [filter, setFilter] = useState('ALL');
  const [shown, setShown] = useState(DAYS_PAGE);
  const today = todayIsoBratislava();
  const f = DAY_FILTERS.find((x) => x.key === filter) ?? DAY_FILTERS[0]!;
  const days = useMemo(() => {
    const byDay = new Map<string, EventItem[]>();
    for (const e of events.filter(f.match)) {
      const k = e.startAt.slice(0, 10);
      byDay.set(k, [...(byDay.get(k) ?? []), e]);
    }
    const list = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b));
    return newestFirst ? list.reverse() : list;
  }, [events, f, newestFirst]);

  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="font-semibold text-club-800">{title}</h2>
        <div className="ml-auto flex flex-wrap gap-1.5">
          {DAY_FILTERS.map((x) => (
            <button
              key={x.key}
              type="button"
              onClick={() => setFilter(x.key)}
              className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${filter === x.key ? 'border-[var(--lime)] bg-[var(--lime)] text-[#0d1718]' : 'border-club-100 text-gray-500 hover:bg-club-50'}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>
      {days.length === 0 ? (
        <Card className="text-sm text-gray-500">{newestFirst ? 'Žiadne odohrané udalosti.' : 'Žiadne naplánované udalosti.'}</Card>
      ) : (
        <>
          <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(270px,1fr))]">
            {days.slice(0, shown).map(([date, items]) => {
              const isToday = date === today;
              const d = new Date(`${date}T00:00:00Z`);
              return (
                <div key={date} className={`overflow-hidden rounded-xl border bg-white ${isToday ? 'border-[var(--lime)] shadow-[0_0_24px_#c8f56744]' : 'border-club-100'}`}>
                  <div className={`flex items-baseline gap-2 px-3.5 py-2.5 ${isToday ? 'bg-[var(--lime)] text-[#0d1718]' : 'bg-club-50'}`}>
                    <b className="text-3xl font-bold leading-none tabular-nums">{d.getUTCDate()}.{d.getUTCMonth() + 1}.</b>
                    <span className="text-xs uppercase tracking-wider opacity-70">{d.toLocaleDateString('sk-SK', { timeZone: 'UTC', weekday: 'short' })}</span>
                    {isToday && <span className="ml-auto rounded bg-[#0d1718] px-2 py-0.5 text-xs font-bold tracking-widest text-[var(--lime)]">DNES</span>}
                  </div>
                  <ul>
                    {items.map((e) => {
                      const k = KINDS[e.type] ?? KINDS.CLUB_EVENT!;
                      const href = eventHref(me, e);
                      const audience = audienceLabel(e);
                      const badges = extraBadges(e, tournamentTitles);
                      const nom = !!e.match && nominated.has(e.match.id);
                      const body = (
                        <div className="flex gap-2.5 px-3 py-2.5">
                          <span className="w-12 shrink-0 pt-0.5 text-club-900">
                            <span className="block text-xl font-bold leading-none tabular-nums">{formatEventTimeSk(e.startAt)}</span>
                            {formatEventEndTimeSk(e.startAt, e.endAt) && (
                              <span className="mt-1 block text-[11px] font-semibold leading-none text-gray-500">do {formatEventEndTimeSk(e.startAt, e.endAt)}</span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1 leading-tight">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest" style={{ color: k.color }}>
                                {e.type === 'TRAINING' && <TrainingIcon goalkeeper={!!e.team?.isGoalkeeperGroup} size={16} />}
                                {e.type === 'PARENT_MEETING' && <ParentMeetingIcon size={16} />}
                                {typeLabel(e)}
                                {e.match ? ` · ${e.match.isHome ? 'doma' : 'vonku'}` : ''}
                              </span>
                              {e.team && (
                                <span className="rounded px-1.5 py-px text-xs font-extrabold" style={{ background: k.color, color: '#0d1718' }}>
                                  {compactTeam(e.team.name)}
                                </span>
                              )}
                              {e.recurrenceGroupId && <span className="text-[11px] text-gray-500">séria</span>}
                            </span>
                            {e.match ? (
                              <MatchTeams e={e} />
                            ) : (
                              <b className="mt-1 flex items-center gap-1.5 text-sm text-club-900">
                                {e.logoUrl && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={e.logoUrl} alt="" className="h-6 w-6 shrink-0 rounded-full object-contain" />
                                )}
                                {e.title}
                              </b>
                            )}
                            {e.match && (
                              <span className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                                <JerseyBadges colors={e.match.jerseyColors} />
                                Zraz: {formatEventTimeSk(matchMeetTime(e)!)}
                              </span>
                            )}
                            {e.type === 'TRAINING' && <TrainingNotesView notes={e.infoText} items={e.bringItems} ballSize={e.ballSize} />}
                            {e.type === 'TRAINING' && canManage(me) && <MatchMediaChips videos={e._count?.videos} photos={e._count?.photos} />}
                            {e.match && canManage(me) && (
                              <MatchMediaChips videos={e.match._count?.videos} photos={e.match._count?.photos} videoUrl={e.match.videoUrl} highlightsUrl={e.match.highlightsUrl} />
                            )}
                            {(badges.length > 0 || nom) && (
                              <span className="mt-1 flex flex-wrap gap-1">
                                {badges.map((b) => (
                                  <span key={b} className="rounded bg-amber-100 px-1.5 py-px text-[11px] font-medium text-amber-800">{b}</span>
                                ))}
                                {nom && <span className="rounded bg-green-100 px-1.5 py-px text-[11px] font-medium text-green-700">Nominovaný</span>}
                              </span>
                            )}
                            {audience && <span className="mt-1 block text-xs text-club-700">Pre: {audience}</span>}
                            {(e.location || e.address) && (
                              <small className="mt-1 block text-xs text-gray-500">
                                {e.location}
                                {e.location && e.address ? ' · ' : ''}
                                {e.address}
                              </small>
                            )}
                          </span>
                        </div>
                      );
                      return (
                        <li key={e.id} className="border-t border-club-100" style={{ borderLeft: `4px solid ${k.color}` }}>
                          {href ? (
                            <Link href={href} className="block hover:bg-club-50">
                              {body}
                            </Link>
                          ) : (
                            body
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
          {(shown > DAYS_PAGE || days.length > shown) && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              {shown > DAYS_PAGE && (
                <Button type="button" variant="ghost" onClick={() => setShown(Math.max(DAYS_PAGE, shown - DAYS_PAGE))}>
                  ‹ Zobraziť menej
                </Button>
              )}
              {days.length > shown && (
                <Button type="button" onClick={() => setShown(shown + DAYS_PAGE)}>
                  Zobraziť ďalšie dni ({days.length - shown}) ›
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function MonthView({
  me,
  nominated,
  month,
  events,
  greetings,
  polls,
  pitchOccupancy,
  onDayClick,
}: {
  me: Me | null;
  nominated: Set<string>;
  month: Date;
  events: EventItem[];
  greetings: Greeting[];
  polls: CalPoll[];
  /** zvolená plocha: namiesto udalostí sa v bunkách zobrazí jej obsadenosť */
  pitchOccupancy: Occupancy[] | null;
  /** klik na deň (len pre vedenie/trénera) → vytvorenie tréningu/zápasu */
  onDayClick?: (day: string) => void;
}) {
  const year = month.getFullYear();
  const m = month.getMonth();
  const startWeekday = (new Date(year, m, 1).getDay() + 6) % 7; // Po = 0
  const daysInMonth = new Date(year, m + 1, 0).getDate();

  const byDay = new Map<number, EventItem[]>();
  for (const e of events) {
    // čas udalosti je vedený ako UTC „nástenný" čas → deň čítame z UTC komponentov
    const d = new Date(e.startAt);
    if (d.getUTCFullYear() === year && d.getUTCMonth() === m) {
      const arr = byDay.get(d.getUTCDate()) ?? [];
      arr.push(e);
      byDay.set(d.getUTCDate(), arr);
    }
  }

  const greetByDay = new Map<number, Greeting[]>();
  for (const g of greetings) {
    const [gy, gm, gd] = g.date.split('-').map(Number);
    if (gy === year && gm === m + 1 && gd) greetByDay.set(gd, [...(greetByDay.get(gd) ?? []), g]);
  }

  const pollByDay = new Map<number, CalPoll[]>();
  for (const p of polls) {
    const k = pollDay(p);
    if (k.y === year && k.m === m) pollByDay.set(k.d, [...(pollByDay.get(k.d) ?? []), p]);
  }

  const occByDay = new Map<number, Occupancy[]>();
  for (const o of pitchOccupancy ?? []) {
    const d = new Date(o.startAt);
    if (d.getUTCFullYear() === year && d.getUTCMonth() === m) {
      const arr = occByDay.get(d.getUTCDate()) ?? [];
      arr.push(o);
      occByDay.set(d.getUTCDate(), arr);
    }
  }
  const dayKey = (d: number) => `${year}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const cells: Array<number | null> = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const today = new Date();
  const isToday = (d: number) => today.getFullYear() === year && today.getMonth() === m && today.getDate() === d;

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-gray-500">
          {['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'].map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => (
            <div
              key={i}
              onClick={d && onDayClick ? () => onDayClick(dayKey(d)) : undefined}
              className={`min-h-[7.5rem] rounded border p-1.5 ${
                d ? (isToday(d) ? 'border-club-500 bg-club-50' : 'border-club-100 bg-white') : 'border-transparent'
              } ${d && !isToday(d) && i % 7 >= 5 ? 'bg-club-50/40' : ''} ${
                d && onDayClick ? 'cursor-pointer hover:bg-club-50' : ''
              }`}
            >
              {d && (
                <>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={`text-sm font-bold ${
                        isToday(d) ? 'rounded-sm bg-club-500 px-1.5 text-white' : 'text-gray-400'
                      }`}
                    >
                      {d}
                    </span>
                    {(byDay.get(d) ?? []).length > 0 && !pitchOccupancy && (
                      <span className="text-[10px] text-gray-400">{(byDay.get(d) ?? []).length}×</span>
                    )}
                  </div>
                  <div className="space-y-1">
                    {pitchOccupancy &&
                      (occByDay.get(d) ?? []).map((o) => (
                        <div
                          key={o.id}
                          title={`${formatEventTimeSk(o.startAt)}${o.endAt ? `–${formatEventTimeSk(o.endAt)}` : ''} · ${o.teamName ?? ''} ${o.title}`}
                          className="truncate rounded bg-amber-100 px-1 py-0.5 text-[11px] text-amber-900"
                        >
                          {formatEventTimeSk(o.startAt)}
                          {o.endAt ? `–${formatEventTimeSk(o.endAt)}` : ''} {o.teamName ?? o.title}
                        </div>
                      ))}
                    {!pitchOccupancy &&
                      (greetByDay.get(d) ?? []).map((g, gi) => (
                        <div
                          key={`g${gi}`}
                          title={`${g.kind === 'BIRTHDAY' ? 'Narodeniny' : 'Meniny'}${g.teamName ? ` · ${g.teamName}` : ''}`}
                          className={`truncate rounded px-1 py-0.5 text-[11px] font-semibold ${g.kind === 'BIRTHDAY' ? 'bg-pink-100 text-pink-900' : 'bg-yellow-100 text-yellow-900'}`}
                        >
                          {greetingLabel(g)}
                        </div>
                      ))}
                    {!pitchOccupancy &&
                      (pollByDay.get(d) ?? []).map((p) => (
                        <a
                          key={p.id}
                          href="/portal/ankety"
                          onClick={(ev) => ev.stopPropagation()}
                          title={`Uzávierka ankety: ${p.question}`}
                          className="block truncate rounded bg-blue-100 px-1 py-0.5 text-[11px] font-semibold text-blue-900"
                        >
                          🗳 {p.question}
                        </a>
                      ))}
                    {pitchOccupancy && (occByDay.get(d) ?? []).length === 0 && (
                      <div className="text-[11px] text-green-700">voľné</div>
                    )}
                    {(pitchOccupancy ? [] : byDay.get(d) ?? [])
                      .slice()
                      .sort((a, b) => a.startAt.localeCompare(b.startAt))
                      .map((e) => {
                        const href = eventHref(me, e);
                        // zápas: farba podľa kategórie družstva + písomné označenie družstva
                        const c = e.team ? categoryColor(e.team.teamCategory.code) : eventTypeColor(e.type);
                        const time = formatEventTimeRangeSk(e.startAt, e.endAt);
                        const isNominated = !!e.match && nominated.has(e.match.id);
                        // zápas aj tréning: názov družstva (bez medzier) hneď za časom;
                        // tréning má formát „U15A Tréning" (družstvo, potom typ)
                        const label = `${
                          e.match
                            ? `${e.team ? `${compactTeam(e.team.name)} ` : ''}⚽ ${e.match.opponent}`
                            : `${e.team ? `${compactTeam(e.team.name)} ` : ''}${typeLabel(e)}`
                        }${e.match?.isFriendly ? ' (prát.)' : ''}${isNominated ? ' ✓' : ''}`;
                        const trainIcon =
                          e.type === 'TRAINING' ? (
                            <TrainingIcon goalkeeper={!!e.team?.isGoalkeeperGroup} size={15} />
                          ) : e.type === 'PARENT_MEETING' ? (
                            <ParentMeetingIcon size={15} />
                          ) : null;
                        const jc = e.match?.jerseyColors ?? [];
                        const jersey =
                          jc.length > 0 ? (
                            <span className="flex shrink-0 items-center gap-0.5">
                              {(['LIGHT', 'DARK'] as const)
                                .filter((c) => jc.includes(c))
                                .map((c) => (
                                  <JerseyIcon
                                    key={c}
                                    color={c}
                                    size={11}
                                    title={`Dres: ${c === 'DARK' ? 'modrý' : 'biely'}`}
                                  />
                                ))}
                            </span>
                          ) : null;
                        return href ? (
                          <Link
                            key={e.id}
                            href={href}
                            title={`${time} · ${label}`}
                            onClick={(ev) => ev.stopPropagation()}
                            className={`flex items-center gap-1 truncate rounded-sm py-0.5 pl-1.5 pr-1 text-[11px] leading-snug hover:brightness-125 ${
                              e.match ? 'font-semibold' : 'opacity-80'
                            }`}
                            style={{ backgroundColor: c.bg, color: c.text, borderLeft: `3px solid ${c.text}` }}
                          >
                            {jersey}{trainIcon}{e.type === 'TRAINING' && canManage(me) ? <MediaBadge photos={e._count?.photos} videos={e._count?.videos} /> : null}
                            <span className="truncate"><b className="mr-1 font-bold tabular-nums">{time}</b>{label}</span>
                          </Link>
                        ) : (
                          <div
                            key={e.id}
                            title={`${time} · ${label}`}
                            className={`flex items-center gap-1 truncate  rounded-sm py-0.5 pl-1.5 pr-1 text-[11px] leading-snug hover:brightness-125 ${
                              e.match ? 'font-semibold' : 'opacity-80'
                            }`}
                            style={{ backgroundColor: c.bg, color: c.text, borderLeft: `3px solid ${c.text}` }}
                          >
                            {jersey}{trainIcon}{e.type === 'TRAINING' && canManage(me) ? <MediaBadge photos={e._count?.photos} videos={e._count?.videos} /> : null}
                            <span className="truncate"><b className="mr-1 font-bold tabular-nums">{time}</b>{label}</span>
                          </div>
                        );
                      })}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Klik na deň v kalendári: obsadenosť plôch v ten deň + rezervácia (tréning / zápas). */
function DayModal({
  day,
  pitches,
  occupancy,
  onClose,
  onPick,
  showRegular,
  showGk,
}: {
  day: string | null;
  pitches: Pitch[];
  occupancy: Occupancy[];
  onClose: () => void;
  onPick: (kind: 'training' | 'gk' | 'match' | 'meeting') => void;
  showRegular: boolean;
  showGk: boolean;
}) {
  const items = day ? occupancy.filter((o) => o.startAt.slice(0, 10) === day) : [];
  const [y, mo, d] = (day ?? '').split('-');
  return (
    <Modal open={!!day} onClose={onClose} title={day ? `${Number(d)}. ${Number(mo)}. ${y}` : ''}>
      <div className="space-y-4">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-club-800">Obsadenosť plôch</h3>
          {pitches.length === 0 && <p className="text-sm text-gray-500">Hracie plochy pridáte v Nastaveniach.</p>}
          {pitches.map((p) => {
            const mine = items.filter((o) => o.pitchId === p.id);
            return (
              <div key={p.id} className="rounded border border-club-100 p-2 text-sm">
                <div className="font-medium text-club-900">
                  {p.name} <span className="font-normal text-gray-500">· {SURFACE_LABELS_SK[p.surface]}</span>
                </div>
                {mine.length === 0 ? (
                  <div className="text-green-700">Voľné celý deň</div>
                ) : (
                  <ul className="text-amber-900">
                    {mine.map((o) => (
                      <li key={o.id}>
                        {formatEventTimeSk(o.startAt)}
                        {o.endAt ? `–${formatEventTimeSk(o.endAt)}` : ''} · {o.teamName ? `${o.teamName} · ` : ''}
                        {o.title}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Zavrieť
          </Button>
          {showRegular && (
            <Button variant="ghost" onClick={() => onPick('training')}>
              + Tréning
            </Button>
          )}
          {showGk && (
            <Button variant="ghost" onClick={() => onPick('gk')}>
              + Tréning brankárov
            </Button>
          )}
          {showRegular && (
            <Button variant="ghost" onClick={() => onPick('meeting')}>
              + Rodičovské
            </Button>
          )}
          {showRegular && <Button onClick={() => onPick('match')}>+ Zápas</Button>}
        </div>
      </div>
    </Modal>
  );
}

function TrainingModal({
  open,
  goalkeeper = false,
  initialDate,
  pitches,
  onClose,
  teams,
  onDone,
}: {
  open: boolean;
  goalkeeper?: boolean;
  initialDate: string;
  pitches: Pitch[];
  onClose: () => void;
  teams: Team[];
  onDone: () => void;
}) {
  const baseTitle = goalkeeper ? 'Tréning brankárov' : 'Tréning';
  const [recurring, setRecurring] = useState(true);
  const [pitchId, setPitchId] = useState('');
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const teamId = teamIds[0] ?? '';
  const [title, setTitle] = useState(baseTitle);
  useEffect(() => {
    if (open) setTitle(baseTitle);
  }, [open, baseTitle]);
  const [location, setLocation] = useState('');
  const [address, setAddress] = useState('');
  const [weekdays, setWeekdays] = useState<number[]>([2, 5]);
  const [surface, setSurface] = useState('');
  const [startTime, setStartTime] = useState('16:00');
  const [endTime, setEndTime] = useState('17:00');
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [date, setDate] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<TrainingItem[]>([]);
  const [ballSize, setBallSize] = useState<number | null>(null);
  const [shared, setShared] = useState<{ message: string; conflicts: Array<{ teamName: string; title: string; startAt: string; endAt: string | null }> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) setTeamIds([]);
  }, [open]);
  useEffect(() => {
    if (open && teams[0] && teamIds.length === 0) setTeamIds([teams[0].id]);
  }, [open, teams, teamIds]);
  // predvolená plocha sa nastaví len pri otvorení (nie pri každej zmene — inak by sa „iné miesto“ hneď prepísalo)
  useEffect(() => {
    if (open && pitches[0]) setPitchId((cur) => cur || pitches[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pitches.length]);
  useEffect(() => {
    if (open && initialDate) {
      setRecurring(false);
      setDate(initialDate);
    }
  }, [open, initialDate]);

  function onStartChange(v: string) {
    setStartTime(v);
    if (v) setEndTime(addMinutesToHhmm(v, defaultEventMinutes('TRAINING')));
  }
  const endInvalid = !!startTime && !!endTime && endTime <= startTime;
  const endMissing = !!pitchId && !endTime;

  function toggleDay(d: number) {
    setWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  }

  async function submit(allowSharedPitch = false) {
    if (endInvalid) return setError('Koniec musí byť po začiatku');
    if (endMissing) return setError('Pri vybranej hracej ploche zadajte koniec');
    setBusy(true);
    setError(null);
    setShared(null);
    try {
      if (recurring) {
        await api('/events/recurring', {
          method: 'POST',
          body: JSON.stringify({ title, teamId, teamIds, weekdays, startTime, endTime, from, until, ...placeFields(pitchId, location, surface), isPublic, allowSharedPitch, address: address.trim() || undefined, infoText: notes.trim() || undefined, bringItems: items, ballSize: items.includes('BALL') ? ballSize : null }),
        });
      } else {
        await api('/events', {
          method: 'POST',
          body: JSON.stringify({
            type: 'TRAINING',
            title,
            teamId,
            teamIds,
            startAt: `${date}T${startTime}:00.000Z`,
            endAt: endTime ? `${date}T${endTime}:00.000Z` : undefined,
            ...placeFields(pitchId, location, surface),
            isPublic,
            allowSharedPitch,
            address: address.trim() || undefined,
            infoText: notes.trim() || undefined,
            bringItems: items,
            ballSize: items.includes('BALL') ? ballSize : null,
          }),
        });
      }
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.body.code === 'PITCH_SHARED') {
        setShared({ message: e.message, conflicts: e.body.conflicts ?? [] });
        return;
      }
      setError(e instanceof Error ? e.message : 'Uloženie zlyhalo');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={goalkeeper ? 'Nový tréning brankárov' : 'Nový tréning'}>
      <div className="space-y-4">
        <div className="flex gap-2">
          <Button variant={recurring ? 'primary' : 'ghost'} onClick={() => setRecurring(true)}>
            Opakovaný
          </Button>
          <Button variant={!recurring ? 'primary' : 'ghost'} onClick={() => setRecurring(false)}>
            Jednorazový
          </Button>
        </div>
        <div>
          <label className={labelCls}>Družstvá (možno vybrať viac)</label>
          <div className="mt-1 flex flex-wrap gap-1">
            {teams.map((tm) => {
              const on = teamIds.includes(tm.id);
              return (
                <button
                  key={tm.id}
                  type="button"
                  onClick={() => setTeamIds((prev) => (on ? prev.filter((x) => x !== tm.id) : [...prev, tm.id]))}
                  className={`rounded px-2 py-1 text-sm ${on ? 'bg-club-600 text-white' : 'bg-club-50 text-club-700'}`}
                >
                  {tm.name}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <label className={labelCls}>Názov</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
        </div>

        {recurring ? (
          <>
            <div>
              <label className={labelCls}>Dni v týždni</label>
              <div className="mt-1 flex gap-1">
                {WEEKDAY_SHORT_SK.map((lbl, i) => (
                  <button
                    key={i}
                    onClick={() => toggleDay(i)}
                    className={`h-9 w-9 rounded text-sm font-medium ${
                      weekdays.includes(i) ? 'bg-club-600 text-white' : 'bg-club-50 text-club-700'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Od (dátum)</label>
                <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Do (dátum)</label>
                <input type="date" value={until} onChange={(e) => setUntil(e.target.value)} className={inputCls} />
              </div>
            </div>
          </>
        ) : (
          <div>
            <label className={labelCls}>Dátum</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Začiatok</label>
            <input type="time" value={startTime} onChange={(e) => onStartChange(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Koniec{pitchId ? ' *' : ''}</label>
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputCls} />
          </div>
        </div>
        <PitchPicker pitches={pitches} pitchId={pitchId} onPitch={setPitchId} location={location} onLocation={setLocation} surface={surface} onSurface={setSurface} address={address} onAddress={setAddress} />

        <TrainingNotesFields notes={notes} onNotes={setNotes} items={items} onItems={setItems} ballSize={ballSize} onBallSize={setBallSize} />

        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          Zverejniť v kalendári na verejnom webe
        </label>

        <ErrorText>{error}</ErrorText>
        {shared && (
          <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">{shared.message}</p>
            <ul className="mt-1 list-disc pl-5">
              {shared.conflicts.slice(0, 5).map((c, i) => (
                <li key={i}>
                  {c.teamName} — {c.title}, {new Date(c.startAt).toLocaleString('sk-SK', { timeZone: 'UTC', dateStyle: 'short', timeStyle: 'short' })}
                </li>
              ))}
              {shared.conflicts.length > 5 && <li>… a ďalšie ({shared.conflicts.length - 5})</li>}
            </ul>
            <p className="mt-1">Tréner družstva, ktoré už plochu má, dostane e-mail o ďalšom družstve.</p>
            <div className="mt-2 flex gap-2">
              <Button variant="ghost" onClick={() => setShared(null)}>
                Späť
              </Button>
              <Button onClick={() => submit(true)} disabled={busy}>
                Napriek tomu rezervovať
              </Button>
            </div>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Zrušiť
          </Button>
          <Button onClick={() => submit()} disabled={busy || !!shared || !teamId || endInvalid || endMissing}>
            {busy ? 'Ukladám…' : recurring ? 'Vytvoriť sériu' : 'Vytvoriť'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

interface ClubItem {
  id: string;
  name: string;
  logoUrl: string | null;
}


function MatchModal({
  open,
  initialDate,
  pitches,
  onClose,
  teams,
  onDone,
}: {
  open: boolean;
  initialDate: string;
  pitches: Pitch[];
  onClose: () => void;
  teams: Team[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [pitchId, setPitchId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [type, setType] = useState<'MATCH' | 'FRIENDLY' | 'TOURNAMENT'>('MATCH');
  const [opponent, setOpponent] = useState('');
  const [tournamentTitle, setTournamentTitle] = useState('');
  const [clubs, setClubs] = useState<ClubItem[]>([]);
  const [participants, setParticipants] = useState<string[]>([]);
  const [isHome, setIsHome] = useState(true);
  const [jerseyColors, setJerseyColors] = useState<JerseyColor[]>([]);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:30');
  const [location, setLocation] = useState('');
  const [address, setAddress] = useState('');
  const [surface, setSurface] = useState('');
  const [tFormat, setTFormat] = useState('');
  const [tInfo, setTInfo] = useState('');
  const [tUrl, setTUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // predvolený koniec = začiatok + dĺžka podľa kategórie družstva / typu
  const catCode = teams.find((t) => t.id === teamId)?.teamCategory.code;
  useEffect(() => {
    if (time) setEndTime(addMinutesToHhmm(time, defaultEventMinutes(type === 'TOURNAMENT' ? 'TOURNAMENT' : 'MATCH', catCode)));
  }, [time, type, catCode]);
  // turnaj: zoznam hál/plôch sa ponúka vždy (aj pri „vonku“); zápas len doma
  const pickPitch = isHome || type === 'TOURNAMENT';
  const usePitch = pickPitch && !!pitchId;
  const endInvalid = !!time && !!endTime && endTime <= time;
  const endMissing = usePitch && !endTime;

  useEffect(() => {
    if (open && teams[0] && !teamId) setTeamId(teams[0].id);
  }, [open, teams, teamId]);
  // predvolená plocha sa nastaví len pri otvorení (nie pri každej zmene — inak by sa „iné miesto“ hneď prepísalo)
  useEffect(() => {
    if (open && pitches[0]) setPitchId((cur) => cur || pitches[0]!.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pitches.length]);
  useEffect(() => {
    if (open && initialDate) setDate(initialDate);
  }, [open, initialDate]);
  useEffect(() => {
    if (open && clubs.length === 0) {
      api<ClubItem[]>('/clubs').then(setClubs).catch(() => {});
    }
  }, [open, clubs.length]);

  async function submit() {
    if (endInvalid) return setError('Koniec musí byť po začiatku');
    if (endMissing) return setError('Pri vybranej hracej ploche zadajte koniec');
    setBusy(true);
    setError(null);
    try {
      const team = teams.find((t) => t.id === teamId);
      const body =
        type === 'TOURNAMENT'
          ? {
              type: 'TOURNAMENT',
              title: tournamentTitle.trim() || `Turnaj ${team?.name ?? ''}`.trim(),
              teamId,
              startAt: `${date}T${time}:00.000Z`,
              endAt: endTime ? `${date}T${endTime}:00.000Z` : undefined,
              ...placeFields(pitchId, location, surface),
              address: address.trim() || undefined,
              participants,
              tournamentFormat: tFormat.trim() || undefined,
              infoText: tInfo.trim() || undefined,
              infoUrl: tUrl.trim() || undefined,
            }
          : null;
      if (body) {
        await api('/events', { method: 'POST', body: JSON.stringify(body) });
        onDone();
        return;
      }
      const created = await api<{ match?: { id: string } | null }>('/events', {
        method: 'POST',
        body: JSON.stringify({
          type: 'MATCH',
          friendly: type === 'FRIENDLY' ? true : undefined,
          title: isHome ? `${team?.name} vs ${opponent}` : `${opponent} vs ${team?.name}`,
          teamId,
          startAt: `${date}T${time}:00.000Z`,
          endAt: endTime ? `${date}T${endTime}:00.000Z` : undefined,
          ...placeFields(isHome ? pitchId : '', location, surface),
          opponent,
          isHome,
          jerseyColors,
          address: address.trim() || undefined,
        }),
      });
      onDone();
      // po založení zápasu rovno na jeho detail: nominácia a rozostavenie hráčov
      if (created.match?.id) router.push(`/portal/zapasy/${created.match.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Uloženie zlyhalo');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nový zápas / turnaj">
      <div className="space-y-4">
        <div>
          <label className={labelCls}>Družstvo</label>
          <select value={teamId} onChange={(e) => setTeamId(e.target.value)} className={inputCls}>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Typ</label>
            <select value={type} onChange={(e) => setType(e.target.value as 'MATCH' | 'FRIENDLY' | 'TOURNAMENT')} className={inputCls}>
              <option value="MATCH">Zápas (SFZ)</option>
              <option value="FRIENDLY">Priateľský zápas (mimo SFZ)</option>
              <option value="TOURNAMENT">Turnaj</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Doma / vonku</label>
            <select value={isHome ? '1' : '0'} onChange={(e) => setIsHome(e.target.value === '1')} className={inputCls}>
              <option value="1">Doma</option>
              <option value="0">Vonku</option>
            </select>
          </div>
        </div>
        {type === 'TOURNAMENT' ? (
          <>
            <div>
              <label className={labelCls}>Názov turnaja</label>
              <input value={tournamentTitle} onChange={(e) => setTournamentTitle(e.target.value)} className={inputCls} placeholder="napr. Jarný turnaj" />
            </div>
            <ClubPicker clubs={clubs} selected={participants} onChange={setParticipants} />
          </>
        ) : (
          <div>
            <OpponentPicker clubs={clubs} value={opponent} onChange={setOpponent} />
            {type === 'FRIENDLY' && (
              <p className="mt-1 text-xs text-gray-500">
                Priateľský zápas nie je súčasťou SFZ – synchronizácia s futbalnetom ho neovplyvní.
              </p>
            )}
          </div>
        )}
        {type !== 'TOURNAMENT' && (
          <div className="space-y-3">
            <JerseyPicker value={jerseyColors} onChange={setJerseyColors} />
          </div>
        )}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Dátum</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Začiatok</label>
            <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Koniec{usePitch ? ' *' : ''}</label>
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputCls} />
          </div>
        </div>
        {pickPitch ? (
          <PitchPicker pitches={pitches} pitchId={pitchId} onPitch={setPitchId} location={location} onLocation={setLocation} surface={surface} onSurface={setSurface} address={address} onAddress={setAddress} />
        ) : (
          <PitchPicker pitches={[]} pitchId="" onPitch={() => {}} location={location} onLocation={setLocation} surface={surface} onSurface={setSurface} address={address} onAddress={setAddress} />
        )}
        {type === 'TOURNAMENT' && (
          <TournamentInfoFields format={tFormat} onFormat={setTFormat} info={tInfo} onInfo={setTInfo} url={tUrl} onUrl={setTUrl} />
        )}
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Zrušiť
          </Button>
          <Button onClick={submit} disabled={busy || !teamId || (type !== 'TOURNAMENT' && !opponent) || !date || endInvalid || endMissing}>
            {busy ? 'Ukladám…' : 'Vytvoriť'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}


/** Najbližšie narodeniny a meniny (30 dní): karta pre každý deň, dnešná zvýraznená; len krstné meno + družstvo. */
function GreetingsList({ greetings }: { greetings: Greeting[] }) {
  const stripRef = useRef<HTMLDivElement>(null);
  if (greetings.length === 0) return null;
  const days = groupGreetingsByDay(greetings);
  const today = todayIsoBratislava();
  const parts = (iso: string) => {
    const d = new Date(`${iso}T00:00:00Z`);
    return {
      day: `${d.getUTCDate()}.${d.getUTCMonth() + 1}.`,
      weekday: d.toLocaleDateString('sk-SK', { timeZone: 'UTC', weekday: 'short' }),
    };
  };
  const scroll = (dir: number) => stripRef.current?.scrollBy({ left: dir * 440, behavior: 'smooth' });
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-bold text-club-900">Narodeniny a meniny</h2>
        <div className="flex gap-1">
          <button type="button" onClick={() => scroll(-1)} aria-label="Skôr" className="h-7 w-7 rounded border border-club-100 text-club-700 hover:bg-club-50">
            ‹
          </button>
          <button type="button" onClick={() => scroll(1)} aria-label="Neskôr" className="h-7 w-7 rounded border border-club-100 text-club-700 hover:bg-club-50">
            ›
          </button>
        </div>
      </div>
      <div ref={stripRef} className="flex snap-x gap-3 overflow-x-auto pb-2">
        {days.map((d) => {
          const isToday = d.date === today;
          const p = parts(d.date);
          return (
            <div
              key={d.date}
              className={`w-52 shrink-0 snap-start overflow-hidden rounded-xl border bg-white ${isToday ? 'border-[var(--lime)] shadow-[0_0_24px_#c8f56744]' : 'border-club-100'}`}
            >
              <div className={`flex items-baseline gap-2 px-3.5 py-2.5 ${isToday ? 'bg-[var(--lime)] text-[#0d1718]' : 'bg-club-50'}`}>
                <b className="text-3xl font-bold leading-none tabular-nums">{p.day}</b>
                <span className="text-xs uppercase tracking-wider opacity-70">{p.weekday}</span>
                {isToday && <span className="ml-auto rounded bg-[#0d1718] px-2 py-0.5 text-xs font-bold tracking-widest text-[var(--lime)]">DNES</span>}
              </div>
              <ul className="divide-y divide-club-100">
                {d.people.map((person) => (
                  <li key={`${person.kind}-${person.firstName}`} className="flex items-center gap-2.5 px-3.5 py-2">
                    <span className="text-xl" aria-hidden>
                      {person.kind === 'BIRTHDAY' ? '🎂' : '🎉'}
                    </span>
                    <span className="min-w-0 leading-tight">
                      <b className={`block truncate ${person.kind === 'BIRTHDAY' ? 'text-[var(--lime)]' : 'text-club-700'}`}>{person.firstName}</b>
                      <small className="block text-xs text-gray-500">
                        {person.kind === 'BIRTHDAY' ? 'narodeniny' : 'meniny'}
                        {person.teams.length > 0 ? ` · ${person.teams.join(', ')}` : ''}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </section>
  );
}
