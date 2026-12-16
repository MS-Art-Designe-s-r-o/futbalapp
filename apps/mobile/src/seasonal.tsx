import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Dimensions, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePathname } from 'expo-router';
import { HOLIDAYS, HOLIDAY_KEYS, holidayGreeting, isHolidayKey, type HolidayEffect, type HolidayKey, type ThemeSeason } from '@fkknv/shared';
import { api } from './api';

const REFRESH_MS = 10 * 60 * 1000;

/**
 * Aktuálna sezónna téma aplikácie (null = žiadna). Načíta sa po prihlásení (pri zmene obrazovky, ak ešte nie je
 * známa alebo je staršia ako 10 minút) a pri návrate do aplikácie. Chyba (napr. pred prihlásením) = bez témy.
 */
export function useSeason(): ThemeSeason | null {
  const [season, setSeason] = useState<ThemeSeason | null>(null);
  const loadedAt = useRef(0);
  const pathname = usePathname();

  useEffect(() => {
    let alive = true;
    const load = (force: boolean) => {
      if (!force && season !== null && Date.now() - loadedAt.current < REFRESH_MS) return;
      api<{ season: ThemeSeason | null }>('/theme')
        .then((t) => {
          if (!alive) return;
          loadedAt.current = Date.now();
          setSeason(t.season);
        })
        .catch(() => undefined);
    };
    load(false);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load(true));
    return () => {
      alive = false;
      sub.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return season;
}

interface FlakeSpec {
  glyph?: string;
  x: number;
  size: number;
  duration: number;
  delay: number;
  sway: number;
  opacity: number;
  color: string;
  width: number;
  height: number;
  radius: number;
  rotate: string;
}

const PETALS = ['#ffd0e2', '#ffffff', '#ffb3d1', '#fff0f5'];
const XMAS = ['#ffffff', '#ffffff', '#ffffff', '#ffd166', '#ff7a7a', '#8bf0b0'];
const CONFETTI = ['#f5d76e', '#ff4fa3', '#5fe0ff', '#ffffff', '#b58cff', '#7dffb0'];
const LEAVES = ['#e8731c', '#c4421a', '#f2a01f', '#a8561a', '#d9531e'];
const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)]!;

/** Farby ľadového/jarného/letného/jesenného orámovania hlavičky aplikácie. */
const HOLIDAY_BORDER = Object.fromEntries(HOLIDAY_KEYS.map((k) => [k, HOLIDAYS[k].border])) as Record<HolidayKey, string>;
const HOLIDAY_ICON = Object.fromEntries(HOLIDAY_KEYS.map((k) => [k, HOLIDAYS[k].icon])) as Record<HolidayKey, string>;

/** Farba hlavičky aplikácie počas sviatku (null = bežná). */
export function holidayHeaderBg(season: ThemeSeason | null): string | null {
  return season && isHolidayKey(season) ? HOLIDAYS[season].from : null;
}

export const SEASON_HEADER_BORDER: Record<ThemeSeason, string> = {
  ...HOLIDAY_BORDER,
  WINTER: '#8fbfe8',
  CHRISTMAS: '#ffd166',
  NEWYEAR: '#f5d76e',
  NEWYEARDAY: '#ffe08a',
  SPRING: '#5fbf7a',
  SUMMER: '#ff9f7a',
  AUTUMN: '#c9702e',
};
export const SEASON_ICON: Record<ThemeSeason, string> = { ...HOLIDAY_ICON, WINTER: '❄', CHRISTMAS: '🎄', NEWYEAR: '🎆', NEWYEARDAY: '🎇', SPRING: '🌸', SUMMER: '🌇', AUTUMN: '🍂' };

