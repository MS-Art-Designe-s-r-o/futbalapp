'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { isStaff, useMe } from '@/lib/auth';
import { Button, Card, ErrorText, Modal } from '@/components/ui';

interface Sponsor {
  id: string;
  name: string;
  kind: 'PARTNER' | 'PROJECT';
  description: string | null;
  url: string | null;
  logoDataUrl: string;
  featured: boolean;
  published: boolean;
  sortOrder: number;
}

/** Zmenší obrázok na max. 1200 px (PNG, kvôli priehľadnosti a ostrým okrajom loga); SVG sa nahrá bez zmeny. */
async function prepareLogo(file: File): Promise<string> {
  if (file.type === 'image/svg+xml') {
    if (file.size > 1_800_000) throw new Error('SVG je príliš veľké (max 1,8 MB)');
    return await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => rej(new Error('Súbor sa nepodarilo načítať'));
      r.readAsDataURL(file);
    });
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('Obrázok sa nepodarilo načítať'));
      i.src = url;
    });
    const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/png');
    if (out.length > 1_800_000) {
      const jpg = c.toDataURL('image/jpeg', 0.85);
      if (jpg.length > 1_800_000) throw new Error('Obrázok je príliš veľký, zmenšite ho');
      return jpg;
    }
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function dataUrlToFile(dataUrl: string): File {
  const [head, b64] = dataUrl.split(',');
  const type = head.slice(5, head.indexOf(';'));
  return new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'logo', { type });
}

