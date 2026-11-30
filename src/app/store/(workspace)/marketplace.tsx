import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Linking, Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { WebView } from 'react-native-webview';
import { EmptyState, Icon, Text, palette } from '../../../components/ui';
import { SUPPORT } from '../../../lib/marketplace/constants';

/** The KraftNex marketplace home page, shown inside the app so the seller never leaves it for a browser. */
export default function MarketplaceScreen() {
  // `object`: the library's default type argument (undefined) would reject every prop on a typed ref.
  const web = useRef<WebView<object>>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = SUPPORT.siteUrl ? `${SUPPORT.siteUrl}/marketplace` : '';

  // Back walks through the website's own pages first, then returns to the More screen.
  const goBack = useCallback(() => {
    if (canGoBack && !failed) web.current?.goBack();
    else if (router.canGoBack()) router.back();
    else router.replace('/store/more' as never);
  }, [canGoBack, failed]);

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { goBack(); return true; });
    return () => subscription.remove();
  }, [goBack]));

  return <View style={s.screen}>
    <View style={s.bar}>
      <Pressable onPress={goBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Go back" style={s.back}><Icon name="chevronLeft" size={24} color={palette.ink} /></Pressable>
      <Text style={s.title} numberOfLines={1}>Marketplace</Text>
    </View>
    {!url ? <EmptyState icon="externalLink" title="Marketplace is not available" message="The marketplace website address has not been set up in this app." />
      : failed ? <EmptyState icon="externalLink" title="Could not load the marketplace" message="Check your internet connection and try again." actionLabel="Try again" onAction={() => setFailed(false)} />
        : <WebView ref={web} source={{ uri: url }} style={s.web}
          onNavigationStateChange={state => setCanGoBack(state.canGoBack)}
          // Every address is checked here: web pages stay in the app; phone, email, WhatsApp and similar links open their own app.
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={request => {
            if (/^(https?:|about:|blob:|data:)/i.test(request.url)) return true;
            void Linking.openURL(request.url).catch(() => undefined);
            return false;
          }}
          // Links that ask for a new window open in this same view.
          setSupportMultipleWindows={false}
          startInLoadingState
          renderLoading={() => <View style={s.loading}><ActivityIndicator color={palette.green} size="large" /></View>}
          onError={() => setFailed(true)} />}
  </View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: palette.line },
  back: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: palette.ink, fontSize: 16, fontWeight: '800' },
  web: { flex: 1 },
  loading: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
});
