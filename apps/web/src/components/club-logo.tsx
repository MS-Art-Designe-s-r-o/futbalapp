'use client';

import { useRef, useState } from 'react';
import { apiUploadWithProgress } from '@/lib/api';

/** Logo klubu v malom štvorci; bez loga (alebo ak sa nenačíta) prázdny prerušovaný rámik. */
export function ClubLogo({ src, size = 28 }: { src?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const px = { width: size, height: size };
  if (!src || broken) {
    return <span style={px} className="inline-block shrink-0 rounded border border-dashed border-gray-400" aria-hidden />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} style={px} className="shrink-0 rounded bg-white object-contain p-0.5" />
  );
}

/**
 * Tlačidlo „+ Nahrať logo“ pre klub podľa mena (PNG/JPG/WebP do 1,5 MB). Klub sa podľa mena založí v registri,
 * logo sa doplní aj do už vytvorených zápasov a turnajov. Po úspechu zavolá onUploaded s adresou loga.
 */
export function UploadLogoButton({ name, onUploaded, label = '+ Nahrať logo' }: { name: string; onUploaded: (logoUrl: string) => void; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (ref.current) ref.current.value = '';
    if (!file || !name.trim()) return;
    setError(null);
    if (file.size > 1_500_000) {
      setError('Logo je príliš veľké (max 1,5 MB).');
      return;
    }
    setBusy(true);
    try {
      const club = await apiUploadWithProgress<{ logoUrl: string | null }>('/clubs/logo', file, undefined, { name: name.trim() }).promise;
      if (club.logoUrl) onUploaded(club.logoUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nahratie loga zlyhalo');
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-2">
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={busy || !name.trim()}
        className="rounded border border-club-300 px-2 py-0.5 text-xs font-semibold text-club-700 hover:bg-club-50 disabled:opacity-50"
      >
        {busy ? 'Nahrávam…' : label}
      </button>
      {error && <span className="text-xs text-red-600">{error}</span>}
    </span>
  );
}