export default function SponsorsAdminPage() {
  const { me } = useMe();
  const [items, setItems] = useState<Sponsor[] | null>(null);
  const [editing, setEditing] = useState<Sponsor | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Sponsor[]>('/sponsors').then(setItems).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function patch(id: string, body: Partial<Sponsor>) {
    setError(null);
    try {
      await api(`/sponsors/${id}`, { method: 'PATCH', body: JSON.stringify(body) });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Uloženie zlyhalo');
    }
  }
  async function remove(s: Sponsor) {
    if (!window.confirm(`Zmazať sponzora „${s.name}“?`)) return;
    setError(null);
    try {
      await api(`/sponsors/${s.id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Zmazanie zlyhalo');
    }
  }

  if (me && !isStaff(me)) return <Card className="text-sm text-gray-500">Sponzorov spravuje vedenie klubu.</Card>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-club-900">Sponzori</h1>
        <a href="/sponzori" target="_blank" rel="noreferrer" className="text-sm text-club-700 underline">Zobraziť na webe ↗</a>
        <Button onClick={() => setEditing('new')} className="ml-auto">+ Pridať sponzora</Button>
      </div>
      <p className="text-sm text-gray-500">
        Sponzori sa zobrazujú na webe v záložke Sponzori. Označení ako „Na úvodnej stránke“ sa ukážu aj pod úvodným obrázkom a projekt (napr. dotácia kraja) ako tabuľa v rohu obrázka.
      </p>
      <ErrorText>{error}</ErrorText>
      {items && items.length === 0 && <Card className="text-sm text-gray-500">Zatiaľ nie je pridaný žiadny sponzor.</Card>}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(280px,1fr))]">
        {(items ?? []).map((s) => (
          <div key={s.id} className={`overflow-hidden rounded-xl border border-club-100 bg-white ${s.published ? '' : 'opacity-60'}`}>
            <div className="flex h-36 items-center justify-center bg-club-50 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.logoDataUrl} alt={s.name} className="max-h-full max-w-full object-contain" />
            </div>
            <div className="space-y-1.5 p-3">
              <b className="block text-club-900">{s.name}</b>
              <div className="flex flex-wrap gap-1">
                <span className="rounded bg-club-50 px-1.5 text-xs font-bold text-club-800">{s.kind === 'PROJECT' ? 'Projekt' : 'Partner'}</span>
                {s.featured && <span className="rounded bg-[var(--lime)] px-1.5 text-xs font-bold text-[#0d1718]">Na úvodnej stránke</span>}
                {!s.published && <span className="rounded bg-gray-600 px-1.5 text-xs font-bold text-white">Skryté</span>}
              </div>
              {s.description && <p className="text-xs text-gray-500">{s.description}</p>}
              <div className="flex flex-wrap gap-2 pt-1">
                <Button variant="ghost" onClick={() => setEditing(s)}>Upraviť</Button>
                <Button variant="ghost" onClick={() => patch(s.id, { published: !s.published })}>{s.published ? 'Skryť' : 'Zverejniť'}</Button>
                <Button variant="danger" onClick={() => remove(s)}>Zmazať</Button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {editing && <SponsorModal item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}

function SponsorModal({ item, onClose, onSaved }: { item: Sponsor | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(item?.name ?? '');
  const [kind, setKind] = useState<'PARTNER' | 'PROJECT'>(item?.kind ?? 'PARTNER');
  const [description, setDescription] = useState(item?.description ?? '');
  const [url, setUrl] = useState(item?.url ?? '');
  const [featured, setFeatured] = useState(item?.featured ?? false);
  const [published, setPublished] = useState(item?.published ?? true);
  const [sortOrder, setSortOrder] = useState(String(item?.sortOrder ?? 0));
  const [logo, setLogo] = useState<string | null>(item?.logoDataUrl ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(f: File | undefined) {
    if (!f) return;
    setError(null);
    try {
      setLogo(await prepareLogo(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Obrázok zlyhal');
    }
  }
  const [options, setOptions] = useState<string[]>([]);
  const [fetching, setFetching] = useState(false);
  const [fetched, setFetched] = useState('');

  async function fromWeb() {
    const address = url.trim();
    if (!address || fetching) return;
    setFetched(address);
    setFetching(true);
    setError(null);
    try {
      const r = await api<{ name: string; logos: string[] }>('/sponsors/from-web', { method: 'POST', body: JSON.stringify({ url: address }) });
      const ready: string[] = [];
      for (const data of r.logos) {
        try {
          ready.push(await prepareLogo(dataUrlToFile(data)));
        } catch {
          // obrázok, ktorý prehliadač nevie zobraziť, vynecháme
        }
      }
      setName((n) => n.trim() || r.name);
      setOptions(ready);
      if (ready.length) setLogo(ready[0]);
      else setError('Na webe sa nenašlo žiadne logo, nahrajte ho ručne.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Načítanie z webu zlyhalo');
    } finally {
      setFetching(false);
    }
  }
  /** Po zadaní adresy sa logo hľadá samo, ak ešte žiadne nie je. */
  function autoFromWeb() {
    if (!logo && url.trim().includes('.') && url.trim() !== fetched) void fromWeb();
  }
  async function save() {
    setBusy(true);
    setError(null);
    try {
      const body = { name, kind, description, url: url || null, featured, published, sortOrder: Number(sortOrder) || 0, logoDataUrl: logo };
      if (item) await api(`/sponsors/${item.id}`, { method: 'PATCH', body: JSON.stringify(body) });
      else await api('/sponsors', { method: 'POST', body: JSON.stringify(body) });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Uloženie zlyhalo');
      setBusy(false);
    }
  }
  const cls = 'w-full rounded border border-club-100 bg-transparent px-3 py-2 text-sm';
  return (
    <Modal open onClose={onClose} title={item ? 'Upraviť sponzora' : 'Nový sponzor'}>
      <div className="space-y-3 text-sm">
        <div className="text-gray-500">
          <label htmlFor="sponsor-url">Web sponzora (stačí zadať adresu, logo a názov sa doplnia)</label>
          <div className="flex gap-2">
            <input id="sponsor-url" value={url} onChange={(e) => setUrl(e.target.value)} onBlur={autoFromWeb} onKeyDown={(e) => e.key === 'Enter' && void fromWeb()} maxLength={300} placeholder="www.firma.sk" className={cls} />
            <Button variant="ghost" onClick={() => void fromWeb()} disabled={fetching || !url.trim()}>{fetching ? 'Hľadám…' : 'Načítať logo'}</Button>
          </div>
        </div>
        {options.length > 1 && (
          <div className="text-gray-500">Nájdené obrázky (kliknutím vyberte logo)
            <div className="mt-1 flex flex-wrap gap-2">
              {options.map((o, i) => (
                <button key={i} type="button" onClick={() => setLogo(o)} aria-pressed={logo === o} className={`flex h-16 w-24 items-center justify-center rounded border-2 bg-gray-300 p-1 ${logo === o ? 'border-[var(--lime)]' : 'border-transparent'}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={o} alt={`Návrh loga ${i + 1}`} className="max-h-full max-w-full object-contain" />
                </button>
              ))}
            </div>
          </div>
        )}
        <label className="block text-gray-500">Názov
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="Košický samosprávny kraj" className={cls} />
        </label>
        <div className="text-gray-500">Typ
          <div className="mt-1 flex gap-2">
            {([['PARTNER', 'Partner'], ['PROJECT', 'Spolufinancovaný projekt']] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setKind(k)} className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${kind === k ? 'border-[var(--lime)] bg-[var(--lime)] text-[#0d1718]' : 'border-club-100'}`}>{l}</button>
            ))}
          </div>
        </div>
        <label className="block text-gray-500">Alebo nahrajte logo či tabuľu ručne (PNG, JPEG, WebP, SVG)
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => onFile(e.target.files?.[0])} className="mt-1 block text-xs" />
        </label>
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="max-h-40 rounded bg-club-50 object-contain p-2" />
        )}
        <label className="block text-gray-500">Popis (pri projekte názov, výška dotácie a termín)
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={1000} rows={3} placeholder="Rekonštrukcia osvetlenia športového areálu pri ZŠ Krosnianska 2. Výška dotácie 4 500 €. Realizácia 08–10/2026." className={cls} />
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-gray-700"><input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />Na úvodnej stránke</label>
          <label className="flex items-center gap-2 text-gray-700"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />Zverejnený</label>
          <label className="flex items-center gap-2 text-gray-500">Poradie
            <input value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} inputMode="numeric" className="w-16 rounded border border-club-100 bg-transparent px-2 py-1" />
          </label>
        </div>
        <ErrorText>{error}</ErrorText>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Zrušiť</Button>
          <Button onClick={save} disabled={busy || name.trim().length < 2 || !logo}>{busy ? 'Ukladám…' : 'Uložiť'}</Button>
        </div>
      </div>
    </Modal>
  );
}
