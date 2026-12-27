/**
 * Payment sheet: auto-opens Flutterwave's hosted checkout inside the same
 * modal once the server creates an intent, only reports success after the
 * server verifies the payment, and never treats a cancel as paid.
 * Currency conversion: a code-based conversion (NGN -> GHS) actually converts.
 */
import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text, TouchableOpacity } from 'react-native';

const mockEnv = { FLUTTERWAVE_PUBLIC_KEY: 'FLWPUBK_TEST' };
jest.mock('../src/config/payments', () => ({ getFlutterwavePublicKey: () => mockEnv.FLUTTERWAVE_PUBLIC_KEY }));
jest.mock('react-native-vector-icons/MaterialIcons', () => 'Icon');
jest.mock('react-native-toast-message', () => ({ show: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../src/context/ThemeContext', () => ({
  useTheme: () => ({ colors: new Proxy({}, { get: () => '#888888' }) }),
}));
jest.mock('../src/assets/components/AppUIComponents', () => {
  const { Text: T, TouchableOpacity: B } = require('react-native');
  return {
    CustomButton: (p: any) => (
      <B onPress={p.onPress} testID={p.title}>
        <T>{p.title}</T>
      </B>
    ),
  };
});
// Captures props handed to the checkout WebView so tests can simulate redirects/errors.
let mockWebViewProps: any = null;
jest.mock('react-native-webview', () => {
  const { View: V } = require('react-native');
  return {
    WebView: (p: any) => {
      mockWebViewProps = p;
      return <V testID="flw-webview" />;
    },
  };
});
const mockCreate = jest.fn();
const mockConfirm = jest.fn();
jest.mock('../src/api/localPostApis', () => ({
  createPaymentIntentAPI: (...a: any[]) => mockCreate(...a),
  confirmPaymentAPI: (...a: any[]) => mockConfirm(...a),
}));
const mockStorage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (k: string) => mockStorage[k] ?? null,
  setItem: async (k: string, v: string) => {
    mockStorage[k] = v;
  },
}));
jest.mock('@react-navigation/native', () => ({
  CommonActions: { reset: jest.fn() },
  useNavigation: () => ({ navigate: jest.fn(), reset: jest.fn() }),
}));
jest.mock('../src/utils/UserTransactionsHelpers', () => ({
  symbolForCurrency: (currency: string) =>
    ({ NGN: '₦', GHS: 'GH₵', USD: '$' } as any)[currency] || currency,
  currencyMap: {
    Nigeria: { code: 'NGN', symbol: '₦' },
    Ghana: { code: 'GHS', symbol: 'GH₵' },
  },
  fetchRateByCurrency: async (currency: string) => ({
    rate: currency === 'GHS' ? 15 : currency === 'NGN' ? 1500 : 1,
  }),
}));
jest.mock('axios', () => ({
  get: async () => ({ data: { conversion_rates: { USD: 1, NGN: 1500, GHS: 15 } } }),
}));
jest.mock('crypto-js', () => ({}));

const { FlutterwavePaySheet } = require('../src/components/FlutterwavePaySheet');
const { useConvertedCurrency } = require('../src/hooks/useCurrencyConverter');

const flush = () => new Promise(r => setTimeout(r, 0));
const intent = {
  success: true,
  txRef: 'ICP-CHK-1',
  amount: 2250,
  currency: 'NGN',
  title: 'Purchase of 1 item(s)',
  checkoutUrl: 'https://checkout.flutterwave.com/v3/hosted/pay/abc123',
  customer: { email: 'a@b.c', name: 'A' },
};
const texts = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAllByType(Text).map(t => [].concat(t.props.children).join(''));

const mountSheet = (onPaid = jest.fn()) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    tree = ReactTestRenderer.create(
      <FlutterwavePaySheet
        visible
        onClose={jest.fn()}
        request={{ purpose: 'checkout', items: [] }}
        title="Complete your order"
        onPaid={onPaid}
      />,
    );
  });
  return { tree, onPaid };
};

beforeEach(() => {
  mockCreate.mockReset();
  mockConfirm.mockReset();
  mockWebViewProps = null;
  mockEnv.FLUTTERWAVE_PUBLIC_KEY = 'FLWPUBK_TEST';
  (globalThis as any).fetch = jest.fn();
});

it('auto-opens the server-generated Flutterwave checkout URL in a single modal', async () => {
  mockCreate.mockResolvedValue(intent);
  const { tree } = mountSheet();
  await act(async () => { await flush(); });
  expect(mockCreate).toHaveBeenCalledWith({ purpose: 'checkout', items: [] });
  expect(mockWebViewProps).not.toBeNull();
  expect(mockWebViewProps.source).toEqual({ uri: intent.checkoutUrl });
  expect(mockWebViewProps.domStorageEnabled).toBe(true);
  expect(mockWebViewProps.javaScriptEnabled).toBe(true);
  expect(mockWebViewProps.setSupportMultipleWindows).toBe(false);
  expect(texts(tree)).toContain('₦2,250.00');
});

