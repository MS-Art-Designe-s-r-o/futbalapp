import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Alert, FlatList, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { eventTypeColor, trainingItemTexts, formatEventDateSk, formatEventDateTimeSk, formatEventTimeSk, formatEventEndTimeSk, formatEventTimeRangeSk, groupGreetingsByDay, todayIsoBratislava, type GreetingDay } from '@fkknv/shared';
import { api, setToken } from '@/api';
import { flush } from '@/offline';
import { registerForPushNotifications } from '@/notifications';
import { canManage, canManageTeam, fetchMe, isParent, type Me } from '@/auth';
import { ui } from '@/theme';
import { JerseyPair, jerseyList } from '@/JerseySwatch';
import { ParentMeetingIcon } from '@/ParentMeetingIcon';
import { checkForUpdateNow, runningBundleLabel } from '@/updates';

interface EventItem {
  id: string;
  type: string;
  title: string;
  startAt: string;
  endAt?: string | null;
  location: string | null;
  address?: string | null;
  parentEventId?: string | null;
  _count?: { photos: number; videos: number };
  infoText?: string | null;
  bringItems?: string[];
  ballSize?: number | null;
  logoUrl?: string | null;
  tournamentOrder?: number | null;
  parent?: { id: string; title: string } | null;
  team: { id: string; name: string; isGoalkeeperGroup?: boolean } | null;
  audienceTeams?: Array<{ id: string; name: string }>;
  match: {
    id: string;
    opponent: string;
    isHome: boolean;
    opponentLogo: string | null;
    isFriendly?: boolean;
    meetAt: string | null;
    jerseyColor?: 'DARK' | 'LIGHT' | null;
    jerseyColors?: ('DARK' | 'LIGHT')[];
  } | null;
}

// logo nášho klubu (FK Košická Nová Ves) z futbalnetu
const OUR_LOGO = 'https://api.sportnet.online/data/ppo/fk-kosicka-nova-ves.futbalnet.sk/logo';

/** Narodeniny / meniny v kalendári: len krstné meno, druh a družstvo (bez veku). */
const ITEM_ICON: Record<string, string> = { INDOOR_SHOES: '👟', TURF_SHOES: '👟', CLEATS: '⚽', WINTER_RUNNING_SHOES: '🥾', JUMP_ROPE: '🪢', BALL: '⚽', WATER_BOTTLE: '💧' };

/** Čo si priniesť na tréning + poznámka trénera. */
function TrainingNotes({ e, compact }: { e: EventItem; compact?: boolean }) {
  const texts = trainingItemTexts(e.bringItems, e.ballSize);
  const note = e.infoText?.trim();
  if (texts.length === 0 && !note) return null;
  const icons = (e.bringItems ?? []).map((i) => ITEM_ICON[i]).filter(Boolean);
  return (
    <View style={{ marginTop: 4 }}>
      {texts.length > 0 && (
        <Text style={{ color: ui.lime, fontSize: compact ? 11 : 13, fontWeight: '700' }}>
          {icons.join(' ')} {texts.join(' · ')}
        </Text>
      )}
      {note ? (
        <Text style={{ color: ui.muted, fontSize: compact ? 11 : 13 }} numberOfLines={compact ? 2 : undefined}>
          📝 {note}
        </Text>
      ) : null}
    </View>
  );
}

interface Greeting {
  date: string;
  kind: 'BIRTHDAY' | 'NAMEDAY';
  firstName: string;
  teamName: string | null;
}
const greetingText = (g: Greeting) =>
  `${g.kind === 'BIRTHDAY' ? '🎂' : '🎉'} ${g.firstName} ${g.kind === 'BIRTHDAY' ? 'má narodeniny' : 'má meniny'}${g.teamName ? ` · ${g.teamName}` : ''}`;
const fmtGreetDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('sk-SK', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'numeric' });

