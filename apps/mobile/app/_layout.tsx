import { useEffect, useRef } from 'react';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { ui } from '@/theme';
import { applyUpdatesOnLaunch } from '@/updates';

export default function RootLayout() {
  const router = useRouter();

  // pri štarte skontroluj a aplikuj OTA aktualizáciu (ak je dostupná)
  useEffect(() => {
    void applyUpdatesOnLaunch();
  }, []);

  // otvorenie príslušnej obrazovky po klepnutí na notifikáciu. useLastNotificationResponse
  // zachytí aj klepnutie, ktorým sa aplikácia spustila z úplne zatvoreného stavu (listener to nevidí).
  const lastResponse = Notifications.useLastNotificationResponse();
  const handledResponse = useRef<string | null>(null);
  useEffect(() => {
    if (!lastResponse) return;
    const key = `${lastResponse.notification.request.identifier}:${lastResponse.notification.date}`;
    if (handledResponse.current === key) return;
    handledResponse.current = key;
    const data = lastResponse.notification.request.content.data as { type?: string; channelId?: string; newsId?: string };
    if (data?.type === 'task') router.push('/tasks');
    else if (data?.type === 'chat' && data.channelId) router.push(`/chat/${data.channelId}`);
    else if (data?.type === 'news') router.push(data.newsId ? `/news/${data.newsId}` : '/news');
  }, [lastResponse, router]);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: ui.bar },
          headerTintColor: ui.ink,
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: ui.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'FK KNV' }} />
        <Stack.Screen name="dashboard" options={{ title: 'Prehľad' }} />
        <Stack.Screen name="event/new" options={{ title: 'Nová udalosť' }} />
        <Stack.Screen name="event/[id]/attendance" options={{ title: 'Dochádzka' }} />
        <Stack.Screen name="statistics" options={{ title: 'Štatistiky' }} />
        <Stack.Screen name="previerky/index" options={{ title: 'Testovanie' }} />
        <Stack.Screen name="previerky/nova" options={{ title: 'Nové testovanie' }} />
        <Stack.Screen name="tasks/index" options={{ title: 'Úlohy' }} />
        <Stack.Screen name="match/[id]/index" options={{ title: 'Zápas' }} />
        <Stack.Screen name="match/[id]/nomination" options={{ title: 'Nominácia' }} />
        <Stack.Screen name="tournament/[id]" options={{ title: 'Turnaj' }} />
        <Stack.Screen name="matches/played" options={{ title: 'Odohrané zápasy' }} />
        <Stack.Screen name="chat/index" options={{ title: 'Kanály' }} />
        <Stack.Screen name="news/index" options={{ title: 'Novinky' }} />
        <Stack.Screen name="news/[id]" options={{ title: 'Novinka' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
      </Stack>
    </>
  );
}
