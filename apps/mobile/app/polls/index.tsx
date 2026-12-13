import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '@/api';
import { canManage, coachTeams, fetchMe, isStaff, type Me } from '@/auth';
import { ui } from '@/theme';
import { inputProps } from '@/inputStyle';
import { KeyboardAvoid } from '@/KeyboardAvoid';

interface Poll {
  id: string;
  question: string;
  description: string | null;
  authorName: string;
  teams: Array<{ id: string; name: string }>;
  closesAt: string;
  open: boolean;
  total: number;
  myOptionId: string | null;
  canVote: boolean;
  canManage: boolean;
  voted: number | null;
  expected: number | null;
  nonVoters: string[];
  options: Array<{ id: string; label: string; votes: number }>;
}
interface Team {
  id: string;
  name: string;
  isGoalkeeperGroup?: boolean;
}

// bez Intl (toLocale* s options padá na Android Hermes)
const p2 = (n: number) => String(n).padStart(2, '0');
const fmt = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
};

export default function PollsScreen() {
  const [me, setMe] = useState<Me | null>(null);
  const [polls, setPolls] = useState<Poll[] | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      setPolls(await api<Poll[]>('/polls'));
    } catch (e) {
      Alert.alert('Chyba', e instanceof Error ? e.message : 'Načítanie zlyhalo');
    }
  }, []);
  useEffect(() => {
    fetchMe().then(setMe).catch(() => {});
    void load();
  }, [load]);
  const manage = canManage(me);
  useEffect(() => {
    if (manage) api<Team[]>('/seasons/teams').then(setTeams).catch(() => {});
  }, [manage]);

  async function act(path: string, method: 'POST' | 'DELETE', body?: unknown) {
    try {
      await api(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
      await load();
    } catch (e) {
      Alert.alert('Chyba', e instanceof Error ? e.message : 'Akcia zlyhala');
    }
  }
  const confirm = (title: string, text: string, path: string, method: 'POST' | 'DELETE') =>
    Alert.alert(title, text, [
      { text: 'Zrušiť', style: 'cancel' },
      { text: 'Áno', style: method === 'DELETE' ? 'destructive' : 'default', onPress: () => void act(path, method) },
    ]);

  return (
    <View style={styles.container}>
      <FlatList
        data={polls ?? []}
        keyExtractor={(p) => p.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={ui.muted} />}
        ListEmptyComponent={<Text style={styles.empty}>{polls ? 'Zatiaľ tu nie sú žiadne ankety.' : 'Načítavam…'}</Text>}
        contentContainerStyle={{ paddingTop: 12, paddingBottom: 90 }}
        renderItem={({ item: p }) => {
          const showResults = !!p.myOptionId || !p.open || p.canManage;
          return (
            <View style={[styles.card, !p.open && { opacity: 0.7 }]}>
              <View style={styles.tagRow}>
                <Text style={[styles.tag, { backgroundColor: ui.lime, color: ui.onLime }]}>{p.teams.length ? p.teams.map((t) => t.name).join(', ') : 'Celý klub'}</Text>
                <Text style={[styles.tag, { backgroundColor: p.open ? ui.blue : '#3a4650', color: '#fff' }]}>{p.open ? 'Prebieha' : 'Uzavretá'}</Text>
              </View>
              <Text style={styles.title}>{p.question}</Text>
              {!!p.description && <Text style={styles.sub}>{p.description}</Text>}
              <Text style={styles.sub}>{p.authorName} · {p.open ? 'do' : 'uzavretá'} {fmt(p.closesAt)}</Text>
              {p.options.map((o) => {
                const pct = p.total ? Math.round((o.votes / p.total) * 100) : 0;
                const mine = p.myOptionId === o.id;
                const clickable = p.open && p.canVote;
                return (
                  <Pressable key={o.id} disabled={!clickable} onPress={() => void act(`/polls/${p.id}/vote`, 'POST', { optionId: o.id })} style={[styles.option, mine && { borderColor: ui.lime }]}>
                    {showResults && <View style={[styles.bar, { width: `${pct}%` }]} />}
                    <View style={styles.optionRow}>
                      <Text style={styles.optionText}>{mine ? '✓ ' : ''}{o.label}</Text>
                      {showResults && <Text style={styles.optionPct}>{o.votes} · {pct} %</Text>}
                    </View>
                  </Pressable>
                );
              })}
              {p.open && p.canVote && <Text style={styles.sub}>{p.myOptionId ? 'Hlas môžete do uzávierky zmeniť.' : 'Ťuknutím na možnosť hlasujete.'}</Text>}
              {p.expected !== null && <Text style={styles.sub}>Hlasovalo {p.voted} z {p.expected}</Text>}
              {p.canManage && p.nonVoters.length > 0 && <Text style={styles.sub}>Nehlasovali: {p.nonVoters.join(', ')}</Text>}
              {p.canManage && (
                <View style={styles.tagRow}>
                  {p.open && <Pressable style={styles.btnGhost} onPress={() => void act(`/polls/${p.id}/remind`, 'POST')}><Text style={styles.btnGhostText}>Pripomenúť</Text></Pressable>}
                  {p.open && <Pressable style={styles.btnGhost} onPress={() => confirm('Uzavrieť anketu', 'Rozošle sa výsledok všetkým účastníkom.', `/polls/${p.id}/close`, 'POST')}><Text style={styles.btnGhostText}>Uzavrieť</Text></Pressable>}
                  <Pressable style={styles.btnGhost} onPress={() => confirm('Zmazať anketu', `Zmazať „${p.question}“?`, `/polls/${p.id}`, 'DELETE')}><Text style={[styles.btnGhostText, { color: ui.red }]}>Zmazať</Text></Pressable>
                </View>
              )}
            </View>
          );
        }}
      />
      {manage && (
        <Pressable style={styles.fab} onPress={() => setAdding(true)}>
          <Text style={styles.fabText}>＋ Nová anketa</Text>
        </Pressable>
      )}
      {adding && <AddModal me={me} teams={teams} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); void load(); }} />}
    </View>
  );
}