/** Karty dní s narodeninami a menami (posúvajú sa do strany); dnešná karta svieti. */
function GreetingStrip({ days }: { days: GreetingDay[] }) {
  const today = todayIsoBratislava();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gStrip} style={styles.gStripWrap}>
      {days.map((d) => {
        const isToday = d.date === today;
        const dt = new Date(`${d.date}T00:00:00Z`);
        const day = `${dt.getUTCDate()}.${dt.getUTCMonth() + 1}.`;
        const weekday = dt.toLocaleDateString('sk-SK', { timeZone: 'UTC', weekday: 'short' });
        return (
          <View key={d.date} style={[styles.gCard, isToday && styles.gCardToday]}>
            <View style={[styles.gTop, isToday && styles.gTopToday]}>
              <Text style={[styles.gDay, isToday && { color: ui.onLime }]}>{day}</Text>
              <Text style={[styles.gWeekday, isToday && { color: ui.onLime }]}>{weekday.toUpperCase()}</Text>
              {isToday && (
                <View style={styles.gRibbon}>
                  <Text style={styles.gRibbonText}>DNES</Text>
                </View>
              )}
            </View>
            {d.people.map((p) => (
              <View key={`${p.kind}-${p.firstName}`} style={styles.gItem}>
                <Text style={styles.gIcon}>{p.kind === 'BIRTHDAY' ? '🎂' : '🎉'}</Text>
                <View style={{ flexShrink: 1 }}>
                  <Text style={[styles.gName, { color: p.kind === 'BIRTHDAY' ? ui.lime : '#7fb0ff' }]} numberOfLines={1}>
                    {p.firstName}
                  </Text>
                  <Text style={styles.gMeta}>
                    {p.kind === 'BIRTHDAY' ? 'narodeniny' : 'meniny'}
                    {p.teams.length ? ` · ${p.teams.join(', ')}` : ''}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        );
      })}
    </ScrollView>
  );
}

const KIND_STYLE: Record<string, { label: string; color: string }> = {
  MATCH: { label: 'ZÁPAS', color: '#ff8a5c' },
  TRAINING: { label: 'TRÉNING', color: '#c8f567' },
  TOURNAMENT: { label: 'TURNAJ', color: '#ffd24d' },
  PARENT_MEETING: { label: 'RODIČOVSKÉ', color: '#b58cff' },
  CLUB_EVENT: { label: 'PODUJATIE', color: '#7fb0ff' },
};
const STRIP_FILTERS: Array<{ key: string; label: string; type: string | null }> = [
  { key: 'ALL', label: 'Všetko', type: null },
  { key: 'MATCH', label: 'Zápasy', type: 'MATCH' },
  { key: 'TRAINING', label: 'Tréningy', type: 'TRAINING' },
  { key: 'TOURNAMENT', label: 'Turnaje', type: 'TOURNAMENT' },
];

/** Najbližších 14 dní ako karty dní (rovnaký štýl ako narodeniny): zápasy, tréningy, turnaje; dnešná karta svieti. */
function EventStrip({ events, showMedia, onOpen }: { events: EventItem[]; showMedia: boolean; onOpen: (e: EventItem) => void }) {
  const [filter, setFilter] = useState('ALL');
  const type = STRIP_FILTERS.find((f) => f.key === filter)?.type ?? null;
  const today = todayIsoBratislava();
  const days = Array.from({ length: 14 }, (_, i) => new Date(Date.parse(`${today}T00:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.eFilters}>
        {STRIP_FILTERS.map((f) => (
          <Pressable key={f.key} onPress={() => setFilter(f.key)} style={[styles.eChip, filter === f.key && styles.eChipOn]}>
            <Text style={[styles.eChipText, filter === f.key && { color: ui.onLime }]}>{f.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gStrip} style={styles.gStripWrap}>
        {days.map((date) => {
          const isToday = date === today;
          const dt = new Date(`${date}T00:00:00Z`);
          const items = events.filter((e) => e.startAt.slice(0, 10) === date && (!type || e.type === type)).sort((a, b) => a.startAt.localeCompare(b.startAt));
          return (
            <View key={date} style={[styles.gCard, styles.eCard, isToday && styles.gCardToday]}>
              <View style={[styles.gTop, isToday && styles.gTopToday]}>
                <Text style={[styles.gDay, isToday && { color: ui.onLime }]}>{`${dt.getUTCDate()}.${dt.getUTCMonth() + 1}.`}</Text>
                <Text style={[styles.gWeekday, isToday && { color: ui.onLime }]}>{dt.toLocaleDateString('sk-SK', { timeZone: 'UTC', weekday: 'short' }).toUpperCase()}</Text>
                {isToday && (
                  <View style={styles.gRibbon}>
                    <Text style={styles.gRibbonText}>DNES</Text>
                  </View>
                )}
              </View>
              {items.length === 0 ? (
                <Text style={styles.eEmpty}>Bez udalostí</Text>
              ) : (
                items.map((e) => {
                  const k = KIND_STYLE[e.type] ?? KIND_STYLE.CLUB_EVENT!;
                  const m = e.match;
                  const media = showMedia && e.type === 'TRAINING' ? `${e._count?.videos ? ' 🎥' : ''}${e._count?.photos ? ' 📷' : ''}` : '';
                  return (
                    <Pressable key={e.id} onPress={() => onOpen(e)} style={[styles.eItem, { borderLeftColor: k.color }]}>
                      <View style={styles.eTimeCol}>
                        <Text style={styles.eTime}>{formatEventTimeSk(e.startAt)}</Text>
                        {formatEventEndTimeSk(e.startAt, e.endAt) ? <Text style={styles.eTimeEnd}>do {formatEventEndTimeSk(e.startAt, e.endAt)}</Text> : null}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.eKind, { color: k.color }]}>{k.label}{m ? ` · ${m.isHome ? 'DOMA' : 'VONKU'}` : ''}</Text>
                        <View style={styles.eTitleRow}>
                          {m?.opponentLogo ? <Image source={{ uri: m.opponentLogo }} style={styles.eLogo} resizeMode="contain" /> : null}
                          <Text style={styles.eTitle} numberOfLines={2}>
                            {m ? `${m.isHome ? 'vs' : '@'} ${m.opponent}` : e.title}
                            {media}
                          </Text>
                        </View>
                        {e.type === 'TRAINING' && <TrainingNotes e={e} compact />}
                        <View style={styles.eMetaRow}>
                          {e.team ? (
                            <View style={[styles.eTeam, { backgroundColor: k.color }]}>
                              <Text style={styles.eTeamText}>{e.team.name}</Text>
                            </View>
                          ) : null}
                          {e.location ? (
                            <Text style={[styles.eMeta, { flexShrink: 1 }]} numberOfLines={1}>
                              {e.location}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

interface CalPoll {
  id: string;
  question: string;
  closesAt: string;
  open: boolean;
  myOptionId: string | null;
  canVote: boolean;
}

/** Karty ankiet s uzávierkou — ťuknutím sa otvorí hlasovanie. */
function PollStrip({ polls }: { polls: CalPoll[] }) {
  const router = useRouter();
  return (
    <View style={{ marginHorizontal: 12, gap: 6, marginBottom: 6 }}>
      {polls.map((p) => {
        const d = new Date(p.closesAt);
        return (
          <Pressable key={p.id} style={styles.pollChip} onPress={() => router.push('/polls')}>
            <Text style={styles.pollChipText} numberOfLines={2}>🗳 {p.question}</Text>
            <Text style={styles.pollChipSub}>
              uzávierka {d.getDate()}. {d.getMonth() + 1}.{p.canVote && !p.myOptionId ? ' · Hlasovať' : ''}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

type Row =
  | { kind: 'header'; label: string; key: string }
  | { kind: 'event'; e: EventItem; key: string }
  | { kind: 'greetings'; days: GreetingDay[]; key: string }
  | { kind: 'polls'; polls: CalPoll[]; key: string }
  | { kind: 'strip'; key: string };
type ViewMode = 'upcoming' | 'month';

interface RegCard {
  id: string;
  firstName: string;
  lastName: string;
  registrationValidUntil: string | null;
  team: string | null;
  daysLeft: number | null;
  expired: boolean;
}

const typeLabels: Record<string, string> = {
  TRAINING: 'Tréning',
  MATCH: 'Zápas',
  TOURNAMENT: 'Turnaj',
  CLUB_EVENT: 'Podujatie',
  PARENT_MEETING: 'Rodičovské združenie',
};

const MONTHS_SK = [
  'Január', 'Február', 'Marec', 'Apríl', 'Máj', 'Jún',
  'Júl', 'August', 'September', 'Október', 'November', 'December',
];
const WEEKDAYS_SK = ['Po', 'Ut', 'St', 'Št', 'Pi', 'So', 'Ne'];

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export default function DashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [greetings, setGreetings] = useState<Greeting[]>([]);
  const [polls, setPolls] = useState<CalPoll[]>([]);
  const [cards, setCards] = useState<RegCard[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [updChecking, setUpdChecking] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [nominated, setNominated] = useState<Set<string>>(new Set());
  const [view, setView] = useState<ViewMode>('upcoming');
  const [month, setMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  // neprečítaná komunikácia — červená značka pri „Kanály“ ešte pred otvorením (obnova pri návrate a každú minútu)
  const [unreadChat, setUnreadChat] = useState(0);
  const [unseenNews, setUnseenNews] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      const refresh = () =>
        api<{ channels: number; messages: number }>('/chat/unread')
          .then((u) => alive && setUnreadChat(u.messages))
          .catch(() => {});
      const refreshNews = () =>
        api<{ count: number }>('/app-news/unseen-count')
          .then((u) => alive && setUnseenNews(u.count))
          .catch(() => {});
      void refresh();
      void refreshNews();
      const timer = setInterval(() => {
        void refresh();
        void refreshNews();
      }, 60_000);
      return () => {
        alive = false;
        clearInterval(timer);
      };
    }, []),
  );

  const load = useCallback(async () => {
    await flush(); // dopošli offline zápisy z ihriska
    try {
      let url: string;
      if (view === 'month') {
        const y = month.getFullYear();
        const m = month.getMonth();
        const lastDay = new Date(y, m + 1, 0).getDate();
        const from = `${y}-${pad(m + 1)}-01T00:00:00.000Z`;
        const to = `${y}-${pad(m + 1)}-${pad(lastDay)}T23:59:59.999Z`;
        url = `/events?mine=true&from=${from}&to=${to}`;
      } else {
        // od začiatku dnešného dňa — aby sa zobrazili aj udalosti, ktoré dnes už prebehli
        const now = new Date();
        const from = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T00:00:00.000Z`;
        url = `/events?mine=true&from=${from}`;
      }
      const list = await api<EventItem[]>(url);
      setEvents(view === 'month' ? list : list.slice(0, 120));
      {
        const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        const gFrom = view === 'month' ? new Date(month.getFullYear(), month.getMonth(), 1) : new Date();
        const gTo = view === 'month' ? new Date(month.getFullYear(), month.getMonth() + 1, 0) : new Date(Date.now() + 30 * 86_400_000);
        api<Greeting[]>(`/greetings/calendar?from=${ymd(gFrom)}&to=${ymd(gTo)}`).then(setGreetings).catch(() => setGreetings([]));
      }
      api<CalPoll[]>('/polls').then((l) => setPolls(l.filter((p) => p.open))).catch(() => setPolls([]));
      api<RegCard[]>('/members/registration-cards').then(setCards).catch(() => {});
      api<Array<{ matchId: string }>>('/matches/my/nominated')
        .then((rows) => setNominated(new Set(rows.map((r) => r.matchId))))
        .catch(() => {});
    } catch {
      // token expiroval → späť na login
      await setToken(null);
      router.replace('/');
    }
  }, [router, view, month]);

  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    void registerForPushNotifications();
    fetchMe().then(setMe).catch(() => {});
  }, []);

  // detail tréningu (dochádzku) otvorí len vedenie a tréner daného družstva
  function canOpen(item: EventItem): boolean {
    if (item.match) return true;
    if (item.type === 'TOURNAMENT') return true;
    if (item.type === 'TRAINING') return canManageTeam(me, item.team?.id);
    return false;
  }
  function openEvent(item: EventItem) {
    if (item.match) router.push(`/match/${item.match.id}`);
    else if (item.type === 'TOURNAMENT') router.push(`/tournament/${item.id}`);
    else if (item.type === 'TRAINING' && canManageTeam(me, item.team?.id)) router.push(`/event/${item.id}/attendance`);
  }

  const rows: Row[] = [];
  if (polls.length) {
    rows.push({ kind: 'header', label: 'Ankety — uzávierka', key: 'h-p' });
    rows.push({ kind: 'polls', polls, key: 'p-list' });
  }
  if (greetings.length) {
    rows.push({ kind: 'header', label: 'Narodeniny a meniny', key: 'h-g' });
    rows.push({ kind: 'greetings', days: groupGreetingsByDay(greetings), key: 'g-days' });
  }
  if (view === 'upcoming') {
    rows.push({ kind: 'header', label: 'Najbližšie udalosti', key: 'h-e' });
    rows.push({ kind: 'strip', key: 'e-strip' });
  }

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function renderEventCard(item: EventItem) {
    const openable = canOpen(item);
    const isNominated = !!item.match && nominated.has(item.match.id);
    const audience =
      item.type === 'PARENT_MEETING'
        ? item.audienceTeams && item.audienceTeams.length > 0
          ? item.audienceTeams.map((t) => t.name).join(', ')
          : 'celý klub'
        : null;
    return (
      <Pressable style={styles.card} onPress={() => openEvent(item)} disabled={!openable}>
        <View style={styles.badgeRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
            {item.type === 'PARENT_MEETING' && (
              <View style={{ marginBottom: 4 }}>
                <ParentMeetingIcon height={14} />
              </View>
            )}
            <Text style={styles.badge}>
              {item.type === 'TRAINING' ? (item.team?.isGoalkeeperGroup ? 'Brankársky tréning' : 'Futbalový tréning') : typeLabels[item.type] ?? item.type}
              {item.team ? ` · ${item.team.name}` : ''}
            </Text>
          </View>
          {item.type === 'TRAINING' && canManage(me) && ((item._count?.videos ?? 0) > 0 || (item._count?.photos ?? 0) > 0) && (
            <Text style={styles.nomBadge} accessibilityLabel="Tréning obsahuje video alebo fotky">
              {(item._count?.videos ?? 0) > 0 ? '🎥' : ''}
              {(item._count?.photos ?? 0) > 0 ? '📷' : ''}
            </Text>
          )}
          {item.match?.isFriendly && <Text style={styles.nomBadge}>Priateľský</Text>}
          {isNominated && <Text style={styles.nomBadge}>Nominovaný</Text>}
        </View>
        <Text style={styles.cardMeta}>
          {formatEventDateSk(item.startAt)}, {formatEventTimeRangeSk(item.startAt, item.endAt)}
          {item.location ? ' · ' : ''}
          {item.location ? (
            item.address ? (
              <Text style={{ textDecorationLine: 'underline' }} onPress={() => openMap(item.address!)}>
                {item.location} 📍
              </Text>
            ) : (
              item.location
            )
          ) : null}
        </Text>
        {item.type === 'TRAINING' && <TrainingNotes e={item} />}
        {item.parent && item.tournamentOrder ? (
          <Text style={styles.cardMeta}>
            Turnaj: {item.parent.title} · {item.tournamentOrder}. zápas
          </Text>
        ) : null}
        {item.match ? (
          <MatchTeams item={item} />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {item.logoUrl ? <Image source={{ uri: item.logoUrl }} style={{ width: 36, height: 36, borderRadius: 18 }} /> : null}
            <Text style={[styles.cardTitle, { flexShrink: 1 }]}>{item.title}</Text>
          </View>
        )}
        {item.match && (
          <View style={styles.meetRow}>
            <JerseyPair colors={jerseyList(item.match)} />
            <Text style={styles.meetLine}>
              Zraz: {formatEventTimeSk(item.match.meetAt ?? new Date(new Date(item.startAt).getTime() - 3_600_000))}
            </Text>
          </View>
        )}
        {audience && <Text style={styles.audience}>Pre: {audience}</Text>}
        {openable && (
          <Text style={styles.cardAction}>
            {item.match ? 'Otvoriť zápas →' : item.type === 'TOURNAMENT' ? 'Otvoriť turnaj →' : 'Dochádzka →'}
          </Text>
        )}
      </Pressable>
    );
  }

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + 8 }]}>
      <View style={styles.topRow}>
        <Pressable style={[styles.topBtn, styles.topBtnDark]} onPress={() => router.push('/chat')}>
          <Text style={styles.topBtnText}>💬 Kanály</Text>
          {unreadChat > 0 && (
            <View style={styles.chatBadge} accessibilityLabel={`Neprečítané správy: ${unreadChat}`}>
              <Text style={styles.chatBadgeText}>{unreadChat > 99 ? '99+' : unreadChat}</Text>
            </View>
          )}
        </Pressable>
        <Pressable style={[styles.topBtn, styles.topBtnDark]} onPress={() => router.push('/news')}>
          <Text style={styles.topBtnText}>🆕 Novinky</Text>
          {unseenNews > 0 && (
            <View style={styles.chatBadge} accessibilityLabel={`Nové novinky: ${unseenNews}`}>
              <Text style={styles.chatBadgeText}>{unseenNews}</Text>
            </View>
          )}
        </Pressable>
        <Pressable style={[styles.topBtn, styles.topBtnDark]} onPress={() => router.push('/statistics')}>
          <Text style={styles.topBtnText}>📊 Štatistiky</Text>
        </Pressable>
        <Pressable style={[styles.topBtn, styles.topBtnDark]} onPress={() => router.push('/matches/played')}>
          <Text style={styles.topBtnText}>🎞 Odohrané</Text>
        </Pressable>
        <Pressable style={[styles.topBtn, styles.topBtnDark]} onPress={() => router.push('/pitches')}>
          <Text style={styles.topBtnText}>🏟 Ihriská</Text>
        </Pressable>
        <Pressable style={[styles.topBtn, styles.topBtnDark]} onPress={() => router.push('/polls')}>
          <Text style={styles.topBtnText}>🗳 Ankety</Text>
        </Pressable>
        <Pressable style={[styles.topBtn, styles.topBtnDark]} onPress={() => router.push('/lost-found')}>
          <Text style={styles.topBtnText}>🧺 Straty a nálezy</Text>
        </Pressable>
        {canManage(me) && (
          <>
            <Pressable style={[styles.topBtn, { backgroundColor: ui.blue }]} onPress={() => router.push('/event/new')}>
              <Text style={styles.topBtnText}>＋ Udalosť</Text>
            </Pressable>
            <Pressable style={[styles.topBtn, styles.topBtnDark]} onPress={() => router.push('/tasks')}>
              <Text style={styles.topBtnText}>✅ Úlohy</Text>
            </Pressable>
          </>
        )}
      </View>

      {/* prepínač zobrazenia */}
      <View style={styles.viewToggle}>
        <Pressable
          style={[styles.toggleBtn, view === 'upcoming' && styles.toggleBtnActive]}
          onPress={() => setView('upcoming')}
        >
          <Text style={[styles.toggleText, view === 'upcoming' && styles.toggleTextActive]}>Najbližšie</Text>
        </Pressable>
        <Pressable
          style={[styles.toggleBtn, view === 'month' && styles.toggleBtnActive]}
          onPress={() => setView('month')}
        >
          <Text style={[styles.toggleText, view === 'month' && styles.toggleTextActive]}>Mesiac</Text>
        </Pressable>
      </View>

      {view === 'upcoming' ? (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ui.lime} colors={[ui.blue]} progressBackgroundColor={ui.panel} />}
          ListHeaderComponent={
            cards.length > 0 ? (
              <View style={styles.cardsBlock}>
                <Text style={styles.heading}>
                  {canManage(me)
                    ? 'Platnosť registračných preukazov'
                    : isParent(me)
                      ? 'Vaši hráči'
                      : 'Registračný preukaz'}
                </Text>
                {cards.slice(0, canManage(me) ? 15 : cards.length).map((c) => (
                  <View key={c.id} style={styles.regRow}>
                    <Text style={styles.regName}>
                      {c.lastName} {c.firstName}
                      {c.team ? <Text style={styles.regTeam}> · {c.team}</Text> : null}
                    </Text>
                    <Text
                      style={[
                        styles.regBadge,
                        c.registrationValidUntil == null
                          ? styles.regNone
                          : c.expired
                            ? styles.regExpired
                            : (c.daysLeft ?? 0) <= 30
                              ? styles.regSoon
                              : styles.regOk,
                      ]}
                    >
                      {c.registrationValidUntil == null
                        ? 'preukaz bez dátumu platnosti'
                        : c.expired
                          ? `po platnosti (${formatEventDateSk(c.registrationValidUntil)})`
                          : `do ${formatEventDateSk(c.registrationValidUntil)}`}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null
          }
          ListEmptyComponent={<Text style={styles.empty}>Žiadne udalosti pre dnešok a ďalej.</Text>}
          renderItem={({ item: row }) => {
            if (row.kind === 'header') return <Text style={styles.heading}>{row.label}</Text>;
            if (row.kind === 'greetings') return <GreetingStrip days={row.days} />;
            if (row.kind === 'polls') return <PollStrip polls={row.polls} />;
            if (row.kind === 'strip') return <EventStrip events={events} showMedia={canManage(me)} onOpen={openEvent} />;
            return renderEventCard(row.e);
          }}
        />
      ) : (
        <MonthPane
          month={month}
          events={events}
          greetings={greetings}
          polls={polls}
          refreshing={refreshing}
          onRefresh={onRefresh}
          onPrev={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
          onNext={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          renderEventCard={renderEventCard}
        />
      )}

      <Pressable
        style={styles.logout}
        onPress={async () => {
          await setToken(null);
          router.replace('/');
        }}
      >
        <Text style={styles.logoutText}>Odhlásiť sa</Text>
      </Pressable>

      <Pressable
        style={styles.updateRow}
        disabled={updChecking}
        onPress={async () => {
          setUpdChecking(true);
          const res = await checkForUpdateNow();
          setUpdChecking(false);
          if (res === 'current') Alert.alert('Aktualizácia', 'Máte najnovšiu verziu.');
          else if (res === 'unavailable') Alert.alert('Aktualizácia', 'Kontrola je dostupná len v nainštalovanej aplikácii.');
          else if (res === 'error') Alert.alert('Aktualizácia', 'Kontrolu sa nepodarilo dokončiť (skontrolujte pripojenie).');
          // 'updated' → appka sa reštartuje do novej verzie
        }}
      >
        <Text style={styles.updateText}>
          {updChecking ? 'Kontrolujem…' : 'Skontrolovať aktualizáciu'} · {runningBundleLabel()}
        </Text>
      </Pressable>
    </View>
  );
}

/** Mesačný prehľad: mriežka dní (bodka = sú udalosti), po ťuknutí na deň sa zobrazia jeho udalosti. */
function MonthPane({
  month,
  events,
  greetings,
  polls,
  refreshing,
  onRefresh,
  onPrev,
  onNext,
  renderEventCard,
}: {
  month: Date;
  events: EventItem[];
  greetings: Greeting[];
  polls: CalPoll[];
  refreshing: boolean;
  onRefresh: () => void;
  onPrev: () => void;
  onNext: () => void;
  renderEventCard: (e: EventItem) => ReactNode;
}) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const [selected, setSelected] = useState<number | null>(null);

  // po zmene mesiaca zruš výber (a predvyber dnešok, ak je v tomto mesiaci)
  useEffect(() => {
    const now = new Date();
    setSelected(now.getFullYear() === y && now.getMonth() === m ? now.getDate() : null);
  }, [y, m]);

  // udalosti podľa dňa (deň čítame z UTC komponentov — konvencia času udalostí)
  const byDay = new Map<number, EventItem[]>();
  for (const e of events) {
    const d = new Date(e.startAt);
    if (d.getUTCFullYear() === y && d.getUTCMonth() === m) {
      const arr = byDay.get(d.getUTCDate()) ?? [];
      arr.push(e);
      byDay.set(d.getUTCDate(), arr);
    }
  }

  const greetByDay = new Map<number, Greeting[]>();
  for (const g of greetings) {
    const [gy, gm, gd] = g.date.split('-').map(Number);
    if (gy === y && gm === m + 1 && gd) greetByDay.set(gd, [...(greetByDay.get(gd) ?? []), g]);
  }

  const pollByDay = new Map<number, CalPoll[]>();
  for (const p of polls) {
    const pd = new Date(p.closesAt);
    if (pd.getFullYear() === y && pd.getMonth() === m) pollByDay.set(pd.getDate(), [...(pollByDay.get(pd.getDate()) ?? []), p]);
  }

  const startWeekday = (new Date(y, m, 1).getDay() + 6) % 7; // Po = 0
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells: Array<number | null> = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: Array<Array<number | null>> = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const now = new Date();
  const isToday = (d: number) => now.getFullYear() === y && now.getMonth() === m && now.getDate() === d;

  const selectedEvents = selected
    ? (byDay.get(selected) ?? []).slice().sort((a, b) => a.startAt.localeCompare(b.startAt))
    : [];

  return (
    <ScrollView
      style={styles.monthScroll}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ui.lime} colors={[ui.blue]} progressBackgroundColor={ui.panel} />}
    >
      <View style={styles.monthNav}>
        <Pressable style={styles.monthNavBtn} onPress={onPrev} hitSlop={8}>
          <Text style={styles.monthNavText}>‹</Text>
        </Pressable>
        <Text style={styles.monthLabel}>
          {MONTHS_SK[m]} {y}
        </Text>
        <Pressable style={styles.monthNavBtn} onPress={onNext} hitSlop={8}>
          <Text style={styles.monthNavText}>›</Text>
        </Pressable>
      </View>

      <View style={styles.weekHeaderRow}>
        {WEEKDAYS_SK.map((w) => (
          <Text key={w} style={styles.weekHeaderCell}>
            {w}
          </Text>
        ))}
      </View>

      {weeks.map((week, wi) => (
        <View key={wi} style={styles.weekRow}>
          {week.map((d, di) => {
            const dayEvents = d ? byDay.get(d) ?? [] : [];
            return (
              <Pressable
                key={di}
                disabled={!d}
                onPress={() => d && setSelected(d)}
                style={[
                  styles.dayCell,
                  d != null && isToday(d) && styles.dayCellToday,
                  d != null && selected === d && styles.dayCellSelected,
                ]}
              >
                {d ? (
                  <>
                    <Text style={[styles.dayNum, selected === d && styles.dayNumSelected]}>{d}</Text>
                    <View style={styles.dotRow}>
                      {dayEvents.slice(0, 3).map((e) => (
                        <View key={e.id} style={[styles.dot, { backgroundColor: eventTypeColor(e.type).bg }]} />
                      ))}
                      {(pollByDay.get(d) ?? []).slice(0, 1).map((p) => (
                        <View key={`p${p.id}`} style={[styles.dot, { backgroundColor: '#5a9bff' }]} />
                      ))}
                      {(greetByDay.get(d) ?? []).slice(0, 2).map((g, gi) => (
                        <View key={`g${gi}`} style={[styles.dot, { backgroundColor: g.kind === 'BIRTHDAY' ? '#ff7aa0' : '#ffd24a' }]} />
                      ))}
                    </View>
                  </>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}

      <View style={styles.selectedBlock}>
        {selected && (pollByDay.get(selected) ?? []).length > 0 && <PollStrip polls={pollByDay.get(selected) ?? []} />}
        {selected && (greetByDay.get(selected) ?? []).length > 0 && (
          <View style={{ marginBottom: 8 }}>
            {(greetByDay.get(selected) ?? []).map((g, i) => (
              <Text key={i} style={[styles.greetChip, g.kind === 'BIRTHDAY' ? styles.greetBirthday : styles.greetNameday]}>
                {greetingText(g)}
              </Text>
            ))}
          </View>
        )}
        {selected ? (
          selectedEvents.length ? (
            <>
              <Text style={styles.selectedHeading}>
                {selected}. {MONTHS_SK[m]}
              </Text>
              {selectedEvents.map((e) => (
                <View key={e.id}>{renderEventCard(e)}</View>
              ))}
            </>
          ) : (
            <Text style={styles.empty}>V tento deň nie sú žiadne udalosti.</Text>
          )
        ) : (
          <Text style={styles.empty}>Ťuknite na deň pre zobrazenie udalostí.</Text>
        )}
      </View>
    </ScrollView>
  );
}

function openMap(address: string) {
  void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`);
}

/** Zápas ako mini-tabuľka: domáci hore, hostia dole (s logami). */
function MatchTeams({ item }: { item: EventItem }) {
  const m = item.match!;
  const our = { name: item.team?.name ?? 'FK KNV', logo: OUR_LOGO };
  const opp = { name: m.opponent, logo: m.opponentLogo };
  const home = m.isHome ? our : opp;
  const away = m.isHome ? opp : our;
  return (
    <View style={styles.teams}>
      <View style={styles.teamRow}>
        {home.logo ? <Image source={{ uri: home.logo }} style={styles.teamLogo} /> : <View style={styles.teamLogo} />}
        <Text style={styles.teamName}>{home.name}</Text>
      </View>
      <View style={styles.teamRow}>
        {away.logo ? <Image source={{ uri: away.logo }} style={styles.teamLogo} /> : <View style={styles.teamLogo} />}
        <Text style={styles.teamName}>{away.name}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ui.bg, padding: 16 },
  teams: { marginTop: 8, gap: 6 },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  teamLogo: { width: 26, height: 26, resizeMode: 'contain' },
  teamName: { fontSize: 15, fontWeight: '600', color: ui.ink, flexShrink: 1 },
  topRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  topBtn: { flexGrow: 1, flexBasis: '30%', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  topBtnDark: { backgroundColor: ui.panel2, borderWidth: 1, borderColor: ui.line },
  topBtnText: { color: ui.ink, fontWeight: '700', fontSize: 13 },
  viewToggle: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ui.line,
    overflow: 'hidden',
    marginBottom: 16,
  },
  toggleBtn: { paddingVertical: 8, paddingHorizontal: 18, backgroundColor: ui.panel },
  toggleBtnActive: { backgroundColor: ui.blue },
  toggleText: { color: ui.ink, fontWeight: '600', fontSize: 14 },
  toggleTextActive: { color: ui.onAccent },
  heading: { fontSize: 18, fontWeight: '800', color: ui.ink, marginBottom: 12 },
  empty: { color: ui.muted, textAlign: 'center', marginTop: 24 },
  gStripWrap: { marginHorizontal: -16, marginBottom: 6 },
  gStrip: { paddingHorizontal: 16, gap: 10 },
  gCard: { width: 190, backgroundColor: ui.panel, borderRadius: 12, borderWidth: 1, borderColor: ui.line, overflow: 'hidden', alignSelf: 'flex-start' },
  gCardToday: { borderColor: ui.lime },
  gTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: ui.panel2 },
  gTopToday: { backgroundColor: ui.lime },
  gDay: { color: ui.ink, fontSize: 26, fontWeight: '800' },
  gWeekday: { color: ui.muted, fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  gRibbon: { marginLeft: 'auto', backgroundColor: '#0d1718', borderRadius: 4, paddingHorizontal: 7, paddingVertical: 2 },
  gRibbonText: { color: ui.lime, fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  eFilters: { gap: 8, paddingBottom: 8 },
  eChip: { borderWidth: 1, borderColor: ui.line, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 4, backgroundColor: ui.panel },
  eChipOn: { backgroundColor: ui.lime, borderColor: ui.lime },
  eChipText: { color: ui.muted, fontSize: 12, fontWeight: '700' },
  eCard: { width: 232 },
  eEmpty: { color: ui.muted, fontSize: 12, padding: 14, borderTopWidth: 1, borderTopColor: ui.line },
  eItem: { flexDirection: 'row', gap: 9, paddingHorizontal: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: ui.line, borderLeftWidth: 4 },
  eTimeCol: { width: 52 },
  eTime: { color: ui.ink, fontSize: 17, fontWeight: '800' },
  eTimeEnd: { color: ui.muted, fontSize: 11, fontWeight: '600', marginTop: 1 },
  eKind: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  eTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  eLogo: { width: 20, height: 20 },
  eTitle: { color: ui.ink, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  eMeta: { color: ui.muted, fontSize: 12 },
  eMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  eTeam: { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  eTeamText: { color: '#0d1718', fontSize: 12, fontWeight: '800' },
  gItem: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: ui.line },
  gIcon: { fontSize: 20 },
  gName: { fontSize: 15, fontWeight: '800' },
  gMeta: { color: ui.muted, fontSize: 12 },
  greetRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 6 },
  greetDate: { color: ui.muted, fontSize: 13, width: 78 },
  greetChip: { fontSize: 14, fontWeight: '700', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden', marginBottom: 4 },
  pollChip: { backgroundColor: '#10294a', borderRadius: 8, padding: 10, gap: 2 },
  pollChipText: { color: '#cfe1ff', fontWeight: '700', fontSize: 14 },
  pollChipSub: { color: '#8fb4ee', fontSize: 12 },
  greetBirthday: { backgroundColor: '#4a1a2e', color: '#ffb3c6' },
  greetNameday: { backgroundColor: '#3d3513', color: '#ffe07a' },
  card: {
    backgroundColor: ui.panel,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ui.line,
    padding: 14,
    marginBottom: 10,
  },
  chatBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: ui.red,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: ui.bg,
  },
  chatBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  badge: { color: ui.lime, fontSize: 12, fontWeight: '600', marginBottom: 4 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  nomBadge: {
    color: ui.ok,
    backgroundColor: '#12301f',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
    marginBottom: 4,
  },
  audience: { color: ui.ink, fontSize: 12, marginTop: 4 },
  meetRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  meetLine: { color: ui.ink, fontSize: 13 },
  cardTitle: { fontSize: 16, fontWeight: '600', color: ui.ink },
  cardMeta: { color: ui.muted, fontSize: 13, marginTop: 4 },
  cardAction: { color: ui.lime, fontSize: 13, fontWeight: '600', marginTop: 6 },
  cardsBlock: { marginBottom: 8 },
  regRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: ui.panel,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ui.line,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  regName: { color: ui.ink, fontWeight: '600', fontSize: 14, flexShrink: 1 },
  regTeam: { color: ui.muted, fontWeight: '400', fontSize: 12 },
  regBadge: { fontSize: 12, fontWeight: '600', borderRadius: 6, paddingVertical: 2, paddingHorizontal: 8, overflow: 'hidden' },
  regExpired: { backgroundColor: '#3a1019', color: '#ff7a93' },
  regSoon: { backgroundColor: '#3a2e0f', color: ui.warn },
  regOk: { backgroundColor: ui.panel2, color: ui.muted },
  regNone: { backgroundColor: '#1b2748', color: '#a5b4fc' },
  logout: { padding: 14, alignItems: 'center' },
  logoutText: { color: ui.blueHi, fontWeight: '600' },
  updateRow: { paddingBottom: 8, alignItems: 'center' },
  updateText: { color: ui.muted, fontSize: 11 },
  // mesačný prehľad
  monthScroll: { flex: 1 },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  monthNavBtn: {
    width: 40,
    height: 36,
    borderRadius: 8,
    backgroundColor: ui.panel,
    borderWidth: 1,
    borderColor: ui.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthNavText: { fontSize: 22, color: ui.ink, fontWeight: '700', lineHeight: 24 },
  monthLabel: { fontSize: 17, fontWeight: '700', color: ui.ink },
  weekHeaderRow: { flexDirection: 'row', marginBottom: 4 },
  weekHeaderCell: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600', color: ui.muted },
  weekRow: { flexDirection: 'row' },
  dayCell: {
    flex: 1,
    aspectRatio: 1,
    margin: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ui.line,
    backgroundColor: ui.panel,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  dayCellToday: { borderColor: ui.blue },
  dayCellSelected: { backgroundColor: ui.blue, borderColor: ui.blue },
  dayNum: { fontSize: 14, fontWeight: '600', color: ui.ink },
  dayNumSelected: { color: ui.onAccent },
  dotRow: { flexDirection: 'row', gap: 2, marginTop: 3, height: 6 },
  dot: { width: 5, height: 5, borderRadius: 3 },
  selectedBlock: { marginTop: 16 },
  selectedHeading: { fontSize: 16, fontWeight: '700', color: ui.ink, marginBottom: 10 },
});
