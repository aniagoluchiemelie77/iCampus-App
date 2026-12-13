import { NavigationContainer } from '@react-navigation/native';
import React, { useEffect, useState } from 'react';
import { Platform, UIManager, View, Image, StyleSheet, Text, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { store } from './src/context/store.ts';
import { Provider } from 'react-redux';
import { ThemeProvider } from './src/context/ThemeContext';
import { PRIMARY_COLOR } from './src/assets/styles/colors.ts';
import Toast from 'react-native-toast-message';
import axios from 'axios';
import type {
  Posts,
  CourseException,
  Lecture,
  Course,
  CreateTestPayload,
  MarketplaceOrder,
  Product,
} from './src/types/firebase';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
const linking = {
  prefixes: [
    'https://useicampus.io',
    'icampus://',
    `live.useicampus.io://`,
    `https://live.useicampus.io`,
  ],
  config: {
    screens: {
      Home: 'home',
      Login: 'login',
      SignUp: 'signup',
      SignupPage: 'signup/:role',
      TransactionDetail: 'transaction/:transactionId',
      PostDetailScreen: 'post/:postId',
      ProductDetails: 'product/:productId',
      Profile: 'user/:identifier',
      CartScreen: 'cart',
      SalesHub: 'product/seller-hub',
      Settings: 'settings',
      EditProfile: 'profile/edit',
      ResetPasswordScreen: 'reset-password',
      Notifications: 'notifications',
      NotificationDetails: 'notification/:notificationId',
      FAQScreen: 'faq',
      LiveClassSessions: {
        path: 'session/:lectureId/:courseId?',
        parse: {
          lectureId: (lectureId: string) => lectureId,
          courseId: (courseId: string) => courseId,
          guestInviteToken: (token: string) => token,
        },
      },
    },
  },
};
import { createStackNavigator } from '@react-navigation/stack';
import { TransitionPresets } from '@react-navigation/stack';
import { navigationRef, navigate } from './src/context/navigationContext.ts';
import { LiveClassProvider } from './src/context/LiveClassContext.tsx';
import SignUpScreen from './src/screens/Signup';
import SignupPage from './src/screens/SignupPage';
import HomeScreen from './src/screens/HomeScreen';
import ForgotPasswordScreen from './src/screens/ForgotPassword';
import ChangePasswordScreen from './src/screens/ChangePassword';
import { Settings } from './src/screens/Settings';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { ProductDetailScreen } from './src/screens/ProductDetailScreen';
import { CheckoutScreen } from './src/screens/Checkout.tsx';
import Notifications from './src/screens/Notifications';
import Login from './src/screens/Login';
import NotificationDetails from './src/screens/NotificationDetails';
import PostDetailScreen from './src/screens/PostDetailsScreen';
import CreatePost from './src/screens/CreatePost';
import { CourseSubPage } from './src/screens/CourseSubPage';
import { CreateAssessmentScreen } from './src/screens/CreateAssessmentScreen.tsx';
import { LiveClassSessions } from './src/screens/LiveClassSession.tsx';
import BleManager from 'react-native-ble-manager';
import { PhysicalAttendanceManager } from './src/screens/PhysicalClassGetAttendanceScreen.tsx';
import { StudentAttendanceScanner } from './src/screens/StudentsAttendanceScanner.tsx';
import { Assistant } from './src/screens/iAssistantScreen.tsx';
import { SupportChatScreen } from './src/screens/SupportChatScreen';
import type { LiveChatSession } from './src/utils/intercom';
import { SuspendedScreen } from './src/screens/SuspendedScreen.tsx';
import { EditProfileScreen } from './src/screens/EditProfileScreen.tsx';
import { PersonaVerificationScreen } from './src/screens/PersonaVerificationScreen.tsx';
import { LinkedDevicesScreen } from './src/screens/SLinkedDevicesScreen.tsx';
import { SubscriptionScreen } from './src/screens/SubscriptionsScreen.tsx';
import { NotificationSettings } from './src/screens/SNotificationScreen.tsx';
import { ResetPasswordScreen } from './src/screens/SResetPasswordScreen.tsx';
import { EmailsScreen } from './src/screens/SEmails.tsx';
import { PhoneScreen } from './src/screens/SPhoneNumberScreens.tsx';
import { CartScreen } from './src/screens/CartScreen.tsx';
import { FavoritesScreen } from './src/screens/FavoritesScreen.tsx';
import { MarketplacePurchaseSuccessScreen } from './src/screens/MarketPurchaseSuccessScreen.tsx';
import { OrderVerificationSuccess } from './src/screens/OrderVerificationScreen.tsx';
import { PendingOrdersScreen } from './src/screens/PendingOrdersScreen.tsx';
import { MerchantDashboard } from './src/screens/MerchantScreen.tsx';
import { CreateProductScreen } from './src/screens/CreateProductScreen.tsx';
import { PayoutSuccess } from './src/screens/PayoutSuccessScreen.tsx';
import { ProductPublishSuccess } from './src/screens/ProductPublishSuccessScreen.tsx';
import { CreateReviewScreen } from './src/screens/ReviewsScreen.tsx';
import { FAQScreen } from './src/screens/FAQScreen.tsx';
import { useTheme } from './src/context/ThemeContext.tsx';
import { getToastConfig } from './src/components/ToastConfig.tsx';
import { TransactionDetailScreen } from './src/screens/TransactionDetailScreen.tsx';
import { SellerProductsScreen } from './src/screens/SellerProductsScreen.tsx';
import { initialState } from './src/context/UserSlice.ts';
import { RegisterStationScreen } from './src/screens/RegisterDropOffStation.tsx';
import { SocketProvider } from './src/screens/HomeScreen.tsx';
import { DesktopShell, ScreenFrame } from './src/components/desktop/DesktopShell';
import { DefaultRail } from './src/components/desktop/RightRails';
import { ProfileSidebar } from './src/components/HomeScreenComponents';
import { ViewAllCoursesScreen } from './src/screens/ViewAllCourses.tsx';
import { TermsScreen } from './src/screens/TermsScreen.tsx';
import { PrivacyScreen } from './src/screens/PrivacyPolicyScreen.tsx';
import { ProfileContentListScreen } from './src/screens/ProfileContentListScreen.tsx';
import { refreshAccessToken } from './src/api/localPostApis.ts';
import { useAppSelector } from './src/hooks/hooks.ts';
import { BACKEND_URL } from '@env';
import { AppDataProvider } from './src/context/EventContext.tsx';
import { PostUploadProvider } from './src/context/PostUploadContext.tsx';
import { ProductUploadProvider } from './src/context/ProductUploadContext.tsx';
import { PersistentActionProvider } from './src/context/PersistentActionContext.tsx';
import { useDispatch } from 'react-redux';
import { setUser } from './src/context/UserSlice';
import { clearSession } from './src/utils/session';
import { requestUserPermissionAndGetToken } from './src/utils/userTokenAuth.ts';

const baseUrl = BACKEND_URL;

export type RootStackParamList = {
  SignUp: undefined;
  RegisterStation: undefined;
  TermsOfService: undefined;
  PrivacyPolicy: undefined;
  ViewAllCourses: undefined;
  FlutterwavePayment: {
    amount: number;
    iCashToCredit: number;
    currency: string;
    email: string;
    firstname: string;
  };
  CreatePost: {
    type?: 'post' | 'poll' | 'job' | 'event';
    post?: Posts;
  };
  TransactionDetail: {
    transactionId: string;
  };
  SellerProducts: {
    sellerId: string;
    seller: any;
  };
  FAQScreen: undefined;
  Notifications: undefined;
  NotificationSettings: undefined;
  ProductPublishSuccess: {
    productName: string;
    productType: string;
    isEditing: boolean;
  };
  SalesHub: undefined;
  CreateReviewScreen: {
    targetId: string;
    productType:
      | 'product'
      | 'physical'
      | 'file'
      | 'seller'
      | 'agent'
      | 'course'
      | 'lecturer';
    orderId?: string;
    productName?: string;
    productImage?: string;
  };
  Welcome: { route: string };
  LinkedDevicesScreen: undefined;
  ResetPasswordScreen: undefined;
  EmailsScreen: undefined;
  PhoneScreen: undefined;
  PendingOrdersScreen: undefined;
  MSuccessScreen: {
    orders: MarketplaceOrder[];
    totalSpent: number;
  };
  Subscription: {
    targetScreen?: keyof RootStackParamList;
  };
  CourseSubPage: {
    title:
      | 'Course Contents'
      | 'Course Materials'
      | 'Assignments'
      | 'Exceptions'
      | 'Set Lecture Schedule'
      | 'Assessments'
      | 'View Lecture Schedule'
      | 'View Assessment Report'
      | 'QuickPublicClass'
      | 'Grade Accelerator';
    course?: Course;
    userRole: 'student' | 'lecturer' | 'otherUser';
    lectures?: Lecture[];
    exceptions?: CourseException[];
    assessmentId?: string;
    editLecture?: Lecture;
  };
  CreateAssessment: {
    course: Course;
    test?: CreateTestPayload;
  };
  Assistant: {
    contextType: 'course' | 'lecture' | 'general' | 'support';
    contextData?: Course | Lecture | any;
    initialMessage?: string;
    assistantTitle?: string;
    placeholder?: string;
  };
  SupportChat: { session: LiveChatSession };
  SignupPage: { role: string };
  OrderVerificationSuccess: {
    amount: number;
    role: 'seller' | 'agent';
    productName: string;
    orderId: string;
  };
  PostDetailScreen: {
    post?: Posts;
    postId?: string;
    /** Open with the comment box focused (from the comment button). */
    focusComment?: boolean;
  };
  PhysicalAttendanceManager: {
    lecture: Lecture;
    course: Course;
    exceptions: CourseException[];
  };
  StudentAttendanceScanner: {
    lecture: Lecture;
    // Unused; kept optional for older callers (functions in params break
    // state persistence and deep links).
    onSuccess?: () => void;
  };
  EditProfile: undefined;
  PersonaVerify: undefined;
  CreateProduct: { product?: Product };
  PayoutSuccess: { amount: number; transactionId: string };
  Home: {
    activeTab?: 'home' | 'classroom' | 'meeting' | 'search' | 'store' | 'ranking';
  };
  LiveClassSessions: {
    lectureId?: string;
    courseId?: string;
    guestInviteToken?: string;
  };
  ForgotPasswordScreen: undefined;
  ChangePasswordScreen: {
    email?: string;
  };
  NotificationDetails: {
    notificationId?: string;
    notification?: any;
  };
  Settings: undefined;
  Profile: { identifier: string };
  ProfileContentList: {
    identifier?: string;
    tab?: string;
    title?: string;
    isMedia?: boolean;
  };
  SuspendedScreen: { reason: string };
  ProductDetails: { productId: string };
  CartScreen: undefined;
  FavoritesScreen: undefined;
  Checkout: {
    productId?: string;
    selectedColor?: string;
    selectedSize?: string;
    quantity?: number;
  };
  Login: undefined;
};
const Stack = createStackNavigator<RootStackParamList>();

function MainApp() {
  const { colors } = useTheme();
  const dispatch = useDispatch();
  const [isInitializing, setIsInitializing] = useState(true);
  const [initialRoute, setInitialRoute] = useState<
    'SignUp' | 'Login' | 'Home' | 'SuspendedScreen'
  >('SignUp');
  const user = useAppSelector(state => state.user) || initialState;
  const toastConfig = getToastConfig(colors);
  if (Platform.OS === 'android') {
    if (UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }
  useEffect(() => {
    const bootstrapAsync = async () => {
      try {
        BleManager.start({ showAlert: false }).catch(() => {});
        axios.get(`${baseUrl}ping`).catch(() => {});

        const stored = await AsyncStorage.getMany([
          'accessToken',
          'refreshToken',
          'hasLaunched',
          'user',
          'sessionType',
        ]);
        let accessToken = stored.accessToken;
        const { refreshToken, hasLaunched, sessionType } = stored;
        let cachedUser: any = null;
        try {
          cachedUser = stored.user ? JSON.parse(stored.user) : null;
        } catch {
          cachedUser = null;
        }

        // Signed-in users skip onboarding/login entirely (log in once, like
        // LinkedIn). Only a session the server actually rejects sends them
        // back to Login.
        if (!cachedUser?.uid || !(accessToken || refreshToken)) {
          if (!hasLaunched) {
            await AsyncStorage.setItem('hasLaunched', 'true');
            setInitialRoute('SignUp');
          } else {
            setInitialRoute('Login');
          }
          return;
        }
        if (!hasLaunched) AsyncStorage.setItem('hasLaunched', 'true');

        let user = cachedUser;
        if (!accessToken && refreshToken) {
          const result: any = await refreshAccessToken(refreshToken);
          if (result.success) {
            accessToken = result.accessToken;
            if (result.user) {
              user = {
                ...result.user,
                theme: cachedUser.theme || result.user.theme || 'system',
              };
              AsyncStorage.setItem('user', JSON.stringify(user));
            }
          } else if (result.rejected) {
            await clearSession();
            setInitialRoute('Login');
            return;
          }
          // Offline / server hiccup: continue with the cached profile. The
          // first API call will refresh the token once the network is back.
        }

        if (sessionType === 'admin' || (!sessionType && !!user.adminType)) {
          await clearSession();
          setInitialRoute('Login');
          return;
        }

        dispatch(setUser({ ...user, accessToken, tokenCreatedAt: Date.now() }));
        // Don't hold the splash screen for push-token registration.
        requestUserPermissionAndGetToken(user.uid).catch(() => {});
        setInitialRoute(user.isSuspended ? 'SuspendedScreen' : 'Home');
      } catch (e) {
        console.error('Bootstrap failed:', e);
        setInitialRoute('Login');
      } finally {
        setTimeout(() => {
          setIsInitializing(false);
        }, 1500);
      }
    };

    bootstrapAsync();
  }, [dispatch]);

  if (isInitializing) {
    return (
      <View style={styles.splashContainer}>
        <Image
          source={{
            uri: 'https://res.cloudinary.com/dbdw3zftx/image/upload/v1759354003/Black_And_White_King_Logo_ydy68f.png',
          }}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>
    );
  }

  return (
    <SocketProvider baseUrl={baseUrl} userUid={user?.uid}>
      <AppDataProvider user={user}>
        <NavigationContainer linking={linking} ref={navigationRef}>
          {/* Without initialRouteName the stack always opened its first
              screen (SignUp), ignoring the session restored above. */}
          {/* Keep publishing overlays outside screen routes so their uploads
              continue while the user returns to the store or feed. */}
          {/* Live classes too: they shrink to a mini player off their screen. */}
          {/* Desktop web: profile menu | screen | actions. Outside the
              providers above so their full-window overlays fill only the
              middle column. */}
          <DesktopShell
            renderSidebar={() => <ProfileSidebar />}
            renderDefaultRail={routeName => <DefaultRail routeName={routeName} />}
          >
          <LiveClassProvider>
          <ProductUploadProvider>
            <PostUploadProvider>
              <PersistentActionProvider>
          <Stack.Navigator
            initialRouteName={initialRoute}
            // On web the stack otherwise switches a screen to "page overflow"
            // (min-height: 100%, the browser page scrolls) whenever it happens
            // to measure the same size as <body>. That's a race: some loads
            // the feed scrolled the whole page and pushed the tab bar off
            // screen. 'float' turns that mode off; every screen hides the
            // stack header anyway.
            screenOptions={Platform.OS === 'web' ? { headerMode: 'float' } : undefined}
            screenLayout={({ children, navigation, route }) => (
              <ScreenFrame navigation={navigation} route={route}>
                {children}
              </ScreenFrame>
            )}
          >
            <Stack.Screen
              name="SignUp"
              component={SignUpScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ProfileContentList"
              component={ProfileContentListScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="PrivacyPolicy"
              component={PrivacyScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="TermsOfService"
              component={TermsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ViewAllCourses"
              component={ViewAllCoursesScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="RegisterStation"
              component={RegisterStationScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="CreatePost"
              component={CreatePost}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="CreateReviewScreen"
              component={CreateReviewScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="TransactionDetail"
              component={TransactionDetailScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="LiveClassSessions"
              component={LiveClassSessions}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="SellerProducts"
              component={SellerProductsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="MSuccessScreen"
              component={MarketplacePurchaseSuccessScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="FAQScreen"
              component={FAQScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="PhysicalAttendanceManager"
              component={PhysicalAttendanceManager}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="PendingOrdersScreen"
              component={PendingOrdersScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="StudentAttendanceScanner"
              component={StudentAttendanceScanner}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="CreateProduct"
              component={CreateProductScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Subscription"
              component={SubscriptionScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Login"
              component={Login}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ProductPublishSuccess"
              component={ProductPublishSuccess}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Notifications"
              component={Notifications}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="PayoutSuccess"
              component={PayoutSuccess}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="OrderVerificationSuccess"
              component={OrderVerificationSuccess}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="CartScreen"
              component={CartScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Assistant"
              component={Assistant}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="SupportChat"
              component={SupportChatScreen}
              options={{ headerShown: false }}
            />

            <Stack.Screen
              name="Checkout"
              component={CheckoutScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="SuspendedScreen"
              component={SuspendedScreen}
              options={{ headerShown: false }}
              initialParams={{
                reason:
                  'This account has been flagged for security violations.',
              }}
            />
            <Stack.Screen
              name="NotificationSettings"
              component={NotificationSettings}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="SalesHub"
              component={MerchantDashboard}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="EditProfile"
              component={EditProfileScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="LinkedDevicesScreen"
              component={LinkedDevicesScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="EmailsScreen"
              component={EmailsScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="PhoneScreen"
              component={PhoneScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ResetPasswordScreen"
              component={ResetPasswordScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="PersonaVerify"
              component={PersonaVerificationScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="SignupPage"
              component={SignupPage}
              options={{
                headerShown: false,
                ...TransitionPresets.FadeFromRightAndroid,
              }}
            />
            <Stack.Screen
              name="Home"
              component={HomeScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ChangePasswordScreen"
              component={ChangePasswordScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="NotificationDetails"
              component={NotificationDetails}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="CourseSubPage"
              component={CourseSubPage}
              options={({ route }) => ({
                title: route.params.title,
                headerShown: false,
              })}
            />
            <Stack.Screen
              name="CreateAssessment"
              component={CreateAssessmentScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ForgotPasswordScreen"
              component={ForgotPasswordScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Profile"
              component={ProfileScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Settings"
              component={Settings}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="FavoritesScreen"
              component={FavoritesScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="ProductDetails"
              component={ProductDetailScreen}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="PostDetailScreen"
              component={PostDetailScreen}
              options={{ headerShown: false }}
            />
          </Stack.Navigator>
              </PersistentActionProvider>
            </PostUploadProvider>
          </ProductUploadProvider>
          </LiveClassProvider>
          </DesktopShell>
          <Toast config={toastConfig} />
        </NavigationContainer>
      </AppDataProvider>
    </SocketProvider>
  );
}

/**
 * Last line of defence: a render/effect error anywhere used to unmount the
 * whole tree and leave a blank white page (notably on web). Show a way out.
 */
class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error('[AppErrorBoundary]', error?.message, error?.stack, info?.componentStack);
  }
  private reload = () => {
    const w = (globalThis as any).window;
    if (Platform.OS === 'web' && w?.location) {
      w.location.reload();
    } else {
      this.setState({ error: null });
    }
  };
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <View style={styles.crashContainer}>
        <Text style={styles.crashTitle}>Something went wrong</Text>
        <Text style={styles.crashText}>
          iCampus hit an unexpected error. Reload to continue.
        </Text>
        <TouchableOpacity style={styles.crashButton} onPress={this.reload} accessibilityRole="button">
          <Text style={styles.crashButtonText}>Reload</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const App = () => {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppErrorBoundary>
        <Provider store={store}>
          <ThemeProvider>
            <MainApp />
          </ThemeProvider>
        </Provider>
      </AppErrorBoundary>
    </GestureHandlerRootView>
  );
};

export default App;
const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: PRIMARY_COLOR,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  crashContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#f8f0eb',
  },
  crashTitle: { fontSize: 20, fontWeight: '800', color: '#222', marginBottom: 8 },
  crashText: { fontSize: 14, color: '#555', textAlign: 'center', marginBottom: 20 },
  crashButton: {
    backgroundColor: PRIMARY_COLOR,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 24,
  },
  crashButtonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});

//Debug: adb logcat *:S ReactNative:V ReactNativeJS:V
//(Replace HEAD~5 with however many commits back you need to go)
//git reset --soft HEAD~5
//git reset .env
//git add .
//git commit -m "Trying to fix, login and signup functions not being called, made the live class screen persistent (only leaves if the user permits), added image viewing capacities to the Notification details screen, then retrying build"
//git push origin --force main