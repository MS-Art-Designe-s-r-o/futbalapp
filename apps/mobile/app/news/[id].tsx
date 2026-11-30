import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { API_URL, api } from '@/api';
import { ui } from '@/theme';

interface NewsItem {
  id: string;
  title: string;
  coachesOnly?: boolean;
  body: string | null;
  videoUrl: string | null;
  hasVideo: boolean;
  publishedAt: string | null;
}

// Vstavaný prehrávač je k dispozícii len v builde, ktorý obsahuje natívny modul expo-video.
// Starší build (iba OTA aktualizácia) modul nemá — vtedy sa video otvorí tlačidlom v prehliadači.
type VideoLib = typeof import('expo-video');
let videoLib: VideoLib | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  videoLib = require('expo-video') as VideoLib;
} catch {
  videoLib = null;
}

const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
};

/** Prehrávač videa v aplikácii: po otvorení novinky sa video rovno spustí. */
function InlineVideo({ uri, lib }: { uri: string; lib: VideoLib }) {
  const player = lib.useVideoPlayer({ uri }, (p) => {
    p.loop = false;
    p.play();
  });
  return <lib.VideoView player={player} style={styles.video} nativeControls allowsFullscreen allowsPictureInPicture />;
}

/** Detail novinky: text a video. Otvára sa aj klepnutím na notifikáciu o novinke. */
export default function NewsDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [item, setItem] = useState<NewsItem | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        try {
          const res = await api<{ items: NewsItem[] }>('/app-news');
          const found = res.items.find((n) => n.id === id) ?? null;
          if (!alive) return;
          setItem(found);
          setState(found ? 'ready' : 'missing');
          // označí túto novinku ako videnú (značka „Nové“ na úvodnej obrazovke zmizne)
          if (found) await api(`/app-news/${found.id}/seen`, { method: 'POST' }).catch(() => undefined);
        } catch {
          if (alive) setState('error');
        }
      })();
      return () => {
        alive = false;
      };
    }, [id]),
  );

  if (state === 'loading') return <ActivityIndicator style={{ marginTop: 48 }} color={ui.lime} />;
  if (state !== 'ready' || !item) {
    return (
      <View style={styles.container}>
        <Text style={styles.empty}>
          {state === 'missing' ? 'Táto novinka už nie je k dispozícii.' : 'Novinku sa nepodarilo načítať. Skúste to znova.'}
        </Text>
      </View>
    );
  }

  const videoUri = item.hasVideo ? `${API_URL}/app-news/videos/${item.id}` : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {videoUri && videoLib ? <InlineVideo uri={videoUri} lib={videoLib} /> : null}
      {(videoUri && !videoLib) || (!videoUri && item.videoUrl) ? (
        <Pressable style={styles.playBtn} onPress={() => Linking.openURL(videoUri ?? item.videoUrl!)}>
          <Text style={styles.playText}>▶ Prehrať video</Text>
        </Pressable>
      ) : null}
      {item.hasVideo && item.videoUrl ? (
        <Pressable style={[styles.playBtn, styles.linkBtn]} onPress={() => Linking.openURL(item.videoUrl!)}>
          <Text style={styles.playText}>Otvoriť odkaz na video</Text>
        </Pressable>
      ) : null}
      {item.publishedAt ? <Text style={styles.date}>{fmtDate(item.publishedAt)}</Text> : null}
      {item.coachesOnly ? <Text style={{ color: ui.lime, fontWeight: '800', marginBottom: 4 }}>PRE TRÉNEROV</Text> : null}
      <Text style={styles.title}>{item.title}</Text>
      {item.body ? <Text style={styles.body}>{item.body}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ui.bg },
  empty: { color: ui.muted, textAlign: 'center', marginTop: 48, paddingHorizontal: 24 },
  video: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: 10, marginBottom: 14 },
  playBtn: { marginBottom: 14, backgroundColor: ui.lime, borderRadius: 8, paddingVertical: 14, alignItems: 'center' },
  linkBtn: { backgroundColor: ui.panel, borderWidth: 1, borderColor: ui.line },
  playText: { color: ui.onLime, fontWeight: '800', fontSize: 15 },
  date: { color: ui.muted, fontSize: 12, marginBottom: 4 },
  title: { color: ui.ink, fontSize: 22, fontWeight: '800', marginBottom: 8 },
  body: { color: ui.muted, fontSize: 16, lineHeight: 24 },
});
