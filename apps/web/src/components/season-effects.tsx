'use client';

import { useEffect, useRef, useState } from 'react';
import { HOLIDAYS, holidayGreeting, isHolidayKey, type HolidayEffect, type HolidayKey, type ThemeSeason } from '@fkknv/shared';

const PETALS = ['#ffd0e2', '#ffffff', '#ffb3d1', '#fff0f5'];
const XMAS = ['#ffffff', '#ffffff', '#ffffff', '#ffd166', '#ff7a7a', '#8bf0b0'];
const CONFETTI = ['#f5d76e', '#ff4fa3', '#5fe0ff', '#ffffff', '#b58cff', '#7dffb0'];
const LEAVES = ['#e8731c', '#c4421a', '#f2a01f', '#a8561a', '#d9531e'];

/**
 * Sezónny efekt cez celú stránku (zima: sneh, jar: lupene, leto: svetlušky, jeseň: lístie) na canvase, ktorý
 * nezasahuje do klikania. Pri vypnutých animáciách v systéme sa nezobrazí, počas skrytej karty sa zastaví
 * a pri zmene veľkosti okna sa prispôsobí.
 */
export function SeasonFall({ season }: { season: ThemeSeason }) {
  if (season === 'NEWYEARDAY') return <Fireworks />;
  if (isHolidayKey(season)) {
    const effect = HOLIDAYS[season].effect;
    return effect ? <GlyphFall effect={effect} /> : null;
  }
  return <SeasonFallInner season={season} />;
}

/** Padajúce / stúpajúce emoji (srdcia, vajíčka, balóny, kvety, hviezdy…) cez celú stránku na canvase. */
function GlyphFall({ effect }: { effect: HolidayEffect }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    type P = { x: number; y: number; size: number; v: number; drift: number; phase: number; glyph: string; a: number };
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    let items: P[] = [];
    const up = effect.dir === 'up';
    const make = (initial: boolean): P => ({
      x: Math.random() * w,
      y: initial ? Math.random() * h : up ? h + 30 : -30,
      size: effect.size[0] + Math.random() * (effect.size[1] - effect.size[0]),
      v: 22 + Math.random() * 30,
      drift: 8 + Math.random() * 16,
      phase: Math.random() * Math.PI * 2,
      glyph: effect.glyphs[Math.floor(Math.random() * effect.glyphs.length)]!,
      a: 0.55 + Math.random() * 0.4,
    });
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      items = Array.from({ length: Math.round(effect.count * Math.min(1.6, Math.max(0.6, w / 900))) }, () => make(true));
    };
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - (last || t)) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const p of items) {
        p.phase += dt * 0.9;
        p.y += (up ? -p.v : p.v) * dt;
        if (up ? p.y < -40 : p.y > h + 40) Object.assign(p, make(false));
        ctx.globalAlpha = p.a;
        ctx.font = `${p.size}px sans-serif`;
        ctx.textBaseline = 'middle';
        ctx.fillText(p.glyph, p.x + Math.sin(p.phase) * p.drift, p.y);
      }
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [effect]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40" />;
}

/** Farby hlavičky sviatku ako CSS premenné (použije ich globals.css / public.css cez [data-holiday]). */
export function holidayStyle(season: ThemeSeason | null): React.CSSProperties | undefined {
  if (!season || !isHolidayKey(season)) return undefined;
  const h = HOLIDAYS[season];
  return { '--hd-from': h.from, '--hd-to': h.to, '--hd-accent': h.accent, '--hd-border': h.border } as React.CSSProperties;
}