const CLOSE_CHOICES: Array<[string, number]> = [['24 hodín', 1], ['3 dni', 3], ['7 dní', 7]];

function AddModal({ me, teams, onClose, onSaved }: { me: Me | null; teams: Team[]; onClose: () => void; onSaved: () => void }) {
  const staff = isStaff(me);
  const own = new Set(coachTeams(me).map((t) => t.id));
  const available = teams.filter((t) => !t.isGoalkeeperGroup && (staff || own.has(t.id)));
  const [question, setQuestion] = useState('');
  const [description, setDescription] = useState('');
  const [options, setOptions] = useState(['Áno', 'Nie']);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [wholeClub, setWholeClub] = useState(false);
  const [days, setDays] = useState(3);
  const [busy, setBusy] = useState(false);
  const toggle = (id: string) => setTeamIds((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const valid = question.trim().length >= 3 && options.filter((o) => o.trim()).length >= 2 && (wholeClub || teamIds.length > 0);

  async function save() {
    setBusy(true);
    try {
      await api('/polls', {
        method: 'POST',
        body: JSON.stringify({ question, description, options, teamIds: wholeClub ? [] : teamIds, closesAt: new Date(Date.now() + days * 86400_000).toISOString() }),
      });
      onSaved();
    } catch (e) {
      Alert.alert('Chyba', e instanceof Error ? e.message : 'Uloženie zlyhalo');
      setBusy(false);
    }
  }
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoid style={[styles.container, { padding: 16 }]}>
        <Text style={styles.title}>Nová anketa</Text>
        <Text style={styles.label}>Otázka</Text>
        <TextInput {...inputProps} style={styles.input} value={question} onChangeText={setQuestion} placeholder="Ideme na turnaj v Prešove?" maxLength={200} />
        <Text style={styles.label}>Popis (voliteľné)</Text>
        <TextInput {...inputProps} style={styles.input} value={description} onChangeText={setDescription} maxLength={1000} />
        <Text style={styles.label}>Možnosti</Text>
        {options.map((o, i) => (
          <View key={i} style={[styles.tagRow, { marginBottom: 6 }]}>
            <TextInput {...inputProps} style={[styles.input, { flex: 1 }]} value={o} onChangeText={(t) => setOptions((s) => s.map((x, k) => (k === i ? t : x)))} maxLength={100} />
            {options.length > 2 && <Pressable style={styles.btnGhost} onPress={() => setOptions((s) => s.filter((_, k) => k !== i))}><Text style={styles.btnGhostText}>✕</Text></Pressable>}
          </View>
        ))}
        <View style={styles.tagRow}>
          {options.length < 8 && <Pressable style={styles.btnGhost} onPress={() => setOptions((s) => [...s, ''])}><Text style={styles.btnGhostText}>＋ Možnosť</Text></Pressable>}
          <Pressable style={styles.btnGhost} onPress={() => setOptions(['Áno', 'Nie', 'Neviem'])}><Text style={styles.btnGhostText}>Áno / Nie / Neviem</Text></Pressable>
        </View>
        <Text style={styles.label}>Komu (hlasujú hráči aj rodičia)</Text>
        <View style={styles.tagRow}>
          {staff && (
            <Pressable style={[styles.chip, wholeClub && styles.chipOn]} onPress={() => setWholeClub((v) => !v)}>
              <Text style={[styles.chipText, wholeClub && styles.chipTextOn]}>Celý klub</Text>
            </Pressable>
          )}
          {!wholeClub && available.map((t) => (
            <Pressable key={t.id} style={[styles.chip, teamIds.includes(t.id) && styles.chipOn]} onPress={() => toggle(t.id)}>
              <Text style={[styles.chipText, teamIds.includes(t.id) && styles.chipTextOn]}>{t.name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Trvanie</Text>
        <View style={styles.tagRow}>
          {CLOSE_CHOICES.map(([label, d]) => (
            <Pressable key={d} style={[styles.chip, days === d && styles.chipOn]} onPress={() => setDays(d)}>
              <Text style={[styles.chipText, days === d && styles.chipTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.sub, { marginTop: 10 }]}>Po uzávierke dostanú účastníci výsledok ako upozornenie aj e-mailom.</Text>
        <View style={[styles.tagRow, { marginTop: 16 }]}>
          <Pressable style={styles.btnGhost} onPress={onClose}><Text style={styles.btnGhostText}>Zrušiť</Text></Pressable>
          <Pressable style={[styles.btn, (busy || !valid) && { opacity: 0.5 }]} disabled={busy || !valid} onPress={save}>
            <Text style={styles.btnText}>{busy ? 'Ukladám…' : 'Zverejniť a upozorniť'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoid>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ui.bg },
  empty: { color: ui.muted, textAlign: 'center', marginTop: 40 },
  card: { backgroundColor: ui.panel, borderColor: ui.line, borderWidth: 1, borderRadius: 12, marginHorizontal: 12, marginBottom: 12, padding: 12, gap: 8 },
  title: { color: ui.ink, fontSize: 18, fontWeight: '700' },
  sub: { color: ui.muted, fontSize: 13 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  tag: { fontSize: 11, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  option: { borderWidth: 1, borderColor: ui.line, borderRadius: 10, overflow: 'hidden', backgroundColor: ui.panel2 },
  bar: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: ui.lime, opacity: 0.3 },
  optionRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, paddingVertical: 12, paddingHorizontal: 12 },
  optionText: { color: ui.ink, fontSize: 15, flexShrink: 1 },
  optionPct: { color: ui.ink, fontWeight: '700' },
  chip: { borderWidth: 1, borderColor: ui.line, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: ui.panel },
  chipOn: { backgroundColor: ui.lime, borderColor: ui.lime },
  chipText: { color: ui.ink, fontWeight: '600', fontSize: 13 },
  chipTextOn: { color: ui.onLime },
  btn: { backgroundColor: ui.blue, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16 },
  btnText: { color: ui.onAccent, fontWeight: '700' },
  btnGhost: { borderWidth: 1, borderColor: ui.line, borderRadius: 8, paddingVertical: 9, paddingHorizontal: 14 },
  btnGhostText: { color: ui.ink, fontWeight: '600' },
  fab: { position: 'absolute', right: 16, bottom: 20, backgroundColor: ui.blue, borderRadius: 24, paddingVertical: 13, paddingHorizontal: 20 },
  fabText: { color: ui.onAccent, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', color: ui.muted, marginTop: 12, marginBottom: 4 },
  input: { backgroundColor: ui.panel, color: ui.ink, borderWidth: 1, borderColor: ui.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
});
