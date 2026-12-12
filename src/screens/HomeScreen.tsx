import React, { useState, useEffect, ReactNode, useRef, useMemo } from 'react';
import PagerView from 'react-native-pager-view';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { FeedTab } from '../components/HomeScreenComponents';
import { StoreScreen } from '../components/Storescreen';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../App';
import { StackNavigationProp } from '@react-navigation/stack';
import { useAppSelector } from '../hooks/hooks';
import { PRIMARY_COLOR, PRIMARY_COLOR_TINT } from '../assets/styles/colors';
import Toast from 'react-native-toast-message';
import { playNotificationSound } from '../services/notificationSound';
import {
  getMessaging,
  onMessage,
  onNotificationOpenedApp,
  getInitialNotification,
} from '@react-native-firebase/messaging';
import {
  LectureReminderInfo,
  navigateForNotification,
  showLectureReminderPrompt,
} from '../utils/notificationNavigation';
import { LectureReminderModal } from '../components/LectureReminderModal';
import {
  useSocketConnection,
  SocketContext,
  useSocket,
} from '../hooks/useSocket.ts';
import { initialState } from '../context/UserSlice.ts';
import { SearchScreen } from '../components/SearchScreen';
import ClassroomScreenComponent from '../components/Classroomcomponent';
import { QuickPublicMeeting } from '../components/CourseActionsComponent';
import { useTheme } from '../context/ThemeContext';
import { PageHeader } from '../components/PageHeader';
import {
  NotificationBell,
  ProfileModal,
} from '../components/HomeScreenComponents.tsx';
import {
  useDesktopShell,
  useContentWidth,
  useRightRail,
} from '../components/desktop/DesktopShell';
import { FeedRail, StoreRail, AdsRail } from '../components/desktop/RightRails';
import { UserAvatar } from '../components/UserAvatar';
import { HeaderActionButton } from '../components/Storescreen.tsx';
import { useAppDataContext } from '../context/EventContext.tsx';
import { completeOrderDelivery } from '../api/localPostApis';
import { OrderScannerModal } from '../components/OrderQRScannerModal';
import {
  OrderVerificationOverlay,
  OrderVerificationState,
  idleVerification,
} from '../components/OrderVerificationOverlay';
import ExpandableFAB from '../components/ExpandableFAB.tsx';
import { navigationRef } from '../context/navigationContext';
import { usePersistentActions } from '../context/PersistentActionContext';

type NavigationProp = StackNavigationProp<RootStackParamList>;
interface SocketProviderProps {
  children: ReactNode;
  baseUrl: string;
  userUid?: string | null;
}

