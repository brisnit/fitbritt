import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { useFonts } from 'expo-font';
import { Redirect, Stack, useRouter, usePathname, type ErrorBoundaryProps, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BrandMark } from '../components/brand';
import { DialogHost } from '../components/dialogHost';
import { StatusBarStrip } from '../components/statusBarStrip';
import { Button, Txt } from '../components/ui';
import { UpdateBanner } from '../components/update';
import { handleResponse, onNotificationResponse } from '../services/notifications';
import { prune } from '../services/downloads';
import { onOpenUrl, reloadApp, started, WEB } from '../services/platform';
import { AppProvider, confirm, useApp } from '../state/app';
import { CloudProvider } from '../state/cloud';
import * as sel from '../state/selectors';
import { space, useTheme } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [loaded, error] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  const [late, setLate] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLate(true), 3000); return () => clearTimeout(t); }, []);
  const ready = loaded || !!error || late; // If a font fails or drags, the system font is better than a blank screen.
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => undefined); }, [ready]);
  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider loading={<Loading />} failed={(message, retry, erase) => <Failed message={message} retry={retry} erase={erase} />}>
          <CloudProvider><Navigator /></CloudProvider>
        </AppProvider>
        {WEB && <DialogHost />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Takes over when a screen crashes, instead of leaving it blank. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { c } = useTheme();
  useEffect(started, []);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: space.xl, gap: space.m }}>
      <BrandMark size={48} />
      <Txt v="display">Something went wrong</Txt>
      <Txt color="muted">That’s on FitBritt, not you. Everything you’ve saved is still here.</Txt>
      <Txt v="small" color="muted">{error.message}</Txt>
      <Button title="Try again" onPress={() => { void retry(); }} />
      {WEB && <Button kind="secondary" title="Restart FitBritt" onPress={reloadApp} />}
    </View>
  );
}

/** Matches the splash screen, so launch is one steady picture. */
function Loading() {
  const { c } = useTheme();
  return <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}><Image source={require('../../assets/images/splash.png')} style={{ width: 260, height: 260 }} accessibilityLabel="FitBritt. Bit by bit." /></View>;
}

function Failed({ message, retry, erase }: { message: string; retry: () => void; erase: () => void }) {
  const { c } = useTheme();
  useEffect(started, []);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: space.xl, gap: space.m }}>
      <BrandMark size={48} />
      <Txt v="display">Your data didn’t open</Txt>
      <Txt color="muted">Nothing has been deleted. Try again first. If it keeps happening, you can start fresh and restore from a backup file.</Txt>
      <Txt v="small" color="muted">{message}</Txt>
      <Button title="Try again" onPress={retry} />
      {WEB && <Button title="Restart FitBritt" kind="secondary" onPress={reloadApp} />}
      <Button title="Erase and start fresh" kind="secondary" onPress={async () => {
        if (await confirm('Erase everything on this phone?', 'This deletes all FitBritt data and photos. It can’t be undone.', 'Erase everything', true)) erase();
      }} />
    </View>
  );
}

const SHEETS = ['check-in', 'log-weight', 'log-visit', 'log-food', 'what-to-eat', 'rough-day', 'move-workout', 'reminder', 'modify', 'range', 'downloads', 'exercise-history', 'strength-for-life', 'rhythm-day', 'log-activity', 'sign-in', 'backup-setup'];
/** Reachable before onboarding, so a new device can sign in and bring its data down. */
const OPEN = ['/onboarding', '/install', '/sign-in', '/account', '/backup-setup'];

function Navigator() {
  const { c, mode } = useTheme();
  const { s, store, actions, attempt } = useApp();
  const router = useRouter();
  const path = usePathname();
  const onboarded = !!sel.profile(s).onboardedAt;

  useEffect(() => {
    if (!onboarded) return;
    return onNotificationResponse((r) => {
      void attempt(async () => {
        const url = await handleResponse(r, store, actions);
        if (url) router.navigate(url as Href);
      });
    });
  }, [onboarded, store, actions, router, attempt]);

  useEffect(started, []);
  useEffect(() => { void prune().catch(() => undefined); }, []);
  useEffect(() => onOpenUrl((url) => router.navigate(url as Href)), [router]);

  // A day never starts blank: if nothing is planned for today, line up three meals.
  const today = actions.todayKey();
  useEffect(() => {
    if (onboarded && !store.snapshot.plans.some((p) => p.date === today)) actions.planMeals(today, 1).catch(() => undefined);
  }, [onboarded, today, store, actions]);

  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="session" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="stop-workout" options={{ presentation: 'fullScreenModal' }} />
        {SHEETS.map((name) => <Stack.Screen key={name} name={name} options={{ presentation: 'modal' }} />)}
      </Stack>
      {WEB && mode === 'light' && <StatusBarStrip />}
      {WEB && onboarded && <UpdateBanner />}
      {!onboarded && !OPEN.includes(path) && <Redirect href="/onboarding" />}
    </>
  );
}
