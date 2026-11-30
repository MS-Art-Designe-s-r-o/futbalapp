import { SURFACE_GROUPS, SURFACE_LABELS_SK } from '@fkknv/shared';

/** <option>y povrchov zoskupené: Hala / Vonku (použiť vnútri <select>). */
export function SurfaceOptions() {
  return (
    <>
      {SURFACE_GROUPS.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.codes.map((c) => (
            <option key={c} value={c}>
              {SURFACE_LABELS_SK[c]}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}