/** Pozdravný pás pre ostatné sviatky (Traja králi, Veľká noc, Deň matiek…); dá sa zavrieť. */
export function HolidayStrip({ holiday }: { holiday: HolidayKey }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const h = HOLIDAYS[holiday];
  const g = holidayGreeting(holiday);
  return (
    <div
      className="relative z-30 flex items-center justify-center gap-3 px-4 py-2 text-center text-sm font-semibold text-white"
      style={{ background: `linear-gradient(90deg, ${h.from}, ${h.to} 50%, ${h.from})`, borderBottom: `2px solid ${h.border}` }}
    >
      <span aria-hidden>{h.icon}</span>
      <span>
        <b>{g.title}.</b> {g.text}
      </span>
      <button type="button" onClick={() => setOpen(false)} aria-label="Zavrieť pozdrav" className="absolute right-3 top-1/2 -translate-y-1/2 px-2 text-white/80 hover:text-white">
        ✕
      </button>
    </div>
  );
}

const FW_COLORS = ['#ffe08a', '#ffffff', '#7fe3ff', '#ff8fc7', '#9dffb8'];

/** Ohňostroj na canvase (1. 1.): rakety vystrelia zo spodu a vybuchnú farebnými iskrami; nezasahuje do klikania. */
function Fireworks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    type Rocket = { x: number; y: number; ty: number; v: number; color: string };
    type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    let next = 0;
    const rockets: Rocket[] = [];
    let sparks: Spark[] = [];
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - (last || t)) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      if (t > next) {
        next = t + 900 + Math.random() * 1600;
        rockets.push({ x: w * (0.1 + Math.random() * 0.8), y: h + 5, ty: h * (0.12 + Math.random() * 0.4), v: 380 + Math.random() * 160, color: FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)]! });
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i]!;
        r.y -= r.v * dt;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = '#fff';
        ctx.fillRect(r.x - 1, r.y, 2, 8);
        if (r.y <= r.ty) {
          for (let k = 0; k < 46; k++) {
            const a = (k / 46) * Math.PI * 2;
            const sp = 60 + Math.random() * 110;
            sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, color: r.color });
          }
          rockets.splice(i, 1);
        }
      }
      sparks = sparks.filter((s) => s.life > 0);
      for (const s of sparks) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 70 * dt;
        s.life -= dt * 0.7;
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };
    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40" />;
}

