import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SURFACE_GROUPS, SURFACE_LABELS_SK, type SurfaceCode } from '@fkknv/shared';
import { ui } from '@/theme';

/** Výber povrchu zoskupený: Hala (vnútri) a Vonku — rovnako ako na webe. Opätovný klik zruší výber. */
export function SurfacePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <View>
      {SURFACE_GROUPS.map((g) => (
        <View key={g.label}>
          <Text style={styles.group}>{g.label}</Text>
          <View style={styles.wrap}>
            {g.codes.map((c: SurfaceCode) => {
              const on = value === c;
              return (
                <Pressable key={c} style={[styles.chip, on && styles.chipActive]} onPress={() => onChange(on ? '' : c)}>
                  <Text style={[styles.chipText, on && styles.chipTextActive]}>{SURFACE_LABELS_SK[c]}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { fontSize: 12, fontWeight: '700', color: ui.muted, marginTop: 8, textTransform: 'uppercase', letterSpacing: 0.6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  chip: { borderWidth: 1, borderColor: ui.line, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: ui.panel },
  chipActive: { backgroundColor: ui.blue, borderColor: ui.blue },
  chipText: { color: ui.ink, fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: ui.onAccent },
});