function makeSpec(season: ThemeSeason, width: number): FlakeSpec {
  const base = {
    x: Math.random() * width,
    delay: Math.random() * 8000,
    rotate: `${Math.floor(Math.random() * 360)}deg`,
  };
  if (isHolidayKey(season)) {
    const e = HOLIDAYS[season].effect;
    if (e) {
      const s = e.size[0] + Math.random() * (e.size[1] - e.size[0]);
      return { ...base, glyph: e.glyphs[Math.floor(Math.random() * e.glyphs.length)], size: s, width: s, height: s, radius: 0, color: 'transparent', duration: 9000 + Math.random() * 8000, sway: 10 + Math.random() * 16, opacity: 0.6 + Math.random() * 0.4 };
    }
  }
  if (season === 'NEWYEARDAY') {
    const s = 2.5 + Math.random() * 3.5;
    return { ...base, size: s, width: s, height: s, radius: s / 2, color: pick(['#ffe08a', '#ffffff', '#7fe3ff', '#ff8fc7', '#9dffb8']), duration: 5000 + Math.random() * 5000, sway: 10 + Math.random() * 16, opacity: 0.5 + Math.random() * 0.5 };
  }
  if (season === 'NEWYEAR') {
    const s = 5 + Math.random() * 4;
    return { ...base, size: s, width: s, height: s * 0.5, radius: 1, color: pick(CONFETTI), duration: 6000 + Math.random() * 5000, sway: 14 + Math.random() * 18, opacity: 0.75 + Math.random() * 0.25 };
  }
  if (season === 'SPRING') {
    const s = 5 + Math.random() * 4;
    return { ...base, size: s, width: s * 1.7, height: s, radius: s / 2, color: pick(PETALS), duration: 8000 + Math.random() * 7000, sway: 18 + Math.random() * 20, opacity: 0.55 + Math.random() * 0.4 };
  }
  if (season === 'AUTUMN') {
    const s = 8 + Math.random() * 6;
    return { ...base, size: s, width: s, height: s * 1.25, radius: s / 2, color: pick(LEAVES), duration: 8000 + Math.random() * 6000, sway: 20 + Math.random() * 24, opacity: 0.65 + Math.random() * 0.3 };
  }
  if (season === 'SUMMER') {
    const s = 3 + Math.random() * 3;
    return { ...base, size: s, width: s, height: s, radius: s / 2, color: '#ffe9a8', duration: 14000 + Math.random() * 10000, sway: 14 + Math.random() * 18, opacity: 0.4 + Math.random() * 0.5 };
  }
  const s = 2 + Math.random() * 3.2;
  return { ...base, size: s, width: s, height: s, radius: s / 2, color: season === 'CHRISTMAS' ? pick(XMAS) : '#ffffff', duration: 9000 + Math.random() * 9000, sway: 10 + Math.random() * 16, opacity: 0.35 + Math.random() * 0.5 };
}

function Flake({ spec, height, rising }: { spec: FlakeSpec; height: number; rising: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: spec.duration, easing: Easing.linear, useNativeDriver: true }));
    const timer = setTimeout(() => loop.start(), spec.delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [t, spec]);
  if (spec.glyph) {
    const gy = t.interpolate({ inputRange: [0, 1], outputRange: rising ? [height + 30, -30] : [-30, height + 30] });
    const gx = t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, spec.sway, 0, -spec.sway, 0] });
    return <Animated.Text style={{ position: 'absolute', left: spec.x, top: 0, fontSize: spec.size, opacity: spec.opacity, transform: [{ translateY: gy }, { translateX: gx }] }}>{spec.glyph}</Animated.Text>;
  }
  const y = t.interpolate({ inputRange: [0, 1], outputRange: rising ? [height + 10, -10] : [-10, height + 10] });
  const x = t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, spec.sway, 0, -spec.sway, 0] });
  const spin = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', rising ? '0deg' : '300deg'] });
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: spec.x,
        top: 0,
        width: spec.width,
        height: spec.height,
        borderRadius: spec.radius,
        backgroundColor: spec.color,
        opacity: spec.opacity,
        transform: [{ translateY: y }, { translateX: x }, { rotate: spec.rotate }, { rotate: spin }],
      }}
    />
  );
}

/**
 * Sezónny efekt cez celú aplikáciu (zima: sneh, jar: lupene, leto: svetlušky, jeseň: lístie); nezasahuje do ťukania
 * a pri vypnutých animáciách v systéme sa nezobrazí.
 */
export function SeasonOverlay({ season }: { season: ThemeSeason }) {
  const { width, height } = Dimensions.get('window');
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => undefined);
  }, []);
  const holidayEffect: HolidayEffect | null = isHolidayKey(season) ? HOLIDAYS[season].effect : null;
  const count = holidayEffect ? Math.min(holidayEffect.count, 14) : season === 'WINTER' || season === 'CHRISTMAS' ? 26 : season === 'NEWYEAR' || season === 'NEWYEARDAY' ? 30 : season === 'SPRING' ? 18 : season === 'SUMMER' ? 16 : 14;
  const flakes = useMemo<FlakeSpec[]>(() => Array.from({ length: count }, () => makeSpec(season, width)), [width, season, count]);
  if (reduce || (isHolidayKey(season) && !holidayEffect)) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flakes.map((f, i) => (
        <Flake key={`${season}${i}`} spec={f} height={height} rising={season === 'SUMMER' || season === 'NEWYEARDAY' || holidayEffect?.dir === 'up'} />
      ))}
    </View>
  );
}