it('falls back to Flutterwave client init when an older backend omits checkoutUrl', async () => {
  const { checkoutUrl: _omit, ...legacyIntent } = intent;
  mockCreate.mockResolvedValue(legacyIntent);
  ((globalThis as any).fetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({
      status: 'success',
      data: { link: 'https://checkout.flutterwave.com/v3/hosted/pay/legacy' },
    }),
  });
  mountSheet();
  await act(async () => { await flush(); });
  expect((globalThis as any).fetch).toHaveBeenCalledWith(
    'https://api.flutterwave.com/v3/sdkcheckout/payments',
    expect.objectContaining({ method: 'POST' }),
  );
  expect(mockWebViewProps.source).toEqual({
    uri: 'https://checkout.flutterwave.com/v3/hosted/pay/legacy',
  });
});

it('reports success only after the server confirms', async () => {
  mockCreate.mockResolvedValue(intent);
  mockConfirm.mockResolvedValue({ success: true, purpose: 'checkout', orders: [{ orderId: 'ORD-1' }] });
  const { onPaid } = mountSheet();
  await act(async () => { await flush(); });
  await act(async () => {
    const allowLoad = mockWebViewProps.onShouldStartLoadWithRequest({
      url: 'https://flutterwave.com/rn-redirect?status=successful&transaction_id=9001&tx_ref=ICP-CHK-1',
    });
    expect(allowLoad).toBe(false);
    await flush();
  });
  expect(mockConfirm).toHaveBeenCalledWith('ICP-CHK-1', '9001');
  expect(onPaid).toHaveBeenCalledWith(expect.objectContaining({ orders: [{ orderId: 'ORD-1' }] }));
});

it('handles duplicate redirect callbacks from onShouldStartLoadWithRequest and onNavigationStateChange once', async () => {
  mockCreate.mockResolvedValue(intent);
  mockConfirm.mockResolvedValue({ success: true, purpose: 'checkout', orders: [] });
  mountSheet();
  await act(async () => { await flush(); });
  const url = 'https://flutterwave.com/rn-redirect?status=successful&transaction_id=9005&tx_ref=ICP-CHK-1';
  await act(async () => {
    mockWebViewProps.onShouldStartLoadWithRequest({ url });
    mockWebViewProps.onNavigationStateChange({ url });
    await flush();
  });
  expect(mockConfirm).toHaveBeenCalledTimes(1);
});

it('a cancelled checkout gets a fresh reference and does not re-open in a loop', async () => {
  mockCreate.mockResolvedValueOnce(intent).mockResolvedValueOnce({ ...intent, txRef: 'ICP-CHK-2' });
  const { tree, onPaid } = mountSheet();
  await act(async () => { await flush(); });
  expect(mockWebViewProps).not.toBeNull();
  mockWebViewProps = null;
  await act(async () => {
    const closeBtn = tree.root.findByProps({ accessibilityLabel: 'Cancel payment' });
    closeBtn.props.onPress();
    await flush();
  });
  expect(mockConfirm).not.toHaveBeenCalled();
  expect(onPaid).not.toHaveBeenCalled();
  expect(mockCreate).toHaveBeenCalledTimes(2);
  expect(mockWebViewProps).toBeNull();
  expect(texts(tree)).toContain('Pay ₦2,250.00');
});

it('shows the server refusal instead of succeeding', async () => {
  mockCreate.mockResolvedValue(intent);
  mockConfirm.mockResolvedValue({ success: false, status: 409, message: 'Sold out. Your payment is being refunded.' });
  const { tree, onPaid } = mountSheet();
  await act(async () => { await flush(); });
  await act(async () => {
    mockWebViewProps.onShouldStartLoadWithRequest({
      url: 'https://flutterwave.com/rn-redirect?status=successful&transaction_id=9002&tx_ref=ICP-CHK-1',
    });
    await flush();
  });
  expect(onPaid).not.toHaveBeenCalled();
  expect(texts(tree)).toContain('Sold out. Your payment is being refunded.');
});

it('does not confirm a successful redirect whose reference mismatches the intent', async () => {
  mockCreate.mockResolvedValue(intent);
  const { tree, onPaid } = mountSheet();
  await act(async () => { await flush(); });
  await act(async () => {
    mockWebViewProps.onShouldStartLoadWithRequest({
      url: 'https://flutterwave.com/rn-redirect?status=successful&transaction_id=9003&tx_ref=ICP-CHK-OTHER',
    });
    await flush();
  });
  expect(mockConfirm).not.toHaveBeenCalled();
  expect(onPaid).not.toHaveBeenCalled();
  expect(texts(tree).join(' ')).toMatch(/reference did not match/);
});

it('shows an error with retry when the backend omits checkoutUrl and public key is missing', async () => {
  mockEnv.FLUTTERWAVE_PUBLIC_KEY = '';
  const { checkoutUrl: _omit, ...legacyIntent } = intent;
  mockCreate.mockResolvedValue(legacyIntent);
  const { tree } = mountSheet();
  await act(async () => { await flush(); });
  expect(texts(tree).join(' ')).toMatch(/aren't set up yet/);
  expect(texts(tree)).toContain('Try again');
});

it('converts between currency codes (NGN -> GHS)', async () => {
  let value: number | undefined;
  const Probe = () => {
    value = useConvertedCurrency(3000, 'NGN', 'Ghana').convertedValue;
    return null;
  };
  await act(async () => {
    ReactTestRenderer.create(<Probe />);
    await flush();
    await flush();
  });
  expect(value).toBe(30);
});

// Keep TouchableOpacity referenced for the mocked button.
void TouchableOpacity;
