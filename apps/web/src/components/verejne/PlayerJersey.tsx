/**
 * Modrý dres klubu (ako na fotkách mužstiev): tmavomodrý, stredový biely pás s červenými lemami, znak klubu.
 * Číslo (ak je zadané) sa vykreslí na hrudi.
 */
export default function PlayerJersey({ number }: { number: number | null }) {
  const label = number != null ? String(number) : null;
  return (
    <svg className="pcard-jersey" viewBox="0 0 200 220" role="img" aria-label={label ? `Modrý dres, číslo ${label}` : 'Modrý dres'}>
      <defs>
        <linearGradient id="jb" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b4fb8" />
          <stop offset="1" stopColor="#16307a" />
        </linearGradient>
      </defs>
      {/* telo + rukávy */}
      <path d="M62 14 L22 34 L2 92 L36 106 L46 78 L46 206 Q100 216 154 206 L154 78 L164 106 L198 92 L178 34 L138 14 Q100 36 62 14 Z" fill="url(#jb)" stroke="#0d1f55" strokeWidth="2" strokeLinejoin="round" />
      {/* stredový pás */}
      <rect x="82" y="26" width="36" height="184" fill="#f4f6fb" />
      <rect x="78" y="26" width="4" height="184" fill="#e0243c" />
      <rect x="118" y="26" width="4" height="184" fill="#e0243c" />
      {/* golier */}
      <path d="M62 14 Q100 36 138 14 L132 10 Q100 28 68 10 Z" fill="#f4f6fb" stroke="#0d1f55" strokeWidth="1.5" />
      {/* lemy rukávov */}
      <path d="M4 86 L38 100" stroke="#f4f6fb" strokeWidth="4" />
      <path d="M196 86 L162 100" stroke="#f4f6fb" strokeWidth="4" />
      {label ? (
        <text x="100" y="140" textAnchor="middle" fontFamily="'Barlow Condensed', Impact, sans-serif" fontWeight="800" fontSize={label.length > 1 ? 74 : 86} fill="#ffffff" stroke="#0d1f55" strokeWidth="5" paintOrder="stroke">
          {label}
        </text>
      ) : (
        <circle cx="100" cy="100" r="0" />
      )}
    </svg>
  );
}
