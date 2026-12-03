import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StackScreenProps } from '@react-navigation/stack';
import { WebView } from 'react-native-webview';
import Toast from 'react-native-toast-message';
import { RootStackParamList } from '../../App';
import { PageHeader } from '../components/PageHeader';
import { useTheme } from '../context/ThemeContext';
import { intercomPage } from '../utils/intercom';

const PAGE_ORIGIN = 'https://useicampus.io';

/** Live support chat in the phone apps (browsers open it in the page itself). */
export const SupportChatScreen = ({
  route,
  navigation,
}: StackScreenProps<RootStackParamList, 'SupportChat'>) => {
  const { colors } = useTheme();
  const { session } = route.params;
  const [ready, setReady] = useState(false);
  const source = useMemo(
    () => ({ html: intercomPage(session), baseUrl: PAGE_ORIGIN }),
    [session],
  );

  const fail = useCallback(() => {
    Toast.show({
      type: 'error',
      text1: 'Live chat could not be opened',
      text2: 'Check your connection and try again.',
    });
    navigation.goBack();
  }, [navigation]);

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <PageHeader title="Support" showBackButton />
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <WebView
          source={source}
          originWhitelist={['*']}
          domStorageEnabled
          setSupportMultipleWindows={false}
          onMessage={({ nativeEvent }) => {
            if (nativeEvent.data === 'ready') setReady(true);
            if (nativeEvent.data === 'closed') navigation.goBack();
            if (nativeEvent.data === 'error') fail();
          }}
          onError={fail}
          // Links in the conversation open in the browser, not over the chat.
          onShouldStartLoadWithRequest={request => {
            const isChat =
              request.isTopFrame === false ||
              request.url.startsWith(PAGE_ORIGIN) ||
              request.url.startsWith('about:') ||
              request.url.startsWith('data:');
            if (!isChat) Linking.openURL(request.url).catch(() => {});
            return isChat;
          }}
        />
      </KeyboardAvoidingView>
      {!ready && (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
