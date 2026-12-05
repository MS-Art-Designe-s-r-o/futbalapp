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

const MAX_BYTES = 1_500_000;
const MAX_SIDE = 512;

/** Odkaz do Google Obrázkov (google.sk, záložka Obrázky) na hľadanie loga klubu. */
export function logoSearchUrl(name: string): string {
  return `https://www.google.sk/search?tbm=isch&q=${encodeURIComponent(`${name.trim()} futbalový klub logo`)}`;
}

/**
 * Zmenší obrázok na max. 512 px (PNG), ak je väčší alebo nad limit veľkosti — vložené obrázky z Google Obrázkov
 * bývajú veľké. Pri chybe (napr. nepodporovaný formát) vráti pôvodný súbor.
 */
async function shrinkImage(blob: Blob, name: string): Promise<File> {
  const original = new File([blob], name, { type: blob.type || 'image/png' });
  try {
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && blob.size <= MAX_BYTES) return original;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bmp.width * scale));
    canvas.height = Math.max(1, Math.round(bmp.height * scale));
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
    return out ? new File([out], 'logo.png', { type: 'image/png' }) : original;
  } catch {
    return original;
  }
}

/**
 * Akcie pre logo klubu podľa mena: „Hľadať logo“ (Google Obrázky), „Vložiť zo schránky“ (obrázok skopírovaný
 * pravým tlačidlom → Kopírovať obrázok) a „Nahrať logo“ zo súboru (PNG/JPG/WebP). Klub sa podľa mena založí
 * v registri, logo sa doplní aj do už vytvorených zápasov a turnajov. Po úspechu zavolá onUploaded s adresou loga.
 */
export function UploadLogoButton({
  name,
  onUploaded,
  label = '+ Nahrať logo',
  search = true,
  paste = true,
}: {
  name: string;
  onUploaded: (logoUrl: string) => void;
  label?: string;
  search?: boolean;
  paste?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const btn = 'shrink-0 rounded border border-club-300 px-2 py-0.5 text-xs font-semibold text-club-700 hover:bg-club-50 disabled:opacity-50';

  async function send(blob: Blob, fileName: string) {
    setError(null);
    setBusy(true);
    try {
      const file = await shrinkImage(blob, fileName);
      if (file.size > MAX_BYTES) throw new Error('Logo je príliš veľké (max 1,5 MB).');
      const club = await apiUploadWithProgress<{ logoUrl: string | null }>('/clubs/logo', file, undefined, { name: name.trim() }).promise;
      if (club.logoUrl) onUploaded(club.logoUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nahratie loga zlyhalo');
    } finally {
      setBusy(false);
    }
  }

  async function onFile(file: File | undefined) {
    if (ref.current) ref.current.value = '';
    if (file && name.trim()) await send(file, file.name);
  }

  async function pasteFromClipboard() {
    setError(null);
    if (!navigator.clipboard?.read) {
      setError('Prehliadač nepodporuje vloženie obrázka zo schránky. Použite „Nahrať logo“.');
      return;
    }
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) {
          await send(await item.getType(type), `logo.${type.split('/')[1] ?? 'png'}`);
          return;
        }
      }
      setError('V schránke nie je obrázok. V Google Obrázkoch kliknite pravým na logo a zvoľte „Kopírovať obrázok“.');
    } catch {
      setError('Prístup k schránke bol zamietnutý alebo v nej nie je obrázok.');
    }
  }

  return (
    <span className="inline-flex shrink-0 flex-wrap items-center gap-1.5">
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
      {search && name.trim() && (
        <a href={logoSearchUrl(name)} target="_blank" rel="noopener noreferrer" className={btn}>
          Hľadať logo ↗
        </a>
      )}
      {paste && (
        <button type="button" onClick={() => void pasteFromClipboard()} disabled={busy || !name.trim()} className={btn} title="Skopírujte logo (pravý klik → Kopírovať obrázok) a vložte ho sem">
          {busy ? 'Nahrávam…' : 'Vložiť zo schránky'}
        </button>
      )}
      <button type="button" onClick={() => ref.current?.click()} disabled={busy || !name.trim()} className={btn}>
        {label}
      </button>
      {error && <span className="basis-full text-xs text-red-600">{error}</span>}
    </span>
  );
}
