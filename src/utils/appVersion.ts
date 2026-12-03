import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';

/**
 * Version shown to users. EAS numbers the native builds; the web build gets
 * its own number from scripts/build-web.js, which stamps it into index.html.
 */
export const getAppVersion = (): string =>
  Platform.OS === 'web'
    ? (globalThis as any).__ICAMPUS_WEB_VERSION__ || 'web (development)'
    : DeviceInfo.getReadableVersion();
