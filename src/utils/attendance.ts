import { Alert, Linking, Platform } from 'react-native';
import CryptoJS from 'crypto-js';
import BleManager from 'react-native-ble-manager';
import {
  PERMISSIONS,
  RESULTS,
  openSettings,
  requestMultiple,
  Permission,
} from 'react-native-permissions';
import Toast from 'react-native-toast-message';
import { Lecture } from '../types/firebase';
import { openLecturerAttendance } from './lectureAttendance';
export { openLecturerAttendance } from './lectureAttendance';

// ---------------------------------------------------------------------------
// Beacon naming
// ---------------------------------------------------------------------------
// The lecturer's phone advertises its Bluetooth name next to the 128-bit
// iCampus service UUID, and the whole advert must fit in 31 bytes. That leaves
// at most 8 bytes for the name ("iCampus-<lectureId>" made Android reject the
// advert), so the beacon is "iC" + a 5-character code derived from the id.
const djb2 = (value: string) => {
  let hash = 5381;
  for (let i = 0; i < value.length; i++) {
    hash = ((hash << 5) + hash + value.charCodeAt(i)) >>> 0;
  }
  return hash;
};

export const beaconNameFor = (lectureId: string) =>
  `iC${djb2(String(lectureId)).toString(36).toUpperCase().padStart(5, '0').slice(-5)}`;

/** True when a discovered device name is this lecture's beacon. */
export const isLectureBeacon = (deviceName: string | undefined | null, lectureId: string) => {
  if (!deviceName) return false;
  const name = deviceName.trim();
  // Current short beacon, or the old long "iCampus-<id>" name.
  return name === beaconNameFor(lectureId) || name === `iCampus-${lectureId}`;
};

// ---------------------------------------------------------------------------
// Rotating beacon (TOTP-style)
// ---------------------------------------------------------------------------
// When the server gives the lecturer's phone a per-session secret, the beacon
// name becomes "iC" + a 6-character code that changes every 30 seconds.
// Students send the codes they heard and the server recomputes them, so a
// recorded broadcast replayed outside the hall stops working within minutes.
// Must match utils/attendanceSecurity.js on the backend (shared test vector:
// secret "a1b2c3d4e5f60718293a4b5c6d7e8f90", lecture "lecture-123",
// window 60000000 -> "YJPDCZ").
export interface BeaconConfig {
  lectureId: string;
  secret: string;
  windowSeconds: number;
  /** Server clock minus this phone's clock, in ms. */
  clockOffsetMs: number;
}

export const rotatingBeaconCode = (secret: string, lectureId: string, window: number) => {
  const hex = CryptoJS.HmacSHA256(`${lectureId}:${window}`, secret).toString(CryptoJS.enc.Hex);
  return parseInt(hex.slice(0, 8), 16).toString(36).toUpperCase().padStart(6, '0').slice(-6);
};

export const currentBeaconWindow = (config: BeaconConfig, nowMs = Date.now()) =>
  Math.floor((nowMs + config.clockOffsetMs) / 1000 / config.windowSeconds);

export const rotatingBeaconName = (config: BeaconConfig, nowMs = Date.now()) =>
  `iC${rotatingBeaconCode(config.secret, String(config.lectureId), currentBeaconWindow(config, nowMs))}`;

/** Milliseconds until the code changes (for scheduling the next rotation). */
export const msUntilNextBeaconWindow = (config: BeaconConfig, nowMs = Date.now()) => {
  const windowMs = config.windowSeconds * 1000;
  const serverNow = nowMs + config.clockOffsetMs;
  return windowMs - (serverNow % windowMs);
};

/** "iC" + 6 characters: a rotating beacon (any lecture; the server decides). */
export const isRotatingBeaconName = (deviceName: string | undefined | null) =>
  !!deviceName && /^iC[0-9A-Z]{5,6}$/.test(deviceName.trim());

/**
 * Bluetooth attendance needs the mobile app: browsers can't advertise BLE, and
 * the BLE/biometric/camera packages are no-op stubs in the web build.
 */
export const BLE_ATTENDANCE_SUPPORTED = Platform.OS !== 'web';

const showWebUnsupported = () =>
  Toast.show({
    type: 'info',
    text1: 'Use the iCampus mobile app',
    text2: 'Bluetooth attendance isn’t available in the browser.',
  });

// ---------------------------------------------------------------------------
// Permissions + Bluetooth state
// ---------------------------------------------------------------------------
const permissionsFor = (mode: 'advertise' | 'scan'): Permission[] => {
  if (Platform.OS === 'ios') return [PERMISSIONS.IOS.BLUETOOTH];
  if (Number(Platform.Version) >= 31) {
    return mode === 'advertise'
      ? [PERMISSIONS.ANDROID.BLUETOOTH_ADVERTISE, PERMISSIONS.ANDROID.BLUETOOTH_CONNECT]
      : [PERMISSIONS.ANDROID.BLUETOOTH_SCAN, PERMISSIONS.ANDROID.BLUETOOTH_CONNECT];
  }
  // Android 11 and below: BLE scanning is gated behind location.
  return [PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION];
};

/** Asks for what attendance needs; explains and offers Settings if blocked. */
export const ensureBluetoothPermissions = async (mode: 'advertise' | 'scan') => {
  // On web the permission stub "grants" everything and Alert is a no-op, so
  // the flow used to stall silently.
  if (!BLE_ATTENDANCE_SUPPORTED) {
    showWebUnsupported();
    return false;
  }
  const statuses = await requestMultiple(permissionsFor(mode));
  const values = Object.values(statuses);
  if (values.every(s => s === RESULTS.GRANTED || s === RESULTS.LIMITED)) return true;

  const blocked = values.some(s => s === RESULTS.BLOCKED);
  Alert.alert(
    'Bluetooth permission needed',
    mode === 'advertise'
      ? 'iCampus needs Bluetooth access to broadcast your class signal so students in the room can mark attendance.'
      : 'iCampus needs Bluetooth access to find your lecturer’s signal and confirm you are in the room.',
    blocked
      ? [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => openSettings().catch(() => {}) },
        ]
      : [{ text: 'OK' }],
  );
  return false;
};

let bleStarted = false;
export const startBleManager = async () => {
  if (bleStarted) return;
  await BleManager.start({ showAlert: false });
  bleStarted = true;
};

/** Makes sure Bluetooth is on, prompting the user to turn it on if not. */
export const ensureBluetoothOn = async (purpose: string) => {
  if (!BLE_ATTENDANCE_SUPPORTED) {
    showWebUnsupported();
    return false;
  }
  await startBleManager();
  const state = await BleManager.checkState().catch(() => 'unknown');
  if (state === 'on') return true;

  if (Platform.OS === 'android') {
    try {
      // System "Turn on Bluetooth?" dialog.
      await BleManager.enableBluetooth();
      return true;
    } catch {
      // Declined: fall through to the explanation below.
    }
  }
  Alert.alert('Turn on Bluetooth', `Bluetooth is off. ${purpose}`, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Open Settings',
      onPress: () => {
        if (Platform.OS === 'android') {
          Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => {});
        } else {
          Linking.openURL('App-Prefs:Bluetooth').catch(() => openSettings());
        }
      },
    },
  ]);
  return false;
};

// ---------------------------------------------------------------------------
// Entry points (schedule, Classroom tab, ongoing-lecture modal, push)
// ---------------------------------------------------------------------------
/** Student: opens the scanner for a lecture. */
export const openStudentAttendance = (navigation: any, lecture: Lecture) => {
  navigation.navigate('StudentAttendanceScanner', { lecture });
};
