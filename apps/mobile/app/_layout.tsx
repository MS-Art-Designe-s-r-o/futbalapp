import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { ui } from '@/theme';
import { applyUpdatesOnLaunch } from '@/updates';
import { isHolidayKey } from '@fkknv/shared';
import { SEASON_HEADER_BORDER, SEASON_ICON, ChristmasGreeting, HolidayGreeting, SeasonOverlay, holidayHeaderBg, useSeason } from '@/seasonal';

export default function RootLayout() {
  const router = useRouter();
  const season = useSeason();
  const mark = season ? `${SEASON_ICON[season]} ` : '';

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
    else if (data?.type === 'lost-found') router.push('/lost-found');
    else if (data?.type === 'poll') router.push('/polls');
    else if (data?.type === 'news') router.push(data.newsId ? `/news/${data.newsId}` : '/news');
  }, [lastResponse, router]);

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          // sezónne orámovanie hlavičky
          headerStyle: { backgroundColor: season === 'CHRISTMAS' ? '#3a0d12' : season === 'NEWYEAR' ? '#1a1038' : season === 'NEWYEARDAY' ? '#06233a' : (holidayHeaderBg(season) ?? ui.bar), ...(season ? { borderBottomColor: SEASON_HEADER_BORDER[season], borderBottomWidth: 1 } : {}) },
          headerTintColor: ui.ink,
          headerTitleStyle: { fontWeight: '800' },
          contentStyle: { backgroundColor: ui.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: `${mark}FK KNV` }} />
        <Stack.Screen name="dashboard" options={{ title: `${mark}Prehľad` }} />
        <Stack.Screen name="event/new" options={{ title: 'Nová udalosť' }} />
        <Stack.Screen name="event/[id]/attendance" options={{ title: 'Dochádzka' }} />
        <Stack.Screen name="statistics" options={{ title: 'Štatistiky' }} />
        <Stack.Screen name="previerky/index" options={{ title: 'Testovanie' }} />
        <Stack.Screen name="previerky/nova" options={{ title: 'Nové testovanie' }} />
        <Stack.Screen name="tasks/index" options={{ title: 'Úlohy' }} />
        <Stack.Screen name="lost-found/index" options={{ title: 'Straty a nálezy' }} />
        <Stack.Screen name="polls/index" options={{ title: 'Ankety' }} />
        <Stack.Screen name="match/[id]/index" options={{ title: 'Zápas' }} />
        <Stack.Screen name="match/[id]/nomination" options={{ title: 'Nominácia' }} />
        <Stack.Screen name="tournament/[id]" options={{ title: 'Turnaj' }} />
        <Stack.Screen name="matches/played" options={{ title: 'Odohrané zápasy' }} />
        <Stack.Screen name="chat/index" options={{ title: 'Kanály' }} />
        <Stack.Screen name="news/index" options={{ title: 'Novinky' }} />
        <Stack.Screen name="news/[id]" options={{ title: 'Novinka' }} />
        <Stack.Screen name="chat/[id]" options={{ title: 'Chat' }} />
      </Stack>
      {season && <SeasonOverlay season={season} />}
      {season && isHolidayKey(season) && <HolidayGreeting holiday={season} />}
      {(season === 'CHRISTMAS' || season === 'NEWYEAR' || season === 'NEWYEARDAY') && <ChristmasGreeting season={season} />}
    </View>
  );
}
