'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Oblasť s logami sponzorov vo zvislom páse. Pokiaľ sa všetky loga zmestia, ostanú stáť (pás je
 * len taký vysoký, aký je počet logov). Keď sa nezmestia, pás sa roztiahne na celú výšku a loga
 * sa plynule posúvajú zhora nadol; každé je v jednom okamihu vidno najviac raz.
 */
export default function RailScroll({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [scrolling, setScrolling] = useState(false);

  useEffect(() => {
    const b = box.current;
    const t = track.current;
    if (!b || !t) return;
    const measure = () => {
      const avail = b.clientHeight;
      const need = t.scrollHeight;
      // `avail` je výška oblasti: v pokoji ju flex zmenší len vtedy, keď sa loga nezmestia.
      setScrolling(need > avail + 1);
      b.style.setProperty('--rail-h', `${avail}px`);
      b.style.setProperty('--rail-dur', `${Math.max(14, Math.round((need + avail) / 40))}s`);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    ro.observe(t);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  return (
    <div ref={box} className={`rail-scroll${scrolling ? ' is-scrolling' : ''}`}>
      <div ref={track} className="rail-track">{children}</div>
    </div>
  );
}
