import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { usePathname } from 'expo-router';
import type { ThemeSeason } from '@fkknv/shared';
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
  x: number;
  size: number;
  duration: number;
  delay: number;
  sway: number;
  opacity: number;
}

function Flake({ spec, height }: { spec: FlakeSpec; height: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: spec.duration, easing: Easing.linear, useNativeDriver: true }));
    const timer = setTimeout(() => loop.start(), spec.delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [t, spec]);
  const y = t.interpolate({ inputRange: [0, 1], outputRange: [-10, height + 10] });
  const x = t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, spec.sway, 0, -spec.sway, 0] });
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: spec.x,
        top: 0,
        width: spec.size,
        height: spec.size,
        borderRadius: spec.size / 2,
        backgroundColor: '#ffffff',
        opacity: spec.opacity,
        transform: [{ translateY: y }, { translateX: x }],
      }}
    />
  );
}

/** Jemný padajúci sneh (zimná téma) cez celú aplikáciu; nezasahuje do ťukania a pri vypnutých animáciách v systéme sa nezobrazí. */
export function SnowOverlay() {
  const { width, height } = Dimensions.get('window');
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => undefined);
  }, []);
  const flakes = useMemo<FlakeSpec[]>(
    () =>
      Array.from({ length: 26 }, () => ({
        x: Math.random() * width,
        size: 2 + Math.random() * 3.2,
        duration: 9000 + Math.random() * 9000,
        delay: Math.random() * 8000,
        sway: 10 + Math.random() * 16,
        opacity: 0.35 + Math.random() * 0.5,
      })),
    [width],
  );
  if (reduce) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flakes.map((f, i) => (
        <Flake key={i} spec={f} height={height} />
      ))}
    </View>
  );
}