const GREETING_KEY = 'fkknv:holiday-greeting';

/** Vianočný pozdrav (24. 12.): okno sa ukáže raz za deň pri otvorení aplikácie, zavrie sa tlačidlom. */
export function ChristmasGreeting({ season = 'CHRISTMAS' }: { season?: 'CHRISTMAS' | 'NEWYEAR' | 'NEWYEARDAY' }) {
  const ny = season !== 'CHRISTMAS';
  const day1 = season === 'NEWYEARDAY';
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(GREETING_KEY)
      .then((v) => alive && setOpen(v !== `${season}:${today}`))
      .catch(() => alive && setOpen(true));
    return () => {
      alive = false;
    };
  }, [today, season]);
  const close = () => {
    setOpen(false);
    AsyncStorage.setItem(GREETING_KEY, `${season}:${today}`).catch(() => undefined);
  };
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={xmas.backdrop}>
        <View style={[xmas.card, ny && xmas.cardNy]}>
          <Text style={xmas.emoji}>{day1 ? '🎇' : ny ? '🎆' : '🎄'}</Text>
          <Text style={xmas.title}>{day1 ? 'Nový rok 2027!' : ny ? 'Šťastný nový rok!' : 'Veselé Vianoce!'}</Text>
          <Text style={xmas.text}>
            {day1
              ? 'Nový rok 2027 začína! FK Košická Nová Ves praje všetkým hráčom, rodičom a trénerom zdravie, radosť z futbalu a veľa gólov.'
              : ny
              ? 'FK Košická Nová Ves praje všetkým hráčom, rodičom a trénerom šťastný nový rok 2027, veľa zdravia a športových radostí. Ďakujeme za skvelý rok 2026.'
              : 'FK Košická Nová Ves praje všetkým hráčom, rodičom a trénerom pokojné Vianoce a šťastný nový rok. Ďakujeme za podporu v roku 2026.'}
          </Text>
          <Pressable style={xmas.btn} onPress={close}>
            <Text style={xmas.btnText}>{ny ? 'Ďakujeme, aj vám 🥂' : 'Ďakujeme, aj vám ⭐'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const xmas = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#000b', justifyContent: 'center', padding: 24 },
  card: { backgroundColor: '#3a0d12', borderColor: '#ffd166', borderWidth: 2, borderRadius: 16, padding: 22, alignItems: 'center', gap: 10 },
  cardNy: { backgroundColor: '#1a1038', borderColor: '#f5d76e' },
  emoji: { fontSize: 54 },
  title: { color: '#ffd166', fontSize: 26, fontWeight: '800' },
  text: { color: '#ffe9b0', fontSize: 16, textAlign: 'center', lineHeight: 23 },
  btn: { backgroundColor: '#ffd166', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 22, marginTop: 8 },
  btnText: { color: '#0d1718', fontWeight: '800', fontSize: 15 },
});

/** Pozdrav pri ostatných sviatkoch (Traja králi, Veľká noc, Deň matiek…): okno raz za deň, zavrie sa tlačidlom. */
export function HolidayGreeting({ holiday }: { holiday: HolidayKey }) {
  const h = HOLIDAYS[holiday];
  const g = holidayGreeting(holiday);
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(GREETING_KEY)
      .then((v) => alive && setOpen(v !== `${holiday}:${today}`))
      .catch(() => alive && setOpen(true));
    return () => {
      alive = false;
    };
  }, [today, holiday]);
  const close = () => {
    setOpen(false);
    AsyncStorage.setItem(GREETING_KEY, `${holiday}:${today}`).catch(() => undefined);
  };
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
      <View style={xmas.backdrop}>
        <View style={[xmas.card, { backgroundColor: h.from, borderColor: h.border }]}>
          <Text style={xmas.emoji}>{h.icon}</Text>
          <Text style={[xmas.title, { color: h.accent }]}>{g.title}</Text>
          <Text style={[xmas.text, { color: '#ffffff' }]}>{g.text}</Text>
          <Pressable style={[xmas.btn, { backgroundColor: h.accent }]} onPress={close}>
            <Text style={xmas.btnText}>{h.button}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
