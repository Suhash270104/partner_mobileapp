import { useEffect } from 'react';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Alert, View } from 'react-native';
import type * as NotificationsTypes from 'expo-notifications';
import { isExpoGo } from '../lib/runtime';
import { partnerApi } from '../lib/partnerApi';
// Registers the background location task as soon as the app loads (Android can start it headless).
import '../lib/technicianBackgroundLocation';
import { fontAssets } from '../theme/typography';

// Keep the splash up until the app fonts are ready so no screen flashes in the system font.
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export { ErrorBoundary } from 'expo-router';

function usePartnerNotificationNavigation() {
  useEffect(() => {
    if (isExpoGo()) return;

    let active = true;
    let subscription: NotificationsTypes.EventSubscription | undefined;

    void import('expo-notifications').then((Notifications) => {
      if (!active) return;
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });

      // Accept / Decline buttons on a job-offer notification (the backend sends categoryId 'job_offer').
      // They open the app and answer the offer straight away, so the technician does not have to find it.
      void Notifications.setNotificationCategoryAsync('job_offer', [
        { identifier: 'accept', buttonTitle: 'Accept', options: { opensAppToForeground: true } },
        { identifier: 'reject', buttonTitle: 'Decline', options: { opensAppToForeground: true, isDestructive: true } },
      ]).catch(() => undefined);

      const answerOffer = async (bookingId: string, action: 'accept' | 'reject') => {
        try {
          await partnerApi.respondToTechnicianJob(bookingId, action);
          Alert.alert(action === 'accept' ? 'Job accepted' : 'Job declined', action === 'accept' ? 'It is now in your active jobs.' : 'Thanks, we will offer it to others.');
        } catch (error) {
          Alert.alert('Could not answer this job', error instanceof Error ? error.message : 'Please open My Jobs and try again.');
        }
      };

      const openOnboarding = (response: NotificationsTypes.NotificationResponse | null) => {
        const data = response?.notification.request.content.data;
        const action = response?.actionIdentifier;
        if ((action === 'accept' || action === 'reject') && data?.event === 'job_offered' && typeof data.bookingId === 'string') {
          void answerOffer(data.bookingId, action);
          router.push('/technician/dashboard' as never);
          void Notifications.clearLastNotificationResponse();
          return;
        }
        const screen = data?.screen;
        if (screen === 'technician-setup') {
          router.push('/technician/setup');
          void Notifications.clearLastNotificationResponse();
        } else if (typeof screen === 'string' && /^\/(technician|professional|realtor|store)\/[\w\-/()[\]?=&%.]*$/.test(screen)) {
          // Lead, proposal, message, job and approval alerts open the matching workspace screen.
          router.push(screen as never);
          void Notifications.clearLastNotificationResponse();
        }
      };

      openOnboarding(Notifications.getLastNotificationResponse());
      subscription = Notifications.addNotificationResponseReceivedListener(openOnboarding);
    }).catch(error => console.warn('Could not initialize partner notifications.', error));

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);
}

export default function RootLayout() {
  usePartnerNotificationNavigation();
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded, fontError]);
  if (!fontsLoaded && !fontError) return null;
  return (
    <View style={{ flex: 1, backgroundColor: '#f7faf8' }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />
    </View>
  );
}
