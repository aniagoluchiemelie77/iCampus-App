import { useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { fetchLiveChatSession } from '../api/localGetApis';
import { openIntercomOnWeb } from '../utils/intercom';

/**
 * Opens a live chat with the support team. Resolves to false when live chat
 * isn't available, so the caller can offer something else.
 */
export const useSupportChat = () => {
  const navigation = useNavigation<any>();
  const opening = useRef(false);

  return useCallback(async (): Promise<boolean> => {
    if (opening.current) return true;
    opening.current = true;
    try {
      const session = await fetchLiveChatSession();
      if (!session) return false;
      if (Platform.OS === 'web') await openIntercomOnWeb(session);
      else navigation.navigate('SupportChat', { session });
      return true;
    } catch {
      return false;
    } finally {
      opening.current = false;
    }
  }, [navigation]);
};

/** Where to send people when live chat is unavailable: the AI, which can open a ticket. */
export const SUPPORT_ASSISTANT_PARAMS = {
  contextType: 'support' as const,
  contextData: { title: 'Customer Support' },
  assistantTitle: 'Support AI',
  placeholder: 'Describe your issue...',
  initialMessage:
    'Hi there! I am your Support Assistant. How can I help you with your account today?',
};