function SeasonFallInner({ season }: { season: ThemeSeason }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    type Flake = { x: number; y: number; r: number; v: number; drift: number; phase: number; a: number; rot: number; color: string };
    let w = 0;
    let h = 0;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = 0;

    const summer = season === 'SUMMER';
    const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)]!;
    const make = (initial: boolean): Flake => {
      const base: Flake = {
        x: Math.random() * w,
        y: initial || summer ? Math.random() * h : -10,
        r: 1 + Math.random() * 2.6, // px/s nižšie
        v: 18 + Math.random() * 34,
        drift: 8 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        a: 0.35 + Math.random() * 0.55,
        rot: Math.random() * Math.PI * 2,
        color: '#ffffff',
      };
      if (season === 'NEWYEAR') return { ...base, r: 3 + Math.random() * 3, v: 30 + Math.random() * 45, drift: 12 + Math.random() * 22, a: 0.7 + Math.random() * 0.3, color: pick(CONFETTI) };
      if (season === 'CHRISTMAS') return { ...base, r: 1.4 + Math.random() * 3, color: pick(XMAS) };
      if (season === 'SPRING') return { ...base, r: 3 + Math.random() * 4, v: 20 + Math.random() * 30, drift: 18 + Math.random() * 24, color: pick(PETALS) };
      if (season === 'AUTUMN') return { ...base, r: 6 + Math.random() * 7, v: 25 + Math.random() * 35, drift: 20 + Math.random() * 26, color: pick(LEAVES) };
      if (summer) return { ...base, r: 1.4 + Math.random() * 2.4, v: 4 + Math.random() * 8, drift: 14 + Math.random() * 20, color: '#ffe9a8' };
      return base;
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(90, Math.max(35, w / 16)) * (season === 'SPRING' ? 0.7 : season === 'AUTUMN' ? 0.55 : summer ? 0.6 : 1));
      flakes = Array.from({ length: count }, () => make(true));
    };
    const frame = (t: number) => {
      const dt = Math.min(0.05, (t - (last || t)) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.phase += dt * 0.9;
        const x = f.x + Math.sin(f.phase) * f.drift;
        let y = f.y;
        if (summer) {
          f.y -= f.v * dt;
          if (f.y < -10) f.y = h + 10;
          y = f.y + Math.cos(f.phase * 0.7) * 10;
        } else {
          f.y += f.v * dt;
          if (f.y > h + 14) Object.assign(f, make(false));
          y = f.y;
        }
        ctx.save();
        ctx.translate(x, y);
        if (season === 'WINTER' || season === 'CHRISTMAS') {
          ctx.globalAlpha = f.a;
          ctx.fillStyle = season === 'CHRISTMAS' ? f.color : '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, f.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (season === 'NEWYEAR') {
          ctx.rotate(f.rot + f.phase * 2.2);
          ctx.globalAlpha = f.a;
          ctx.fillStyle = f.color;
          ctx.fillRect(-f.r, -f.r * 0.45, f.r * 2, f.r * 0.9);
        } else if (summer) {
          const pulse = 0.5 + 0.5 * Math.sin(f.phase * 1.6);
          ctx.globalAlpha = 0.25 + 0.6 * pulse * f.a;
          ctx.shadowColor = f.color;
          ctx.shadowBlur = 12;
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.arc(0, 0, f.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (season === 'SPRING') {
          ctx.rotate(f.rot + f.phase * 0.6);
          ctx.globalAlpha = f.a;
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, f.r, f.r * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const sz = f.r;
          ctx.rotate(f.rot + Math.sin(f.phase) * 0.9);
          ctx.globalAlpha = 0.55 + f.a * 0.4;
          ctx.fillStyle = f.color;
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.bezierCurveTo(sz * 0.9, -sz * 0.4, sz * 0.9, sz * 0.5, 0, sz);
          ctx.bezierCurveTo(-sz * 0.9, sz * 0.5, -sz * 0.9, -sz * 0.4, 0, -sz);
          ctx.fill();
          ctx.strokeStyle = 'rgba(60,25,5,.5)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(0, sz * 1.25);
          ctx.stroke();
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (!document.hidden) raf = requestAnimationFrame(frame);
    };

    resize();
    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [season]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-40" />;
}

/** Vianočný pás (24. 12.): krátke pozdravenie pod hlavičkou; dá sa zavrieť do konca návštevy. */
export function ChristmasBanner() {
  return <HolidayBanner icons={['🎄', '⭐']} text="Veselé Vianoce praje FK Košická Nová Ves — hráčom, rodičom aj trénerom!" bg="from-[#5a0f16] via-[#1b4a2a] to-[#5a0f16]" />;
}

/** Novoročný pás (1. 1.). */
export function NewYearDayBanner() {
  return <HolidayBanner icons={['🎇', '✨']} text="Nový rok 2027 začína! Prajeme vám zdravie, radosť z futbalu a veľa gólov. FK Košická Nová Ves" bg="from-[#06233a] via-[#0e5a74] to-[#06233a]" />;
}

/** Silvestrovský pás (31. 12.). */
export function NewYearBanner() {
  return <HolidayBanner icons={['🎆', '🥂']} text="Šťastný nový rok 2027 praje FK Košická Nová Ves! Ďakujeme za skvelý rok." bg="from-[#120a33] via-[#3b1466] to-[#120a33]" />;
}

function HolidayBanner({ icons, text, bg }: { icons: [string, string]; text: string; bg: string }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className={`relative z-30 flex items-center justify-center gap-3 bg-gradient-to-r ${bg} px-4 py-2 text-center text-sm font-semibold text-[#ffe9b0]`}>
      <span aria-hidden>{icons[0]}</span>
      <span>{text}</span>
      <span aria-hidden>{icons[1]}</span>
      <button type="button" onClick={() => setOpen(false)} aria-label="Zavrieť pozdrav" className="absolute right-3 top-1/2 -translate-y-1/2 px-2 text-[#ffe9b0]/80 hover:text-white">
        ✕
      </button>
    </div>
  );
}
