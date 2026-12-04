/// <reference lib="dom" />
/**
 * Browser version of react-native-device-info (the parts the app uses).
 * Linked Devices needs a stable ID and a readable name for each browser;
 * the generic stub gave every browser a blank one.
 */
import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'icampus-device-id';
let deviceId = '';

/** Random ID kept in this browser (it survives logging out). */
export const getUniqueId = async (): Promise<string> => {
  if (deviceId) return deviceId;
  try {
    deviceId = localStorage.getItem(STORAGE_KEY) || '';
    if (!deviceId) {
      deviceId = `web-${uuidv4()}`;
      localStorage.setItem(STORAGE_KEY, deviceId);
    }
  } catch {
    // Storage blocked: the ID lasts until the page is reloaded.
    deviceId = deviceId || `web-${uuidv4()}`;
  }
  return deviceId;
};

// First match wins: Edge, Opera and Samsung Internet also say "Chrome", and
// everything says "Safari". CriOS/FxiOS/EdgiOS are the iOS versions.
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|OPiOS\/|OPT\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPod/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'ChromeOS'],
  [/Macintosh/, 'Mac'],
  [/Linux/, 'Linux'],
];
const match = (list: [RegExp, string][], fallback: string) =>
  list.find(([pattern]) => pattern.test(navigator.userAgent))?.[1] || fallback;

// Screens show `${brand} ${model}`, which reads "Chrome on Windows".
export const getBrand = () => match(BROWSERS, 'Browser');
export const getModel = () => {
  const system = match(SYSTEMS, 'web');
  // iPads identify as Macs, but no Mac has a touch screen.
  return `on ${system === 'Mac' && navigator.maxTouchPoints > 1 ? 'iPad' : system}`;
};

export default { getUniqueId, getBrand, getModel };
