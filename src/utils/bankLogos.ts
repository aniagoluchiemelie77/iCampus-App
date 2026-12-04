import { ImageSourcePropType } from 'react-native';
import { BANK_LOGO_FILES } from '../constants/bankLogoFiles';

/**
 * Reduces a bank's name to a key that is the same however it is written:
 * "GOOD SHEPHERD MICROFINANCE BANK LTD" and "Good Shepherd MFB" both give
 * "goodshepherdmfb". The type of institution stays in the key, because
 * "Unity Bank" and "Unity Microfinance Bank" are different companies.
 */
export const bankKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/mi(cro|rco) ?finan(ce|ace)/g, 'mfb')
    .replace(/payment service bank/g, 'psb')
    .replace(/mortage/g, 'mortgage')
    .replace(/\b(bank|plc|ltd|limited|company|nigeria|of|for|the)\b/g, '')
    .replace(/ /g, '');

// Banks whose everyday name differs from the one their logo is filed under.
const ALIASES: Record<string, string> = {
  '9psb': '9mobile9psb',
  abumfb: 'ahmadubellouniversitymfb',
  coronation: 'coronationmerchant',
  fairmoney: 'fairmoneymfb',
  fcmb: 'firstcitymonument',
  firstbank: 'first',
  fsdh: 'fsdhmerchant',
  gt: 'guarantytrust',
  gtb: 'guarantytrust',
  gtbank: 'guarantytrust',
  kudamfb: 'kuda',
  momopsb: 'mtnmomopsb',
  moniepoint: 'moniepointmfb',
  novamerchant: 'nova',
  opay: 'opaydigitalservices',
  paycom: 'opaydigitalservices',
  smartcashpsb: 'airtelsmartcashpsb',
  sparkle: 'sparklemfb',
  titantrust: 'titan',
  uba: 'unitedafrica',
  vfd: 'vfdmfb',
};

/** Logo for a Nigerian bank, or undefined when there isn't one. */
export const getBankLogo = (name: string): ImageSourcePropType | undefined => {
  const key = bankKey(name);
  return BANK_LOGO_FILES[ALIASES[key] ?? key];
};
