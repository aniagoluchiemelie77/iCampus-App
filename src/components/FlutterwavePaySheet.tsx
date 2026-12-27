import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import { getFlutterwavePublicKey } from '../config/payments';
import { useTheme } from '../context/ThemeContext';
import { CustomButton } from '../assets/components/AppUIComponents';
import {
  confirmPaymentAPI,
  createPaymentIntentAPI,
  PaymentIntent,
} from '../api/localPostApis';
import { symbolForCurrency } from '../utils/UserTransactionsHelpers';

export type PaymentRequest = Parameters<typeof createPaymentIntentAPI>[0];
export type PaymentConfirmation = Extract<
  Awaited<ReturnType<typeof confirmPaymentAPI>>,
  { success: true }
>;

interface Props {
  visible: boolean;
  onClose: () => void;
  /** What is being bought; the server prices it. */
  request: PaymentRequest | null;
  title: string;
  subtitle?: string;
  /** Called once the server has verified the payment and applied it. */
  onPaid: (result: PaymentConfirmation) => void;
}

type Phase = 'pricing' | 'ready' | 'checkout' | 'confirming' | 'unconfirmed' | 'error';

const FLW_REDIRECT_MARKER = 'flutterwave.com/rn-redirect';
const FLW_LEGACY_INIT_URL = 'https://api.flutterwave.com/v3/sdkcheckout/payments';
const FLW_REDIRECT_URL = 'https://flutterwave.com/rn-redirect';

export const formatMoney = (amount: number, currency: string) =>
  `${symbolForCurrency(currency)}${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const safeDecode = (value: string) => {
  try {
    return decodeURIComponent(value.replace(/\+/g, ' '));
  } catch {
    return value;
  }
};

export const parseRedirectParams = (url: string): Record<string, string> => {
  const queryIndex = url.indexOf('?');
  if (queryIndex === -1) return {};
  const hashIndex = url.indexOf('#', queryIndex);
  const query =
    hashIndex === -1
      ? url.slice(queryIndex + 1)
      : url.slice(queryIndex + 1, hashIndex);
  const params: Record<string, string> = {};
  for (const part of query.split('&')) {
    if (!part) continue;
    const eqIndex = part.indexOf('=');
    const key = eqIndex === -1 ? part : part.slice(0, eqIndex);
    const value = eqIndex === -1 ? '' : part.slice(eqIndex + 1);
    params[safeDecode(key)] = safeDecode(value).trim();
  }
  return params;
};

const initializeClientCheckoutFallback = async (
  intent: PaymentIntent,
): Promise<string> => {
  const publicKey = getFlutterwavePublicKey();
  if (!publicKey) {
    throw new Error("Payments aren't set up yet. Please try again later.");
  }
  const response = await fetch(FLW_LEGACY_INIT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${publicKey}`,
    },
    body: JSON.stringify({
      tx_ref: intent.txRef,
      amount: intent.amount,
      currency: intent.currency,
      redirect_url: FLW_REDIRECT_URL,
      customer: intent.customer,
      payment_options: 'card,banktransfer,ussd',
      customizations: { title: 'iCampus', description: intent.title },
    }),
  });
  const data = await response.json().catch(() => ({}));
  const link =
    data?.data?.link ||
    data?.link ||
    (typeof data?.data === 'string' ? data.data : null);
  if (!response.ok || !link) {
    throw new Error(data?.message || 'Could not start Flutterwave checkout. Please try again.');
  }
  return link;
};

const openWebCheckoutPopup = (url: string) => {
  const g = globalThis as any;
  if (typeof g?.open === 'function') {
    const popup = g.open(
      url,
      'icampus_flutterwave_checkout',
      'width=520,height=740,noopener,noreferrer',
    );
    return !!popup;
  }
  return false;
};

/**
 * Single-modal payment flow for every in-app purchase (checkout and
 * subscriptions):
 *  1. Asks the server to price the purchase and create a Flutterwave hosted
 *     checkout link (POST /users/payments/intent).
 *  2. Immediately opens Flutterwave's hosted checkout inside this SAME modal
 *     (never nesting a second native Modal, which breaks on iOS/Android).
 *  3. Card, bank transfer, USSD, OTP and 3-D Secure all run on Flutterwave.
 *  4. Verifies the completed payment with the server (POST /users/payments/confirm).
 *     The Flutterwave webhook also settles the purchase if the app loses connection.
 */
