'use client';

import Image from 'next/image';
import { useMemo, useState } from 'react';
import { DOTACIA_ZDROJE, DOTACIE, type DotaciaZdroj } from '@/lib/verejne/dotacie-data';

type SortKey = 'rok' | 'zdroj' | 'suma';

const eur = (v: number) => `${v.toLocaleString('sk-SK', { maximumFractionDigits: 2 })} €`;
const ZDROJ = Object.fromEntries(DOTACIA_ZDROJE.map((z) => [z.id, z])) as Record<DotaciaZdroj, (typeof DOTACIA_ZDROJE)[number]>;
// Svetlé farby majú tmavý text, tmavé biely.
const TAG_TEXT: Partial<Record<DotaciaZdroj, string>> = { knv: '#fff', fps: '#fff' };

/** Prehľad dotácií: súčty podľa zdroja, graf po rokoch a filtrovateľná tabuľka. */
export default function DotacieView() {
  const [zdroj, setZdroj] = useState<DotaciaZdroj | ''>('');
  const [rok, setRok] = useState('');
  const [sort, setSort] = useState<{ k: SortKey; d: 1 | -1 }>({ k: 'rok', d: -1 });

  const roky = useMemo(() => [...new Set(DOTACIE.map((d) => d.rok))].sort((a, b) => a - b), []);
  const spolu = (id?: DotaciaZdroj) => DOTACIE.filter((d) => !id || d.zdroj === id).reduce((a, d) => a + d.suma, 0);
  const totalsByYear = roky.map((y) => DOTACIE.filter((d) => d.rok === y).reduce((a, d) => a + d.suma, 0));
  const max = Math.max(...totalsByYear);

  const rows = useMemo(() => {
    const r = DOTACIE.filter((d) => (!zdroj || d.zdroj === zdroj) && (!rok || d.rok === Number(rok)));
    return r.sort((a, b) => {
      const x = sort.k === 'zdroj' ? ZDROJ[a.zdroj].nazov : a[sort.k];
      const y = sort.k === 'zdroj' ? ZDROJ[b.zdroj].nazov : b[sort.k];
      return (x > y ? 1 : x < y ? -1 : 0) * sort.d || b.rok - a.rok;
    });
  }, [zdroj, rok, sort]);

  const sortBy = (k: SortKey) => setSort((s) => ({ k, d: s.k === k ? (-s.d as 1 | -1) : k === 'zdroj' ? 1 : -1 }));
  const arrow = (k: SortKey) => (sort.k === k ? (sort.d === 1 ? ' ▴' : ' ▾') : '');

  return (
    <>
      <div className="dot-cards">
        <div className="dot-card big"><small>Spolu {roky[0]} – {roky[roky.length - 1]}</small><strong>{eur(spolu())}</strong></div>
        {DOTACIA_ZDROJE.map((z) => (
          <button key={z.id} type="button" className={`dot-card${zdroj === z.id ? ' sel' : ''}`} style={{ ['--c' as string]: z.farba }} aria-pressed={zdroj === z.id} onClick={() => setZdroj(zdroj === z.id ? '' : z.id)}>
            {z.logaPoskytovatelov ? (
              <span className="dot-logos">
                {z.logaPoskytovatelov.map((l) => <Image key={l.src} {...l} alt="" />)}
              </span>
            ) : z.logo && <Image className="dot-logo" src={z.logo} alt="" width={46} height={54} />}
            <small title={z.skratka && z.nazov} style={z.skratka ? { textTransform: 'none' } : undefined}>{z.skratka ?? z.nazov}</small>
            <strong>{eur(spolu(z.id))}</strong>
          </button>
        ))}
      </div>

      <div className="dot-box">
        <h2>Vývoj podľa rokov</h2>
        <div className="dot-chart" role="img" aria-label="Stĺpcový graf dotácií po rokoch podľa zdroja">
          {roky.map((y, i) => (
            <div key={y} className="dot-col" title={`${y}: ${eur(totalsByYear[i])}`}>
              {DOTACIA_ZDROJE.map((z) => {
                const v = DOTACIE.filter((d) => d.rok === y && d.zdroj === z.id).reduce((a, d) => a + d.suma, 0);
                return v ? <i key={z.id} style={{ height: `${(v / max) * 100}%`, background: z.farba }} title={`${z.nazov}: ${eur(v)}`} /> : null;
              })}
              <span>{String(y).slice(2)}</span>
            </div>
          ))}
        </div>
        <div className="dot-leg">
          {DOTACIA_ZDROJE.map((z) => <span key={z.id}><em style={{ background: z.farba }} />{z.nazov}</span>)}
        </div>
      </div>

      <div className="dot-box">
        <h2>Zoznam dotácií</h2>
        <div className="dot-tools">
          <select aria-label="Zdroj" value={zdroj} onChange={(e) => setZdroj(e.target.value as DotaciaZdroj | '')}>
            <option value="">Všetky zdroje</option>
            {DOTACIA_ZDROJE.map((z) => <option key={z.id} value={z.id}>{z.nazov}</option>)}
          </select>
          <select aria-label="Rok" value={rok} onChange={(e) => setRok(e.target.value)}>
            <option value="">Všetky roky</option>
            {[...roky].reverse().map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div className="dot-scroll">
          <table>
            <thead>
              <tr>
                <th aria-sort={sort.k === 'rok' ? (sort.d === 1 ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => sortBy('rok')}>Rok{arrow('rok')}</button></th>
                <th aria-sort={sort.k === 'zdroj' ? (sort.d === 1 ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => sortBy('zdroj')}>Zdroj{arrow('zdroj')}</button></th>
                <th className="n" aria-sort={sort.k === 'suma' ? (sort.d === 1 ? 'ascending' : 'descending') : 'none'}><button type="button" onClick={() => sortBy('suma')}>Suma{arrow('suma')}</button></th>
                <th>Poskytovatelia</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const z = ZDROJ[d.zdroj];
                return (
                  <tr key={`${d.rok}-${d.zdroj}`}>
                    <td>{d.rok}</td>
                    <td>
                      <span className="dot-tag" style={{ background: z.farba, color: TAG_TEXT[d.zdroj] ?? '#080e13' }}>
                        {z.logo && !z.logaPoskytovatelov && <Image className="dot-ico" src={z.logo} alt="" width={14} height={16} />}{z.nazov}
                      </span>
                    </td>
                    <td className="n">{eur(d.suma)}</td>
                    <td>
                      {d.pozn}
                      {z.logaPoskytovatelov && (
                        <div className="dot-posk">
                          {z.logaPoskytovatelov.map((l) => <Image key={l.src} {...l} alt={l.alt} />)}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><td colSpan={2}>Spolu</td><td className="n">{eur(rows.reduce((a, d) => a + d.suma, 0))}</td><td /></tr></tfoot>
          </table>
        </div>
      </div>
    </>
  );
}