export const SocketProvider = ({
  children,
  baseUrl,
  userUid,
}: SocketProviderProps) => {
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useSocketConnection({ baseUrl, userId: userUid });
  // Held in state (not read from the ref during render) so consumers re-render
  // as soon as the socket exists, instead of seeing null until the next render.
  const [socket, setSocket] = useState<ReturnType<typeof useSocket>['socket']>(null);

  useEffect(() => {
    const currentSocket = socketRef.current;
    setSocket(currentSocket);
    if (!currentSocket) {
      setIsConnected(false);
      return;
    }

    // The server also joins the personal room from the handshake userId;
    // this re-join is a harmless safety net after reconnects.
    const handleConnect = () => {
      setIsConnected(true);
      currentSocket.emit('join_room', String(userUid));
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    currentSocket.on('connect', handleConnect);
    currentSocket.on('disconnect', handleDisconnect);
    if (currentSocket.connected) {
      setIsConnected(true);
    }

    return () => {
      currentSocket.off('connect', handleConnect);
      currentSocket.off('disconnect', handleDisconnect);
    };
  }, [socketRef, userUid]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};
const TabBarItem = React.memo(
  ({
    icon,
    label,
    active,
    showLabel,
    onPress,
  }: {
    icon: string;
    label: string;
    active: boolean;
    showLabel: boolean;
    onPress: () => void;
  }) => {
    const { colors } = useTheme();
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={onPress}
        style={[
          styles.iconItem,
          showLabel && styles.desktopIconItem,
          active && { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        <MaterialIcons
          name={icon}
          size={showLabel ? 24 : 29}
          color={active ? colors.primary : colors.textDarker}
        />
        {showLabel && (
          <View>
            <Text
              style={[
                styles.desktopTabLabel,
                { color: active ? colors.primary : colors.textDarker },
              ]}
            >
              {label}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  },
);
const HomeScreen = () => {
  const { colors } = useTheme();
  const user = useAppSelector(state => state.user) || initialState;
  const [isProfilePopupVisible, setProfilePopupVisible] = useState(false);
  const pagerRef = useRef<PagerView>(null);
  const route = useRoute<RouteProp<RootStackParamList, 'Home'>>();
  const [activeIcon, setActiveIcon] = useState<string>('home');
  const userType = user?.usertype;
  const navigation = useNavigation<NavigationProp>();
  const socketContext = useSocket();
  const socket = socketContext?.socket;
  const rawRole = user?.usertype || 'student';
  const { showAssessmentPrompt } = usePersistentActions();
  const isClassroomAllowed = userType === 'student' || userType === 'lecturer';
  const isMeetingTabAllowed =
    userType === 'otherUser' || userType === 'enterprise';
  // Desktop web: the app shell draws the profile menu (left) and the
  // actions rail (right); this screen is the middle column.
  const shell = useDesktopShell();
  const showSidebar = !!shell?.isDesktop;
  const showRightRail = !!shell?.showRail;
  const contentWidth = useContentWidth();
  const isLargeScreen = contentWidth >= 600 || showSidebar;
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isFabMenuVisible, setFabMenuVisible] = useState(false);
  const toggleFab = () => setFabMenuVisible(!isFabMenuVisible);
  const [verification, setVerification] =
    useState<OrderVerificationState>(idleVerification);
  const [lectureReminder, setLectureReminder] =
    useState<LectureReminderInfo | null>(null);
  const verifyingRef = useRef(false);
  const { pendingOrders } = useAppDataContext();
  const filteredOrders = pendingOrders.filter(
    order => order.buyerId === user?.uid && order.status !== 'completed',
  );
  const screens = useMemo(
    () =>
      isClassroomAllowed
        ? ['home', 'classroom', 'search', 'store']
        : isMeetingTabAllowed
          ? ['home', 'meeting', 'search', 'store']
          : ['home', 'search', 'store'],
    [isClassroomAllowed, isMeetingTabAllowed],
  );
  const handlePageSelected = (e: any) => {
    setFabMenuVisible(false);
    const index = e.nativeEvent.position;
    setActiveIcon(screens[index] || 'home');
  };
  const getHeaderTitle = () => {
    switch (activeIcon) {
      case 'home':
        return 'iCampus';
      case 'classroom':
        return 'iCampus Classroom';
      case 'meeting':
        return 'Quick Online Meeting';
      case 'search':
        return 'iCampus Search';
      case 'store':
        return 'iCampus Store';
      default:
        return 'iCampus';
    }
  };
  const getHeaderRightElement = () => {
    switch (activeIcon) {
      case 'home':
        return (
          <NotificationBell initialCount={0} colors={colors} socket={socket} />
        );
      case 'store':
        return (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <HeaderActionButton
              icon="qr-code-scanner"
              onPress={() => setIsScannerOpen(true)}
              colors={colors}
            />
            <HeaderActionButton
              icon="inventory"
              count={filteredOrders?.length || 0}
              onPress={() => navigation.navigate('PendingOrdersScreen')}
              colors={colors}
            />
          </View>
        );
      default:
        return null;
    }
  };
  const getFabConfig = () => {
    switch (activeIcon) {
      case 'home':
        return {
          actions: [
            'Create Post',
            'Create Poll',
            'Post Job',
            'Create Event',
            'iAssistant',
          ],
          iconName: 'widgets',
          iconColor: colors.btnTextColor,
        };
      case 'classroom':
        return {
          actions: ['iAssistant', 'View Lectures', 'Attendance'],
          iconName: 'widgets',
          iconColor: colors.btnTextColor,
        };
      case 'store':
        return {
          actions: ['Sales Hub', 'View Cart', 'View Favorites'],
          iconName: 'widgets',
          iconColor: colors.btnTextColor,
        };
      case 'search':
      default:
        return null;
    }
  };
  // The rail lists the same actions as the FAB, so desktop skips the FAB.
  const fabConfig = showRightRail ? null : getFabConfig();
  // Classroom registers its own rail (it owns the upload actions).
  useRightRail(
    () =>
      activeIcon === 'home' ? (
        <FeedRail />
      ) : activeIcon === 'store' ? (
        <StoreRail />
      ) : (
        <AdsRail />
      ),
    [activeIcon],
    activeIcon !== 'classroom' && activeIcon !== 'meeting',
  );
  const handleTabPress = (screenName: string) => {
    setFabMenuVisible(false);
    setActiveIcon(screenName);
    const index = screens.indexOf(screenName);
    if (index !== -1) {
      pagerRef.current?.setPage(index);
    }
  };
  const handleCompleteOrder = async (orderId: string) => {
    // One verification at a time, even if the scanner reports again.
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    setIsScannerOpen(false);
    const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    const advance = (patch: Partial<OrderVerificationState>) =>
      setVerification(prev => ({ ...prev, ...patch }));

    setVerification({ status: 'working', stage: 'scanning', progress: 12 });
    // Let "Scanning…" register before the request starts.
    await wait(650);
    advance({ stage: 'verifying', progress: 35 });
    // Creep toward 80% while the server works, so the bar never looks stuck.
    const creep = setInterval(() => {
      setVerification(prev =>
        prev.stage === 'verifying' && prev.progress < 80
          ? { ...prev, progress: prev.progress + (80 - prev.progress) * 0.12 }
          : prev,
      );
    }, 300);

    try {
      const response = await completeOrderDelivery(orderId);
      clearInterval(creep);
      if (!response.success) {
        advance({
          status: 'error',
          error: response.message || 'Order verification failed, please retry.',
        });
        return;
      }
      advance({ stage: 'finalizing', progress: 90 });
      await wait(800);
      advance({ stage: 'done', progress: 100 });
      await wait(550);
      setVerification(idleVerification);
      navigation.reset({
        index: 0,
        routes: [
          {
            name: 'OrderVerificationSuccess',
            params: {
              orderId: response.orderId,
              amount: response.settlementAmount,
              role: response.role,
              productName: response.productName,
            },
          },
        ],
      });
    } catch (err: any) {
      clearInterval(creep);
      advance({
        status: 'error',
        error: err?.message || 'Order verification failed, please retry.',
      });
    } finally {
      verifyingRef.current = false;
    }
  };
  const isModalVisible = isProfilePopupVisible;
  // No client-side "24h since login" logout here: it signed active users out
  // even with valid tokens. Expiry is handled by the token refresh in
  // fetchWithAuth, which logs out only when the server rejects the session.
  useEffect(() => {
    const requestedTab = route.params?.activeTab;
    if (!requestedTab) return;
    const pageOrder = screens;
    const pageIndex = pageOrder.indexOf(requestedTab);
    if (pageIndex === -1) return;
    setActiveIcon(requestedTab);
    pagerRef.current?.setPage(pageIndex);
  }, [route.params?.activeTab, screens]);
  useEffect(() => {
    // Firebase Messaging is a no-op stub on web (see metro.config.js); its
    // calls return no promises, and a throw here blanked the whole app.
    if (Platform.OS === 'web') return;
    const messagingInstance = getMessaging();
    const unsubscribe = onMessage(
      messagingInstance,
      async (remoteMessage: any) => {
        playNotificationSound();
        console.log('A new FCM message arrived in foreground!', remoteMessage);
        const data = remoteMessage?.data || {};
        if (data.actionType === 'LECTURE_REMINDER') {
          showLectureReminderPrompt(
            navigation,
            { actionType: data.actionType, payload: data, message: remoteMessage.notification?.body },
            { uid: user?.uid, usertype: user?.usertype },
            setLectureReminder,
          );
          return;
        }
        // Someone already on the assessments page may be mid-test: they get
        // the toast below instead of a pop-up over their questions.
        const currentRoute = navigationRef.isReady()
          ? navigationRef.getCurrentRoute()
          : undefined;
        const onAssessmentsPage =
          currentRoute?.name === 'CourseSubPage' &&
          (currentRoute.params as any)?.title === 'Assessments';
        if (data.actionType === 'ASSESSMENT_REMINDER' && !onAssessmentsPage) {
          if (data.assessmentId && data.courseId) {
            showAssessmentPrompt({
              assessmentId: data.assessmentId,
              course: { courseId: data.courseId, courseTitle: data.courseTitle },
              title: remoteMessage.notification?.title || data.testTitle || 'Assessment ready',
              message: remoteMessage.notification?.body || 'Your assessment is ready to start.',
              expiresAt: data.dueDate,
              reminderType: data.reminderType,
            });
          }
          return;
        }
        Toast.show({
          type: 'info',
          text1: remoteMessage.notification?.title || 'New Notification',
          text2: remoteMessage.notification?.body || '',
        });
      },
    );

    return unsubscribe;
  }, [navigation, user?.uid, user?.usertype]);
  // Tapping a push (app in background, or launched from a quit state) should
  // land on the same screen as tapping it in the Notifications list.
  const handledInitialPushRef = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const messagingInstance = getMessaging();
    const openFromPush = (remoteMessage: any) => {
      const data = remoteMessage?.data || {};
      if (!data.actionType) return;
      const { actionType, category, notificationId, entityId, entityType, ...payload } =
        data;
      if (actionType === 'ASSESSMENT_REMINDER' && payload.assessmentId && payload.courseId) {
        showAssessmentPrompt({
          assessmentId: payload.assessmentId,
          course: { courseId: payload.courseId, courseTitle: payload.courseTitle },
          title: remoteMessage.notification?.title || payload.testTitle || 'Assessment ready',
          message: remoteMessage.notification?.body || 'Your assessment is ready to start.',
          expiresAt: payload.dueDate,
          reminderType: payload.reminderType,
        });
        return;
      }
      navigateForNotification(
        navigation,
        {
          notificationId,
          actionType,
          category,
          payload,
          relatedEntity: { entityId, entityType },
          title: remoteMessage.notification?.title,
          message: remoteMessage.notification?.body,
        },
        { uid: user?.uid, usertype: user?.usertype },
        setLectureReminder,
      );
    };
    const unsubscribe = onNotificationOpenedApp(messagingInstance, openFromPush);
    if (!handledInitialPushRef.current) {
      handledInitialPushRef.current = true;
      getInitialNotification(messagingInstance)
        .then(message => message && openFromPush(message))
        .catch(() => {});
    }
    return unsubscribe;
  }, [navigation, user?.uid, user?.usertype, showAssessmentPrompt]);
  // Notification permission + FCM token registration happen together in
  // requestUserPermissionAndGetToken (App start, login and signup).
  return (
    <>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.headerFrame}>
          <PageHeader
            title={getHeaderTitle()}
            showBackButton={false}
            leftElement={
              <TouchableOpacity
                onPress={() =>
                  // The sidebar already shows the menu on desktop.
                  showSidebar
                    ? navigation.navigate('Profile', { identifier: user?.uid } as any)
                    : setProfilePopupVisible(true)
                }
              >
                <UserAvatar
                  profilePic={user?.profilePic}
                  firstName={user?.firstname}
                  lastName={user?.lastname}
                  organizationName={user?.organizationName}
                  style={styles.headerProfilePic}
                />
              </TouchableOpacity>
            }
            rightElement={getHeaderRightElement()}
          />
        </View>
        <View style={styles.body}>
        <PagerView
          style={styles.centerContent}
          initialPage={0}
          // Tabs change from the tab bar only, so sideways swipes belong to
          // the pictures in posts.
          scrollEnabled={false}
          ref={pagerRef}
          onPageSelected={handlePageSelected}
        >
          {screens.map(screen => (
            <View key={screen} style={styles.page}>
              <View
                style={[
                  styles.pageContent,
                  screen === 'home'
                    ? styles.feedPageContent
                    : screen === 'classroom'
                      ? styles.classroomPageContent
                      : undefined,
                ]}
              >
                {screen === 'home' ? (
                  <FeedTab />
                ) : screen === 'classroom' ? (
                  <ClassroomScreenComponent
                    userRole={rawRole as 'student' | 'lecturer'}
                    isActive={activeIcon === 'classroom'}
                  />
                ) : screen === 'meeting' ? (
                  <QuickPublicMeeting returnTab="home" mode="meeting" />
                ) : screen === 'search' ? (
                  <SearchScreen />
                ) : (
                  <StoreScreen isActive={activeIcon === 'store'} />
                )}
              </View>
            </View>
          ))}
        </PagerView>
        </View>
        {fabConfig && !isFabMenuVisible && (
          <TouchableOpacity
            style={[
              styles.fab,
              isLargeScreen && { right: 24, bottom: 96 },
            ]}
            onPress={() => setFabMenuVisible(true)}
          >
            <MaterialIcons
              name={fabConfig.iconName as any}
              size={34}
              color={fabConfig.iconColor}
            />
          </TouchableOpacity>
        )}

        {fabConfig && (
          <ExpandableFAB
            isVisible={isFabMenuVisible}
            onClose={toggleFab}
            userRole={
              (user?.usertype || 'student') as
                'student' | 'lecturer' | 'otherUser'
            }
            actions={fabConfig.actions}
          />
        )}

        <View
          style={[
            styles.iconBar,
            isLargeScreen && styles.desktopIconBar,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              // Centered in this screen's column.
              ...(isLargeScreen && {
                left: Math.max(16, (contentWidth - TAB_BAR_WIDTH) / 2),
                right: Math.max(16, (contentWidth - TAB_BAR_WIDTH) / 2),
              }),
            },
          ]}
        >
          <TabBarItem
            icon="home"
            label="Home"
            active={activeIcon === 'home'}
            showLabel={isLargeScreen}
            onPress={() => handleTabPress('home')}
          />
          {isClassroomAllowed && (
            <TabBarItem
              icon="groups"
              label="Classroom"
              active={activeIcon === 'classroom'}
              showLabel={isLargeScreen}
              onPress={() => handleTabPress('classroom')}
            />
          )}
          {isMeetingTabAllowed && (
            <TabBarItem
              icon="video-call"
              label="Quick Meeting"
              active={activeIcon === 'meeting'}
              showLabel={isLargeScreen}
              onPress={() => handleTabPress('meeting')}
            />
          )}
          <TabBarItem
            icon="search"
            label="Search"
            active={activeIcon === 'search'}
            showLabel={isLargeScreen}
            onPress={() => handleTabPress('search')}
          />
          <TabBarItem
            icon="shopping-cart"
            label="Store"
            active={activeIcon === 'store'}
            showLabel={isLargeScreen}
            onPress={() => handleTabPress('store')}
          />
        </View>
      </View>
      <ProfileModal
        visible={isModalVisible}
        onClose={() => setProfilePopupVisible(false)}
      />
      <OrderScannerModal
        isVisible={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onSuccess={handleCompleteOrder}
      />
      <OrderVerificationOverlay
        state={verification}
        onClose={() => setVerification(idleVerification)}
        onRetry={() => {
          setVerification(idleVerification);
          setIsScannerOpen(true);
        }}
      />
      <LectureReminderModal
        info={lectureReminder}
        navigation={navigation}
        onClose={() => setLectureReminder(null)}
      />
    </>
  );
};
const TAB_BAR_WIDTH = 440;

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  mainWrapper: {
    flex: 1,
    paddingHorizontal: 15,
  },
  headerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    marginHorizontal: -15,
    marginBottom: 15,
  },
  postsDiv: {
    position: 'relative',
  },
  headerContainerDiv: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerProfilePic: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  fab: {
    position: 'absolute',
    right: 20,
    backgroundColor: PRIMARY_COLOR,
    bottom: 80,
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    zIndex: 100,
  },
  fabLower: {
    position: 'static',
    bottom: 20,
    right: 20,
    backgroundColor: PRIMARY_COLOR,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    zIndex: 100,
  },
  container: {
    flex: 1,
    position: 'relative',
    width: '100%',
  },
  headerFrame: {
    width: '100%',
    maxWidth: 1280,
    alignSelf: 'center',
  },
  centerContent: {
    flex: 1,
    paddingBottom: 90,
  },
  page: {
    flex: 1,
    width: '100%',
  },
  pageContent: {
    flex: 1,
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
  },
  feedPageContent: {
    maxWidth: 760,
  },
  classroomPageContent: {
    maxWidth: 1000,
  },
  iconBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    position: 'absolute',
    bottom: 8,
    left: 18,
    right: 18,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    borderRadius: 25,
    borderWidth: 1,
    zIndex: 90,
    padding: 2,
  },
  desktopIconBar: {
    height: 62,
    bottom: 16,
    borderRadius: 31,
    padding: 4,
  },
  iconItem: {
    alignItems: 'center',
    flex: 1,
    borderRadius: 25,
    justifyContent: 'center',
  },
  desktopIconItem: {
    flexDirection: 'row',
    gap: 8,
  },
  desktopTabLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  activeIconLabel: {
    fontWeight: 'bold',
    fontSize: 11,
    color: PRIMARY_COLOR,
    marginTop: 4,
  },
  header: {
    marginTop: 5,
    fontSize: 35,
    fontWeight: 700,
    color: '#222',
  },
  newPostsBanner: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    zIndex: 100,
    elevation: 5,
  },
  newPostsText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
});
export default HomeScreen;