export const FlutterwavePaySheet = ({
  visible,
  onClose,
  request,
  title,
  subtitle,
  onPaid,
}: Props) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>('pricing');
  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [message, setMessage] = useState('');
  const pending = useRef<{ txRef: string; transactionId: string } | null>(null);
  const visibleRef = useRef(visible);
  const loadGeneration = useRef(0);
  const handledRedirect = useRef(false);
  const requestKey = request ? JSON.stringify(request) : '';
  visibleRef.current = visible;

  const openCheckout = useCallback((url: string) => {
    handledRedirect.current = false;
    setCheckoutUrl(url);
    setPopupBlocked(false);
    setPhase('checkout');
    if (Platform.OS === 'web') {
      const opened = openWebCheckoutPopup(url);
      setPopupBlocked(!opened);
    }
  }, []);

  const loadIntent = useCallback(
    async ({ autoOpen = true }: { autoOpen?: boolean } = {}) => {
      if (!request) return;
      const generation = ++loadGeneration.current;
      handledRedirect.current = false;
      setPhase('pricing');
      setIntent(null);
      setCheckoutUrl(null);
      setPopupBlocked(false);
      setMessage('');

      const res = await createPaymentIntentAPI(request);
      if (!visibleRef.current || generation !== loadGeneration.current) return;
      if (!res.success) {
        setPhase('error');
        setMessage(res.message);
        return;
      }

      setIntent(res);

      let url = res.checkoutUrl;
      if (!url) {
        try {
          url = await initializeClientCheckoutFallback(res);
        } catch (error: any) {
          if (!visibleRef.current || generation !== loadGeneration.current) return;
          setPhase('error');
          setMessage(
            error?.message || 'Could not start Flutterwave checkout. Please try again.',
          );
          return;
        }
        if (!visibleRef.current || generation !== loadGeneration.current) return;
      }

      if (autoOpen) {
        openCheckout(url);
      } else {
        setCheckoutUrl(url);
        setPhase('ready');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [requestKey, openCheckout],
  );

  useEffect(() => {
    if (visible) {
      pending.current = null;
      loadIntent({ autoOpen: true });
    } else {
      loadGeneration.current++;
      pending.current = null;
      handledRedirect.current = false;
      setCheckoutUrl(null);
      setPopupBlocked(false);
    }
  }, [visible, loadIntent]);

  const confirm = useCallback(async () => {
    const paid = pending.current;
    if (!paid) return;
    setPhase('confirming');
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await confirmPaymentAPI(paid.txRef, paid.transactionId);
      if (res.success) {
        pending.current = null;
        onPaid(res);
        return;
      }
      const responseMessage = String(res.message || '');
      const retryable =
        res.status === 400 &&
        /has not completed|not completed|pending/i.test(responseMessage);
      if (
        retryable ||
        (res.status === 409 &&
          res.code !== 'REFUNDED' &&
          !/refund|sold out|could not complete|no longer supported/i.test(
            responseMessage,
          ))
      ) {
        await wait(1500 * (attempt + 1));
        continue;
      }
      // 4xx: the server checked and refused (refunded, mismatch, ...).
      if (res.status && res.status < 500) {
        pending.current = null;
        setPhase('error');
        setMessage(res.message);
        return;
      }
      await wait(1500 * (attempt + 1));
    }
    setPhase('unconfirmed');
  }, [onPaid]);

  const handleRedirect = useCallback(
    (data: { status: string; transaction_id?: string; tx_ref?: string }) => {
      const normalizedStatus = String(data.status || '').toLowerCase();
      setCheckoutUrl(null);
      if (
        (normalizedStatus === 'successful' || normalizedStatus === 'completed') &&
        data.transaction_id
      ) {
        if (!intent || data.tx_ref !== intent.txRef) {
          setPhase('error');
          setMessage(
            'The payment reference did not match this purchase. No order was completed.',
          );
          return;
        }
        pending.current = {
          txRef: data.tx_ref,
          transactionId: String(data.transaction_id),
        };
        confirm();
      } else {
        Toast.show({ type: 'info', text1: 'Payment cancelled' });
        // Flutterwave won't reuse a reference, so fetch a fresh intent without
        // immediately re-opening the checkout modal (avoids a cancel loop).
        loadIntent({ autoOpen: false });
      }
    },
    [confirm, intent, loadIntent],
  );

  const handleCheckoutNavigation = useCallback(
    (url: string) => {
      if (!url || !url.includes(FLW_REDIRECT_MARKER)) return true;
      if (handledRedirect.current) return false;
      handledRedirect.current = true;
      const params = parseRedirectParams(url);
      handleRedirect({
        status: params.status || '',
        transaction_id: params.transaction_id,
        tx_ref: params.tx_ref,
      });
      return false;
    },
    [handleRedirect],
  );

  const cancelCheckout = useCallback(() => {
    if (handledRedirect.current) return;
    handledRedirect.current = true;
    setCheckoutUrl(null);
    Toast.show({ type: 'info', text1: 'Payment cancelled' });
    loadIntent({ autoOpen: false });
  }, [loadIntent]);

  const busy = phase === 'confirming';
  const close = () => {
    if (busy) return;
    if (phase === 'checkout') {
      cancelCheckout();
      return;
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
    >
      {phase === 'checkout' && checkoutUrl && Platform.OS !== 'web' ? (
        <View
          style={[
            styles.checkoutContainer,
            { paddingTop: insets.top, paddingBottom: insets.bottom },
          ]}
        >
          <View style={styles.checkoutHeader}>
            <TouchableOpacity
              onPress={cancelCheckout}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Cancel payment"
            >
              <MaterialIcons name="close" size={24} color="#111" />
            </TouchableOpacity>
            <View style={styles.checkoutTitleWrap}>
              <Text style={styles.checkoutTitle}>Secure payment</Text>
              {intent && (
                <Text style={styles.checkoutSubtitle}>
                  {formatMoney(intent.amount, intent.currency)}
                </Text>
              )}
            </View>
            <View style={styles.checkoutHeaderSpacer} />
          </View>
          <WebView
            source={{ uri: checkoutUrl }}
            style={styles.checkoutWebView}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            startInLoadingState
            setSupportMultipleWindows={false}
            originWhitelist={['*']}
            renderLoading={() => (
              <View style={styles.webviewLoader}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.webviewLoaderText}>
                  Loading Flutterwave checkout…
                </Text>
              </View>
            )}
            onShouldStartLoadWithRequest={event =>
              handleCheckoutNavigation(event.url)
            }
            onNavigationStateChange={event => {
              if (event?.url) handleCheckoutNavigation(event.url);
            }}
            onError={event => {
              if (handledRedirect.current) return;
              const failingUrl = event?.nativeEvent?.url || '';
              if (failingUrl.includes(FLW_REDIRECT_MARKER)) return;
              setCheckoutUrl(null);
              setPhase('error');
              setMessage(
                event?.nativeEvent?.description ||
                  'Could not load Flutterwave checkout. Check your connection and try again.',
              );
            }}
            onHttpError={event => {
              if (handledRedirect.current) return;
              const statusCode = event?.nativeEvent?.statusCode || 0;
              const failingUrl = event?.nativeEvent?.url || '';
              if (statusCode < 400 || failingUrl.includes(FLW_REDIRECT_MARKER)) {
                return;
              }
              setCheckoutUrl(null);
              setPhase('error');
              setMessage(
                'Flutterwave checkout could not be loaded right now. Please try again.',
              );
            }}
          />
        </View>
      ) : (
        <Pressable style={styles.overlay} onPress={close}>
          <Pressable
            style={[styles.sheet, { backgroundColor: colors.backgroundSecondary }]}
            onPress={() => {}}
          >
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.textDarker }]}>{title}</Text>
                {!!subtitle && (
                  <Text style={[styles.subtitle, { color: colors.text }]}>{subtitle}</Text>
                )}
              </View>
              {!busy && (
                <TouchableOpacity onPress={close} hitSlop={10}>
                  <MaterialIcons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              )}
            </View>

            {phase === 'pricing' && (
              <View style={styles.block}>
                <ActivityIndicator color={colors.primary} />
                <Text style={[styles.info, { color: colors.text }]}>
                  Preparing secure checkout…
                </Text>
              </View>
            )}

            {phase === 'checkout' && checkoutUrl && Platform.OS === 'web' && intent && (
              <>
                <View style={[styles.amountCard, { backgroundColor: colors.primary + '12' }]}>
                  <Text style={[styles.totalLabel, { color: colors.text }]}>Total to pay</Text>
                  <Text style={[styles.total, { color: colors.textDarker }]}>
                    {formatMoney(intent.amount, intent.currency)}
                  </Text>
                </View>
                <Text style={[styles.info, { color: colors.text, marginBottom: 14 }]}>
                  {popupBlocked
                    ? 'Your browser blocked the payment popup. Tap below to open Flutterwave checkout.'
                    : 'Complete your card or bank payment in the Flutterwave checkout window.'}
                </Text>
                <CustomButton
                  title="Open Flutterwave checkout"
                  iconName="lock"
                  onPress={() => {
                    const opened = openWebCheckoutPopup(checkoutUrl);
                    setPopupBlocked(!opened);
                  }}
                  style={styles.payBtn}
                />
                <TouchableOpacity onPress={cancelCheckout} style={styles.cancelLinkWrap}>
                  <Text style={[styles.link, { color: colors.primary }]}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}

            {phase === 'ready' && intent && (
              <>
                <View style={[styles.amountCard, { backgroundColor: colors.primary + '12' }]}>
                  {intent.subtotal != null && (
                    <>
                      <View style={styles.row}>
                        <Text style={[styles.rowLabel, { color: colors.text }]}>Items</Text>
                        <Text style={[styles.rowValue, { color: colors.text }]}>
                          {formatMoney(intent.subtotal, intent.currency)}
                        </Text>
                      </View>
                      <View style={styles.row}>
                        <Text style={[styles.rowLabel, { color: colors.text }]}>Delivery</Text>
                        <Text style={[styles.rowValue, { color: colors.text }]}>
                          {formatMoney(intent.delivery || 0, intent.currency)}
                        </Text>
                      </View>
                    </>
                  )}
                  <Text style={[styles.totalLabel, { color: colors.text }]}>Total to pay</Text>
                  <Text style={[styles.total, { color: colors.textDarker }]}>
                    {formatMoney(intent.amount, intent.currency)}
                  </Text>
                </View>
                <CustomButton
                  title={`Pay ${formatMoney(intent.amount, intent.currency)}`}
                  iconName="lock"
                  onPress={() => {
                    if (checkoutUrl) {
                      openCheckout(checkoutUrl);
                    } else {
                      loadIntent({ autoOpen: true });
                    }
                  }}
                  style={styles.payBtn}
                />
                <View style={styles.secureRow}>
                  <MaterialIcons name="verified-user" size={14} color={colors.text} />
                  <Text style={[styles.secureText, { color: colors.text }]}>
                    Secured by Flutterwave. Card details never touch iCampus.
                  </Text>
                </View>
              </>
            )}

            {phase === 'confirming' && (
              <View style={styles.block}>
                <ActivityIndicator color={colors.primary} />
                <Text style={[styles.info, { color: colors.text }]}>Confirming your payment…</Text>
              </View>
            )}

            {phase === 'unconfirmed' && (
              <View style={styles.block}>
                <MaterialIcons name="schedule" size={36} color={colors.primary} />
                <Text style={[styles.info, { color: colors.text }]}>
                  We couldn't reach the server to confirm your payment. If you were
                  charged, it will be applied automatically within a few minutes.
                </Text>
                <CustomButton title="Check again" onPress={confirm} style={styles.payBtn} />
                <TouchableOpacity onPress={onClose}>
                  <Text style={[styles.link, { color: colors.primary }]}>Close</Text>
                </TouchableOpacity>
              </View>
            )}

            {phase === 'error' && (
              <View style={styles.block}>
                <MaterialIcons name="error-outline" size={36} color={colors.primary} />
                <Text style={[styles.info, { color: colors.text }]}>{message}</Text>
                {!!request && (
                  <CustomButton
                    title="Try again"
                    onPress={() => loadIntent({ autoOpen: true })}
                    style={styles.payBtn}
                  />
                )}
              </View>
            )}
          </Pressable>
        </Pressable>
      )}
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
  },
  checkoutContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  checkoutHeader: {
    minHeight: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#ddd',
    backgroundColor: '#fff',
  },
  checkoutTitleWrap: { alignItems: 'center' },
  checkoutTitle: { color: '#111', fontSize: 16, fontWeight: '800' },
  checkoutSubtitle: { color: '#555', fontSize: 12, fontWeight: '600', marginTop: 1 },
  checkoutHeaderSpacer: { width: 24 },
  checkoutWebView: { flex: 1, backgroundColor: '#fff' },
  webviewLoader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    gap: 10,
  },
  webviewLoaderText: { color: '#444', fontSize: 13, fontWeight: '600' },
  handle: { width: 42, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 14 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 13, marginTop: 4, lineHeight: 18, opacity: 0.8 },
  block: { alignItems: 'center', paddingVertical: 24, gap: 12 },
  amountCard: { borderRadius: 18, padding: 16, marginBottom: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  rowLabel: { fontSize: 13 },
  rowValue: { fontSize: 13, fontWeight: '600' },
  totalLabel: { fontSize: 12, fontWeight: '600', marginTop: 6, opacity: 0.75 },
  total: { fontSize: 28, fontWeight: '800', marginTop: 2 },
  payBtn: { borderRadius: 14, alignSelf: 'stretch' },
  secureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 12 },
  secureText: { fontSize: 11, opacity: 0.7 },
  info: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  link: { fontSize: 14, fontWeight: '700', marginTop: 4 },
  cancelLinkWrap: { alignItems: 'center', marginTop: 12 },
});
