import { bankKey, getBankLogo } from '../src/utils/bankLogos';

test.each([
  'Access Bank', 'GTBANK PLC', 'Guaranty Trust Bank', 'UBA', 'United Bank For Africa',
  'FIRST BANK PLC', 'FCMB', 'Zenith Bank', 'ECOBANK NIGERIA LIMITED', 'Kuda Microfinance Bank',
  'OPAY', 'PalmPay', 'Moniepoint Microfinance Bank', '9 Payment Service Bank',
  '9JAPAY MICROFINANCE BANK', 'ABU Microfinance Bank', 'Abbey Mortgage Bank',
  'Above Only Microfinance Bank', 'Hope PSB', 'PremiumTrust Bank', 'Safe Haven MFB',
])('%s has a logo', name => {
  expect(getBankLogo(name)).toBeDefined();
});

test('never borrows the logo of a similarly named institution', () => {
  expect(bankKey('Unity Bank')).not.toBe(bankKey('Unity Microfinance Bank'));
  expect(getBankLogo('Unity Microfinance Bank')).toBeUndefined();
  expect(getBankLogo('3Line Card Management Limited')).toBeUndefined();
  expect(getBankLogo('constructor')).toBeUndefined();
});
