/** Ikona videa (kamera) — rovnaká ako v hlavnom menu. */
export function VideoIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
      <path d="M15.5 10.5 21.5 7v10l-6-3.5z" />
    </svg>
  );
}

/** Ikona fotoaparátu (fotky). */
export function PhotoIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H7l1.4-2h7.2L17 7h2.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />
      <circle cx="12" cy="13" r="3.5" />
    </svg>
  );
}

/** Značka v kalendári: tréning obsahuje video a/alebo fotky. */
export function MediaBadge({ photos = 0, videos = 0, size = 13 }: { photos?: number; videos?: number; size?: number }) {
  if (!photos && !videos) return null;
  const label = [videos ? `video (${videos})` : '', photos ? `fotky (${photos})` : ''].filter(Boolean).join(' a ');
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5" title={`Tréning obsahuje ${label}`} role="img" aria-label={`Tréning obsahuje ${label}`}>
      {videos > 0 && <VideoIcon size={size} />}
      {photos > 0 && <PhotoIcon size={size} />}
    </span>
  );
}

/** Ikona odkazu (externé video/highlighty). */
export function LinkIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
    </svg>
  );
}

/** Ikona športovej kamery (Veo): panoramatická kamera na statíve. */
export function VeoIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
      <rect x="3" y="4" width="18" height="9" rx="4.5" />
      <circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="8.5" r="1.4" fill="currentColor" stroke="none" />
      <path d="M12 13v5M8 21l4-3 4 3" />
    </svg>
  );
}

/** Hviezdička (highlighty). */
export function StarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden>
      <path d="m12 3 2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7z" />
    </svg>
  );
}

/** Je odkaz zo služby Veo (športová kamera)? Rozpoznáva veo.co, app.veo.co, veo.co.uk a ich poddomény. */
export function isVeoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return /(^|\.)veo\.co(\.uk)?$/.test(host);
  } catch {
    return /veo\.co/i.test(url);
  }
}

/** Štítky médií zápasu: nahrané videá, fotky, odkaz na video a highlighty (zobrazujú sa len tie, ktoré existujú). */
export function MatchMediaChips({
  videos = 0,
  photos = 0,
  videoUrl,
  highlightsUrl,
}: {
  videos?: number;
  photos?: number;
  videoUrl?: string | null;
  highlightsUrl?: string | null;
}) {
  const chip = 'inline-flex items-center gap-1 rounded-full border border-[#3a4a55] bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-club-900';
  if (!videos && !photos && !videoUrl && !highlightsUrl) return null;
  return (
    <span className="mt-1.5 flex flex-wrap gap-1">
      {videos > 0 && (
        <span className={chip} title={`Nahrané videá zo zápasu: ${videos}`}>
          <VideoIcon size={13} />
          {videos} {videos === 1 ? 'video' : videos < 5 ? 'videá' : 'videí'}
        </span>
      )}
      {photos > 0 && (
        <span className={chip} title={`Fotky zo zápasu: ${photos}`}>
          <PhotoIcon size={13} />
          {photos} {photos === 1 ? 'fotka' : photos < 5 ? 'fotky' : 'fotiek'}
        </span>
      )}
      {videoUrl && (
        <span className={chip} title={isVeoUrl(videoUrl) ? 'Záznam z kamery Veo' : 'Odkaz na video zo zápasu'}>
          {isVeoUrl(videoUrl) ? <VeoIcon size={13} /> : <LinkIcon size={13} />}
          {isVeoUrl(videoUrl) ? 'Veo kamera' : 'Odkaz na video'}
        </span>
      )}
      {highlightsUrl && (
        <span className={chip} title={isVeoUrl(highlightsUrl) ? 'Highlighty z kamery Veo' : 'Highlighty zo zápasu'} style={{ color: '#ffd24d' }}>
          <StarIcon size={13} />
          {isVeoUrl(highlightsUrl) ? 'Highlighty · Veo' : 'Highlighty'}
        </span>
      )}
    </span>
  );
}
