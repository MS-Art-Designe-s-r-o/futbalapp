'use client';

import { useEffect, useRef } from 'react';
import type { ThemeSeason } from '@fkknv/shared';

const PETALS = ['#ffd0e2', '#ffffff', '#ffb3d1', '#fff0f5'];
const LEAVES = ['#e8731c', '#c4421a', '#f2a01f', '#a8561a', '#d9531e'];

/**
 * Sezónny efekt cez celú stránku (zima: sneh, jar: lupene, leto: svetlušky, jeseň: lístie) na canvase, ktorý
 * nezasahuje do klikania. Pri vypnutých animáciách v systéme sa nezobrazí, počas skrytej karty sa zastaví
 * a pri zmene veľkosti okna sa prispôsobí.
 */
export function SeasonFall({ season }: { season: ThemeSeason }) {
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
        if (season === 'WINTER') {
          ctx.fillStyle = `rgba(255,255,255,${f.a})`;
          ctx.beginPath();
          ctx.arc(0, 0, f.r, 0, Math.PI * 2);
          ctx.fill();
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
