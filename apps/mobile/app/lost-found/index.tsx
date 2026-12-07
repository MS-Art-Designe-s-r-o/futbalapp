import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Image, Modal, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api } from '@/api';
import { canManage, coachTeams, fetchMe, isStaff, type Me } from '@/auth';
import { ui } from '@/theme';
import { inputProps } from '@/inputStyle';
import { KeyboardAvoid } from '@/KeyboardAvoid';

interface Item {
  id: string;
  title: string;
  description: string | null;
  foundPlace: string | null;
  storedWith: string | null;
  photoDataUrl: string | null;
  status: 'FOUND' | 'CLAIMED' | 'PICKED_UP';
  team: { id: string; name: string } | null;
  createdAt: string;
  claimedByMe: boolean;
  claimsCount: number;
  canManage: boolean;
  claims: Array<{ name: string; note: string | null }>;
}
interface Team {
  id: string;
  name: string;
  isGoalkeeperGroup?: boolean;
}

// bez Intl (toLocale* s options padá na Android Hermes)
const fmt = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
};

export default function LostFoundScreen() {
  const [me, setMe] = useState<Me | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [filter, setFilter] = useState('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [claiming, setClaiming] = useState<Item | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await api<Item[]>('/lost-found'));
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

  const filterTeams = useMemo(() => {
    const m = new Map<string, string>();
    (items ?? []).forEach((i) => i.team && m.set(i.team.id, i.team.name));
    return [...m.entries()];
  }, [items]);
  const shown = (items ?? []).filter((i) => (filter === 'ALL' ? true : filter === 'OPEN' ? i.status !== 'PICKED_UP' : i.team?.id === filter));

  async function act(path: string, method: 'POST' | 'DELETE') {
    try {
      await api(path, { method });
      await load();
    } catch (e) {
      Alert.alert('Chyba', e instanceof Error ? e.message : 'Akcia zlyhala');
    }
  }
  function confirmDelete(i: Item) {
    Alert.alert('Zmazať nález', `Zmazať „${i.title}“?`, [
      { text: 'Zrušiť', style: 'cancel' },
      { text: 'Zmazať', style: 'destructive', onPress: () => void act(`/lost-found/${i.id}`, 'DELETE') },
    ]);
  }

  const chips: Array<[string, string]> = [['ALL', 'Všetko'], ...filterTeams, ['OPEN', 'Nevyzdvihnuté']];

  return (
    <View style={styles.container}>
      <View style={styles.chipRow}>
        {chips.map(([k, label]) => (
          <Pressable key={k} style={[styles.chip, filter === k && styles.chipOn]} onPress={() => setFilter(k)}>
            <Text style={[styles.chipText, filter === k && styles.chipTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <FlatList
        data={shown}
        keyExtractor={(i) => i.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={ui.muted} />}
        ListEmptyComponent={<Text style={styles.empty}>{items ? 'Zatiaľ tu nie sú žiadne veci.' : 'Načítavam…'}</Text>}
        contentContainerStyle={{ paddingBottom: 90 }}
        renderItem={({ item: i }) => {
          const done = i.status === 'PICKED_UP';
          return (
            <View style={[styles.card, done && { opacity: 0.5 }]}>
              {i.photoDataUrl ? <Image source={{ uri: i.photoDataUrl }} style={styles.photo} resizeMode="cover" /> : <View style={[styles.photo, styles.noPhoto]}><Text style={{ fontSize: 44 }}>🧺</Text></View>}
              <View style={{ padding: 12, gap: 6 }}>
                <Text style={styles.title}>{i.title}</Text>
                <View style={styles.tagRow}>
                  <Text style={[styles.tag, { backgroundColor: ui.lime, color: ui.onLime }]}>{i.team?.name ?? 'Celý klub'}</Text>
                  {done ? <Text style={[styles.tag, { backgroundColor: '#3a4650', color: '#fff' }]}>Vyzdvihnuté</Text>
                    : i.status === 'CLAIMED' ? <Text style={[styles.tag, { backgroundColor: ui.blue, color: '#fff' }]}>Prihlásené ({i.claimsCount})</Text>
                    : <Text style={[styles.tag, { backgroundColor: ui.warn, color: ui.onLime }]}>Nájdené</Text>}
                </View>
                {!!i.description && <Text style={styles.sub}>{i.description}</Text>}
                <Text style={styles.sub}>
                  {fmt(i.createdAt)}{i.foundPlace ? ` · ${i.foundPlace}` : ''}{i.storedWith ? ` · Uložené: ${i.storedWith}` : ''}
                </Text>
                {i.canManage && i.claims.map((c, k) => (
                  <Text key={k} style={styles.claim}>{c.name}{c.note ? `: ${c.note}` : ''}</Text>
                ))}
                <View style={styles.tagRow}>
                  {!done && !i.canManage && (
                    <Pressable style={[styles.btn, i.claimedByMe && { opacity: 0.5 }]} disabled={i.claimedByMe} onPress={() => setClaiming(i)}>
                      <Text style={styles.btnText}>{i.claimedByMe ? 'Prihlásené ✓' : 'Je to naše'}</Text>
                    </Pressable>
                  )}
                  {!done && i.canManage && (
                    <Pressable style={styles.btnGhost} onPress={() => void act(`/lost-found/${i.id}/picked-up`, 'POST')}>
                      <Text style={styles.btnGhostText}>Vyzdvihnuté</Text>
                    </Pressable>
                  )}
                  {i.canManage && (
                    <Pressable style={styles.btnGhost} onPress={() => confirmDelete(i)}>
                      <Text style={[styles.btnGhostText, { color: ui.red }]}>Zmazať</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          );
        }}
      />
      {manage && (
        <Pressable style={styles.fab} onPress={() => setAdding(true)}>
          <Text style={styles.fabText}>＋ Pridať nález</Text>
        </Pressable>
      )}
      {adding && <AddModal me={me} teams={teams} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); void load(); }} />}
      {claiming && <ClaimModal item={claiming} onClose={() => setClaiming(null)} onSaved={() => { setClaiming(null); void load(); }} />}
    </View>
  );
}

function ClaimModal({ item, onClose, onSaved }: { item: Item; onClose: () => void; onSaved: () => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try {
      await api(`/lost-found/${item.id}/claim`, { method: 'POST', body: JSON.stringify({ note: note.trim() || null }) });
      onSaved();
    } catch (e) {
      Alert.alert('Chyba', e instanceof Error ? e.message : 'Odoslanie zlyhalo');
      setBusy(false);
    }
  }
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoid style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Je to naše: {item.title}</Text>
          <Text style={styles.sub}>Tréner dostane upozornenie a ozve sa vám. Môžete pripísať, komu vec patrí.</Text>
          <TextInput {...inputProps} style={styles.input} value={note} onChangeText={setNote} placeholder="Poznámka (voliteľné)" maxLength={300} />
          <View style={styles.tagRow}>
            <Pressable style={styles.btnGhost} onPress={onClose}><Text style={styles.btnGhostText}>Zrušiť</Text></Pressable>
            <Pressable style={[styles.btn, busy && { opacity: 0.6 }]} disabled={busy} onPress={send}><Text style={styles.btnText}>{busy ? 'Odosielam…' : 'Odoslať'}</Text></Pressable>
          </View>
        </View>
      </KeyboardAvoid>
    </Modal>
  );
}

function AddModal({ me, teams, onClose, onSaved }: { me: Me | null; teams: Team[]; onClose: () => void; onSaved: () => void }) {
  const staff = isStaff(me);
  const own = new Set(coachTeams(me).map((t) => t.id));
  const available = teams.filter((t) => !t.isGoalkeeperGroup && (staff || own.has(t.id)));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [foundPlace, setFoundPlace] = useState('');
  const [storedWith, setStoredWith] = useState('');
  const [teamId, setTeamId] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!teamId && !staff && available[0]) setTeamId(available[0].id);
  }, [available, staff, teamId]);

  async function pick(camera: boolean) {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Povolenie', camera ? 'Povoľte prístup ku kamere.' : 'Povoľte prístup k fotkám.');
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.3, base64: true };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const a = res.canceled ? null : res.assets[0];
    if (!a?.base64) return;
    const url = `data:${a.mimeType ?? 'image/jpeg'};base64,${a.base64}`;
    if (url.length > 1_400_000) {
      Alert.alert('Fotka je príliš veľká', 'Odfoťte vec znova z menšieho rozlíšenia alebo vyberte inú fotku.');
      return;
    }
    setPhoto(url);
  }
  async function save() {
    setBusy(true);
    try {
      await api('/lost-found', { method: 'POST', body: JSON.stringify({ title, description, foundPlace, storedWith, teamId: teamId || null, photoDataUrl: photo }) });
      onSaved();
    } catch (e) {
      Alert.alert('Chyba', e instanceof Error ? e.message : 'Uloženie zlyhalo');
      setBusy(false);
    }
  }
  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoid style={[styles.container, { padding: 16 }]}>
        <Text style={styles.title}>Nový nález</Text>
        <Text style={styles.label}>Čo sa našlo</Text>
        <TextInput {...inputProps} style={styles.input} value={title} onChangeText={setTitle} placeholder="Modrá bunda" maxLength={120} />
        <View style={styles.tagRow}>
          <Pressable style={styles.btnGhost} onPress={() => void pick(true)}><Text style={styles.btnGhostText}>📷 Odfotiť</Text></Pressable>
          <Pressable style={styles.btnGhost} onPress={() => void pick(false)}><Text style={styles.btnGhostText}>🖼 Z galérie</Text></Pressable>
        </View>
        {photo && <Image source={{ uri: photo }} style={{ width: 120, height: 120, borderRadius: 8, marginTop: 8 }} />}
        <Text style={styles.label}>Popis (voliteľné)</Text>
        <TextInput {...inputProps} style={styles.input} value={description} onChangeText={setDescription} maxLength={1000} />
        <Text style={styles.label}>Kde a kedy sa našlo</Text>
        <TextInput {...inputProps} style={styles.input} value={foundPlace} onChangeText={setFoundPlace} placeholder="Tréning 9.12., Umelá tráva" maxLength={200} />
        <Text style={styles.label}>Pre družstvo (rodičia dostanú upozornenie)</Text>
        <View style={styles.tagRow}>
          {staff && (
            <Pressable style={[styles.chip, !teamId && styles.chipOn]} onPress={() => setTeamId('')}>
              <Text style={[styles.chipText, !teamId && styles.chipTextOn]}>Celý klub</Text>
            </Pressable>
          )}
          {available.map((t) => (
            <Pressable key={t.id} style={[styles.chip, teamId === t.id && styles.chipOn]} onPress={() => setTeamId(t.id)}>
              <Text style={[styles.chipText, teamId === t.id && styles.chipTextOn]}>{t.name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Kde je uložené / u koho</Text>
        <TextInput {...inputProps} style={styles.input} value={storedWith} onChangeText={setStoredWith} placeholder="U trénera Petra" maxLength={200} />
        <View style={[styles.tagRow, { marginTop: 16 }]}>
          <Pressable style={styles.btnGhost} onPress={onClose}><Text style={styles.btnGhostText}>Zrušiť</Text></Pressable>
          <Pressable style={[styles.btn, (busy || title.trim().length < 2) && { opacity: 0.5 }]} disabled={busy || title.trim().length < 2} onPress={save}>
            <Text style={styles.btnText}>{busy ? 'Ukladám…' : 'Pridať a upozorniť rodičov'}</Text>
          </Pressable>
        </View>
      </KeyboardAvoid>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ui.bg },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, padding: 12 },
  chip: { borderWidth: 1, borderColor: ui.line, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12, backgroundColor: ui.panel },
  chipOn: { backgroundColor: ui.lime, borderColor: ui.lime },
  chipText: { color: ui.ink, fontWeight: '600', fontSize: 13 },
  chipTextOn: { color: ui.onLime },
  empty: { color: ui.muted, textAlign: 'center', marginTop: 40 },
  card: { backgroundColor: ui.panel, borderColor: ui.line, borderWidth: 1, borderRadius: 12, marginHorizontal: 12, marginBottom: 12, overflow: 'hidden' },
  photo: { width: '100%', height: 170 },
  noPhoto: { alignItems: 'center', justifyContent: 'center', backgroundColor: ui.panel2 },
  title: { color: ui.ink, fontSize: 18, fontWeight: '700' },
  sub: { color: ui.muted, fontSize: 13 },
  claim: { color: ui.ok, fontSize: 13 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  tag: { fontSize: 11, fontWeight: '800', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  btn: { backgroundColor: ui.blue, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 16 },
  btnText: { color: ui.onAccent, fontWeight: '700' },
  btnGhost: { borderWidth: 1, borderColor: ui.line, borderRadius: 8, paddingVertical: 9, paddingHorizontal: 14 },
  btnGhostText: { color: ui.ink, fontWeight: '600' },
  fab: { position: 'absolute', right: 16, bottom: 20, backgroundColor: ui.blue, borderRadius: 24, paddingVertical: 13, paddingHorizontal: 20 },
  fabText: { color: ui.onAccent, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: '#000a', justifyContent: 'center', padding: 20 },
  sheet: { backgroundColor: ui.panel, borderRadius: 12, padding: 16, gap: 10, borderColor: ui.line, borderWidth: 1 },
  label: { fontSize: 13, fontWeight: '600', color: ui.muted, marginTop: 12, marginBottom: 4 },
  input: { backgroundColor: ui.panel, color: ui.ink, borderWidth: 1, borderColor: ui.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
});
