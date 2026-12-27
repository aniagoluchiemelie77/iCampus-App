import React, {
  useState,
  useEffect,
  useContext,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Image,
  ScrollView,
} from 'react-native';
import moment from 'moment';
import { useTheme } from '../context/ThemeContext';
import { useCameraPermission } from 'react-native-vision-camera';
import {
  LivenessCamera,
  LivenessCameraHandle,
  LivenessProgress,
  LivenessResult,
} from '../components/LivenessCamera';
import RNFS from 'react-native-fs';
import Toast from 'react-native-toast-message';
import BleManager from 'react-native-ble-manager';
import { useAppSelector } from '../hooks/hooks';
import { SocketContext } from '../hooks/useSocket';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { StackScreenProps } from '@react-navigation/stack';
import { RootStackParamList } from '../../App';
import { formatTime } from '../utils/durationFormatter';
import { precheckSelfie } from '../utils/facePrecheck';
import { verifyFacialIdentity } from '../api/localPostApis';
import { getCourseDetailsForOngoingLecture } from '../api/localGetApis';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import { CustomButton } from '../assets/components/AppUIComponents';
import { PageHeader } from '../components/PageHeader';
import { AttendanceWebNotice } from '../components/AttendanceWebNotice';
import { FaceScanRing } from '../components/FaceScanRing';
import { resolveLectureTime } from '../utils/lectureTime';
import {
  BLE_ATTENDANCE_SUPPORTED,
  ensureBluetoothOn,
  ensureBluetoothPermissions,
  isLectureBeacon,
  isRotatingBeaconName,
  startBleManager,
} from '../utils/attendance';
import { useLocationServices } from '../hooks/useLocationService';

// After this many on-device rejections the photo goes to the server anyway,
// so a detector misread (bad light, glasses) can't lock a student out.
const MAX_LOCAL_FACE_REJECTIONS = 2;
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CIRCLE_SIZE = Math.min(SCREEN_WIDTH - 32 - 52, 250);
const SEARCH_SECONDS = 180;
const SCAN_BURST_SECONDS = 12;
const SUBMIT_TIMEOUT_MS = 20000;
// Rotating beacon names change every 30s; keep the most recent few.
const MAX_HEARD_CODES = 8;

// Share of the ring each part of the check fills.
const WEIGHT = { liveness: 0.6, signal: 0.15, match: 0.15, recorded: 0.1 };

type Props = StackScreenProps<RootStackParamList, 'StudentAttendanceScanner'>;

type Stage =
  | 'idle'
  | 'preparing'
  | 'scanning' // camera liveness check + Bluetooth search, side by side
  | 'verifying' // matching the selfie with the school photo
  | 'waitingSignal' // face confirmed, still looking for the class signal
  | 'submitting'
  | 'success'
  | 'notFound'
  | 'error';

const SHORT_INSTRUCTION: Record<string, string> = {
  blink: 'Blink slowly',
  turn: 'Turn your head',
  smile: 'Smile',
};

export const StudentAttendanceScanner = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const { lecture } = route.params;
  const user = useAppSelector(state => state.user);
  const socketContext = useContext(SocketContext);
  const { hasPermission, requestPermission } = useCameraPermission();

  const [stage, setStage] = useState<Stage>('idle');
  const stageRef = useRef<Stage>(stage);
  stageRef.current = stage;
  const [errorMessage, setErrorMessage] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(SEARCH_SECONDS);
  const [liveness, setLiveness] = useState<LivenessProgress | null>(null);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [signalFound, setSignalFound] = useState(false);
  const [faceMatched, setFaceMatched] = useState(false);
  // What the success screen summarises.
  const [receipt, setReceipt] = useState<{
    at: Date;
    alreadyMarked: boolean;
    liveness: LivenessResult;
  } | null>(null);
  const [course, setCourse] = useState<{ code?: string; title?: string }>(
    () => {
      const populated = (lecture as any).courseId;
      return typeof populated === 'object' && populated
        ? { code: populated.courseCode, title: populated.courseTitle }
        : {};
    },
  );
  const { getLocation } = useLocationServices({ prompt: true });

  const cameraRef = useRef<LivenessCameraHandle>(null);
  const localFaceRejectionsRef = useRef(0);
  const submitTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Proof from the face match, and beacon names heard in the room.
  const identityRef = useRef<{
    proof: string;
    liveness: LivenessResult;
  } | null>(null);
  const heardBeaconsRef = useRef<Map<string, number>>(new Map());
  const signalFoundRef = useRef(false);

  // ---- Course details (title and code for the info card) ------------------
  useEffect(() => {
    if (course.code || course.title) return;
    const courseId =
      typeof lecture.courseId === 'string' ? lecture.courseId : null;
    if (!courseId) return;
    const controller = new AbortController();
    getCourseDetailsForOngoingLecture({ courseId, signal: controller.signal })
      .then(result => {
        const data: any = result?.data;
        if (result?.success && data)
          setCourse({ code: data.courseCode, title: data.courseTitle });
      })
      .catch(() => {});
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lecture.courseId]);

  // ---- Helpers -------------------------------------------------------------
  const stopScan = () => BleManager.stopScan().catch(() => {});

  const resetCheck = () => {
    identityRef.current = null;
    heardBeaconsRef.current = new Map();
    signalFoundRef.current = false;
    localFaceRejectionsRef.current = 0;
    setSignalFound(false);
    setFaceMatched(false);
    setReceipt(null);
    setPhotoUri(null);
    setLiveness(null);
    setIsProcessingAI(false);
  };

  const fail = useCallback((message: string) => {
    stopScan();
    setIsProcessingAI(false);
    setErrorMessage(message);
    setStage('error');
  }, []);

  // ---- Submit --------------------------------------------------------------
  const submit = useCallback(async () => {
    const identity = identityRef.current;
    if (!identity || !signalFoundRef.current) return;
    stopScan();
    setStage('submitting');
    if (!socketContext?.socket) {
      fail('You are offline. Check your connection and try again.');
      return;
    }
    // Newest first; the server accepts any code from the last ~2 minutes.
    const beaconCodes = [...heardBeaconsRef.current.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
    const studentLocation = await getLocation();
    socketContext.socket.emit('student_mark_attendance', {
      lectureId: lecture.id,
      identityProof: identity.proof,
      beaconCodes,
      studentLocation,
      identityCheck: { method: 'selfie', liveness: identity.liveness },
    });
    if (submitTimeout.current) clearTimeout(submitTimeout.current);
    submitTimeout.current = setTimeout(() => {
      if (stageRef.current === 'submitting') {
        fail(
          'The server did not respond. Check your connection and try again.',
        );
      }
    }, SUBMIT_TIMEOUT_MS);
  }, [socketContext, lecture.id, fail, getLocation]);

  // ---- Identity (selfie) ---------------------------------------------------
  const handleSelfieCaptured = async (
    photoPath: string,
    result: LivenessResult,
  ) => {
    if (isProcessingAI) return;
    setIsProcessingAI(true);
    try {
      // 512px is plenty for a face match and uploads ~2.5x faster than 800px.
      const resized = await ImageResizer.createResizedImage(
        photoPath,
        512,
        512,
        'JPEG',
        75,
      );
      // Instant on-device check; keeps the camera running for a retake.
      if (localFaceRejectionsRef.current < MAX_LOCAL_FACE_REJECTIONS) {
        const precheck = precheckSelfie(resized.uri || resized.path);
        if (!precheck.ok) {
          localFaceRejectionsRef.current += 1;
          setIsProcessingAI(false);
          Toast.show({
            type: 'info',
            text1: 'Let’s try that again',
            text2: precheck.message,
          });
          setCameraAttempt(a => a + 1);
          return;
        }
      }
      setPhotoUri(resized.uri || `file://${resized.path}`);
      setStage('verifying');
      const base64Image = await RNFS.readFile(resized.path, 'base64');
      const match = await verifyFacialIdentity(
        base64Image,
        user.schoolAvatarUrl!,
        undefined,
        {
          lectureId: String(lecture.id),
          liveness: result,
        },
      );
      setIsProcessingAI(false);
      if (stageRef.current !== 'verifying') return; // cancelled meanwhile
      if (!match.verified) {
        fail(
          match.isError
            ? match.message ||
                'Face verification timed out. Check your connection and try again.'
            : match.message ||
                'We could not match your face to your school photo. Try again in good light.',
        );
        return;
      }
      if (!match.attendanceProof) {
        fail(
          'Your identity was confirmed, but the server is out of date. Try again shortly.',
        );
        return;
      }
      identityRef.current = { proof: match.attendanceProof, liveness: result };
      setFaceMatched(true);
      if (signalFoundRef.current) submit();
      else setStage('waitingSignal');
    } catch (error) {
      setIsProcessingAI(false);
      if (stageRef.current === 'scanning' || stageRef.current === 'verifying') {
        setStage('scanning');
        setPhotoUri(null);
        setCameraAttempt(a => a + 1);
        Toast.show({
          type: 'error',
          text1: 'Camera error',
          text2: 'Could not take the photo. Try again.',
        });
      }
    }
  };

  // ---- Bluetooth -----------------------------------------------------------
  const scanBurst = () =>
    BleManager.scan({
      // Scan all nearby BLE advertisements as a fallback. Some Android
      // peripheral implementations do not expose/retain the service UUID in
      // the advertisement even though the local device name is broadcast.
      serviceUUIDs: [],
      seconds: SCAN_BURST_SECONDS,
      // The rotating beacon changes its name on the same device, so keep
      // receiving adverts from devices already seen.
      allowDuplicates: true,
    }).catch(err => console.warn('BLE scan error', err));

  const isSearching = (s: Stage) =>
    s === 'scanning' || s === 'verifying' || s === 'waitingSignal';

  const start = async () => {
    resetCheck();
    setStage('preparing');
    if (!hasPermission) {
      const granted = await requestPermission();
      if (!granted) {
        fail(
          'Camera access is needed to confirm it’s you. Allow it in Settings and try again.',
        );
        return;
      }
    }
    const allowed = await ensureBluetoothPermissions('scan');
    if (!allowed) return setStage('idle');
    const on = await ensureBluetoothOn(
      'iCampus needs it to find your lecturer’s signal in the room.',
    );
    if (!on) return setStage('idle');
    setSecondsLeft(SEARCH_SECONDS);
    setCameraAttempt(a => a + 1);
    setStage('scanning');
    scanBurst();
  };

  const cancel = () => {
    stopScan();
    resetCheck();
    setStage('idle');
  };

  // Countdown while the class signal hasn't been found.
  useEffect(() => {
    if (!isSearching(stage) || signalFound) return;
    if (secondsLeft <= 0) {
      stopScan();
      setStage('notFound');
      return;
    }
    const t = setTimeout(() => setSecondsLeft(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [stage, secondsLeft, signalFound]);

  useEffect(() => {
    startBleManager().catch(() => {});
    const discover = BleManager.onDiscoverPeripheral((peripheral: any) => {
      if (!isSearching(stageRef.current)) return;
      const advertising = peripheral?.advertising || {};
      const name: string | undefined =
        peripheral?.name ||
        advertising.localName ||
        advertising.kCBAdvDataLocalName ||
        advertising.deviceName ||
        peripheral?.advertisedName;
      // The scan only returns devices advertising the iCampus service. A
      // rotating name can't be tied to a lecture here; the server checks it.
      const legacyMatch = isLectureBeacon(name, lecture.id);
      const rotating = isRotatingBeaconName(name);
      if (name && !legacyMatch && !rotating) return;
      if (rotating && name) {
        const heard = heardBeaconsRef.current;
        heard.set(name.trim(), Date.now());
        if (heard.size > MAX_HEARD_CODES) {
          const oldest = [...heard.entries()].sort((a, b) => a[1] - b[1])[0][0];
          heard.delete(oldest);
        }
      }
      if (!signalFoundRef.current) {
        signalFoundRef.current = true;
        setSignalFound(true);
        if (identityRef.current && stageRef.current === 'waitingSignal')
          submit();
      }
    });
    // Each native scan ends after a few seconds; keep listening (for fresh
    // rotating codes too) until the check is submitted.
    const stopped = BleManager.onStopScan(() => {
      if (isSearching(stageRef.current)) scanBurst();
    });
    return () => {
      discover.remove();
      stopped.remove();
      stopScan();
      if (submitTimeout.current) clearTimeout(submitTimeout.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lecture.id, submit]);

  // ---- Server responses ----------------------------------------------------
  useEffect(() => {
    const socket = socketContext?.socket;
    if (!socket) return;
    const onSuccess = (payload: any) => {
      if (submitTimeout.current) clearTimeout(submitTimeout.current);
      setReceipt({
        at: new Date(),
        alreadyMarked: /already/i.test(String(payload?.message || '')),
        liveness: identityRef.current?.liveness ?? 'passed',
      });
      setStage('success');
    };
    const onError = (err: any) => {
      if (stageRef.current !== 'submitting') return;
      if (submitTimeout.current) clearTimeout(submitTimeout.current);
      const message = typeof err === 'string' ? err : err?.message;
      fail(
        message === 'Attendance session is no longer active.'
          ? 'Attendance isn’t open for this lecture right now. Ask your lecturer to start (or reopen) it.'
          : message || 'Could not confirm your attendance.',
      );
    };
    socket.on('attendance_success', onSuccess);
    socket.on('error', onError);
    return () => {
      socket.off('attendance_success', onSuccess);
      socket.off('error', onError);
    };
  }, [socketContext, fail]);

  // ---- Derived UI ------------------------------------------------------------
  const livenessShare =
    faceMatched || stage === 'verifying'
      ? 1
      : stage === 'scanning'
        ? (liveness?.fraction ?? 0)
        : 0;
  const progress =
    stage === 'success'
      ? 1
      : WEIGHT.liveness * livenessShare +
        (signalFound ? WEIGHT.signal : 0) +
        (faceMatched ? WEIGHT.match : 0);
  const showProgress = !['idle', 'preparing', 'notFound', 'error'].includes(
    stage,
  );

  const ringColor =
    stage === 'error' || stage === 'notFound'
      ? colors.criticalSeverity
      : stage === 'scanning' && liveness?.hint
        ? colors.pendingDelivery
        : colors.primary;

  const instruction = (() => {
    switch (stage) {
      case 'idle':
        return 'Ready to check in';
      case 'preparing':
        return 'Getting ready…';
      case 'scanning':
        if (isProcessingAI) return 'Hold still…';
        if (!liveness) return 'Look into the circle';
        if (liveness.manualMode) return 'Tap the button to take a selfie';
        if (liveness.challenge)
          return SHORT_INSTRUCTION[liveness.challenge] || liveness.instruction;
        return liveness.phase === 'searching'
          ? 'Look into the circle'
          : 'Look straight ahead';
      case 'verifying':
        return 'Checking it’s you…';
      case 'waitingSignal':
        return 'Finding your class signal…';
      case 'submitting':
        return 'Recording your attendance…';
      case 'success':
        return receipt?.alreadyMarked
          ? 'You’re already checked in'
          : 'Attendance recorded';
      case 'notFound':
        return 'Class signal not found';
      case 'error':
        return 'Couldn’t confirm attendance';
    }
  })();
  const subText =
    stage === 'scanning'
      ? (liveness?.hint ?? (liveness?.challenge ? liveness.instruction : null))
      : stage === 'error'
        ? errorMessage
        : stage === 'idle'
          ? 'You’ll take a quick live selfie while your phone finds the class signal.'
          : stage === 'waitingSignal'
            ? 'Stay close to your lecturer with Bluetooth on.'
            : stage === 'success'
              ? receipt?.alreadyMarked
                ? `Your attendance for ${course.code || lecture.topicName} was already on record. Nothing else to do.`
                : `You’re marked present for ${course.code || lecture.topicName}. Your lecturer can see your check-in now.`
              : null;
  const showTurnArrows =
    stage === 'scanning' && liveness?.challenge === 'turn' && !isProcessingAI;

  const lectureDate = useMemo(() => {
    const start =
      resolveLectureTime(lecture, 'start') ||
      (lecture.date ? new Date(lecture.date as any) : null);
    return start && !isNaN(start.getTime())
      ? moment(start).format('ddd, D MMM YYYY · h:mm A')
      : null;
  }, [lecture]);

  const goHome = () =>
    navigation.navigate('Home', { activeTab: 'classroom' } as any);

  // ---- Circle content --------------------------------------------------------
  const renderCircle = () => {
    if (stage === 'scanning' && hasPermission) {
      return (
        <>
          <LivenessCamera
            key={cameraAttempt}
            ref={cameraRef}
            chromeless
            style={StyleSheet.absoluteFill}
            isActive={stage === 'scanning'}
            busy={isProcessingAI}
            onProgress={setLiveness}
            onCaptured={handleSelfieCaptured}
            onFailed={message => fail(message)}
          />
          {isProcessingAI && (
            <View style={styles.circleOverlay}>
              <ActivityIndicator color="#fff" size="large" />
            </View>
          )}
        </>
      );
    }
    if (
      photoUri &&
      (stage === 'verifying' ||
        stage === 'waitingSignal' ||
        stage === 'submitting' ||
        stage === 'success')
    ) {
      return (
        <>
          <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} />
          <View style={styles.circleOverlay}>
            {stage === 'success' ? (
              <View
                style={[
                  styles.successBadge,
                  { backgroundColor: colors.primary },
                ]}
              >
                <MaterialIcons name="check" size={56} color="#fff" />
              </View>
            ) : (
              <ActivityIndicator color="#fff" size="large" />
            )}
          </View>
        </>
      );
    }
    const icon =
      stage === 'success'
        ? 'check-circle'
        : stage === 'notFound'
          ? 'bluetooth-disabled'
          : stage === 'error'
            ? 'sync-problem'
            : 'face';
    return (
      <View
        style={[
          styles.placeholder,
          { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        {stage === 'preparing' ? (
          <ActivityIndicator color={colors.primary} size="large" />
        ) : (
          <MaterialIcons
            name={icon}
            size={88}
            color={
              stage === 'error' || stage === 'notFound'
                ? colors.criticalSeverity
                : colors.primary
            }
          />
        )}
      </View>
    );
  };

  // ---- Bluetooth status row ----------------------------------------------------
  const bleStatus = (() => {
    if (stage === 'success')
      return { icon: 'verified', text: 'Checked in', color: colors.primary };
    if (signalFound)
      return {
        icon: 'bluetooth-connected',
        text: 'Class signal found',
        color: colors.primary,
      };
    if (isSearching(stage))
      return {
        icon: 'bluetooth-searching',
        text: `Searching · ${formatTime(secondsLeft)}`,
        color: colors.primary,
      };
    if (stage === 'notFound')
      return {
        icon: 'bluetooth-disabled',
        text: 'Not found',
        color: colors.criticalSeverity,
      };
    return { icon: 'bluetooth', text: 'Not started', color: colors.text };
  })();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <PageHeader title="Mark Attendance" />
      {!BLE_ATTENDANCE_SUPPORTED ? (
        <View style={styles.webNotice}>
          <AttendanceWebNotice role="student" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
        >
          {/* Camera in a ring that fills as the check completes. */}
          <View style={styles.ringWrap}>
            <FaceScanRing
              size={CIRCLE_SIZE}
              progress={showProgress ? progress : stage === 'success' ? 1 : 0}
              color={ringColor}
              trackColor={colors.primary + '26'}
              label={
                showProgress ? `${Math.round(progress * 100)}%` : undefined
              }
            >
              {renderCircle()}
            </FaceScanRing>
          </View>

          {/* Instruction */}
          <View style={styles.instructionRow} accessibilityLiveRegion="polite">
            {showTurnArrows && (
              <MaterialIcons
                name="keyboard-double-arrow-left"
                size={28}
                color={colors.primary}
              />
            )}
            <Text
              style={[
                styles.instruction,
                { color: colors.textDarker, textDecorationColor: ringColor },
              ]}
            >
              {instruction}
            </Text>
            {showTurnArrows && (
              <MaterialIcons
                name="keyboard-double-arrow-right"
                size={28}
                color={colors.primary}
              />
            )}
          </View>
          {!!subText && (
            <Text style={[styles.sub, { color: colors.text }]}>{subText}</Text>
          )}

          {stage === 'notFound' && (
            <View style={styles.tips}>
              {[
                'Make sure your lecturer has started attendance.',
                'Move closer to the lecturer’s phone.',
                'Turn Bluetooth off and on, then try again.',
              ].map(tip => (
                <View key={tip} style={styles.tipRow}>
                  <MaterialIcons
                    name="chevron-right"
                    size={18}
                    color={colors.primary}
                  />
                  <Text style={[styles.tipText, { color: colors.text }]}>
                    {tip}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Actions */}
          {(stage === 'idle' || stage === 'preparing') && (
            <CustomButton
              title={
                stage === 'preparing' ? 'Getting ready…' : 'Start check-in'
              }
              iconName="how-to-reg"
              isLoading={stage === 'preparing'}
              disabled={stage === 'preparing'}
              style={styles.primaryBtn}
              onPress={start}
            />
          )}
          {stage === 'scanning' && liveness?.manualMode && !isProcessingAI && (
            <CustomButton
              title="Take selfie"
              iconName="photo-camera"
              style={styles.primaryBtn}
              onPress={() => cameraRef.current?.capture()}
            />
          )}
          {(stage === 'error' || stage === 'notFound') && (
            <CustomButton
              title="Try again"
              iconName="refresh"
              style={styles.primaryBtn}
              onPress={start}
            />
          )}
          {stage === 'success' && receipt && (
            <View
              style={[
                styles.receipt,
                {
                  borderColor: colors.primary + '33',
                  backgroundColor: colors.primary + '0D',
                },
              ]}
            >
              {[
                {
                  icon: 'face',
                  title: 'Identity confirmed',
                  detail:
                    receipt.liveness === 'passed'
                      ? 'Live selfie matched your school photo'
                      : 'Selfie matched your school photo',
                },
                {
                  icon: 'bluetooth-connected',
                  title: 'In the lecture room',
                  detail: 'Found your lecturer’s class signal nearby',
                },
                {
                  icon: 'schedule',
                  title: receipt.alreadyMarked
                    ? 'Already on record'
                    : 'Checked in',
                  detail: moment(receipt.at).format('h:mm A · ddd, D MMM YYYY'),
                },
              ].map(row => (
                <View key={row.title} style={styles.receiptRow}>
                  <View
                    style={[
                      styles.receiptIcon,
                      { backgroundColor: colors.primary + '1A' },
                    ]}
                  >
                    <MaterialIcons
                      name={row.icon}
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        styles.receiptTitle,
                        { color: colors.textDarker },
                      ]}
                    >
                      {row.title}
                    </Text>
                    <Text
                      style={[styles.receiptDetail, { color: colors.text }]}
                    >
                      {row.detail}
                    </Text>
                  </View>
                  <MaterialIcons
                    name="check-circle"
                    size={18}
                    color={colors.primary}
                  />
                </View>
              ))}
            </View>
          )}
          {stage === 'success' && (
            <CustomButton
              title="Back to classroom"
              iconName="arrow-forward"
              style={styles.primaryBtn}
              onPress={goHome}
            />
          )}
          {isSearching(stage) && (
            <TouchableOpacity
              onPress={cancel}
              style={styles.linkBtn}
              accessibilityRole="button"
            >
              <Text style={[styles.linkText, { color: colors.primary }]}>
                Cancel
              </Text>
            </TouchableOpacity>
          )}

          {/* BLE attendance details */}
          <View
            style={[
              styles.card,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={[styles.cardLabel, { color: colors.primary }]}>
                BLE Attendance
              </Text>
              <View
                style={[
                  styles.statusChip,
                  { backgroundColor: bleStatus.color + '1A' },
                ]}
              >
                <MaterialIcons
                  name={bleStatus.icon}
                  size={14}
                  color={bleStatus.color}
                />
                <Text style={[styles.statusText, { color: bleStatus.color }]}>
                  {bleStatus.text}
                </Text>
              </View>
            </View>
            <Text
              style={[styles.courseTitle, { color: colors.textDarker }]}
              numberOfLines={2}
            >
              {course.title || lecture.topicName}
            </Text>
            {!!course.code && (
              <Text style={[styles.courseCode, { color: colors.text }]}>
                {course.code}
              </Text>
            )}
            {!!course.title && lecture.topicName !== course.title && (
              <Text
                style={[styles.topic, { color: colors.text }]}
                numberOfLines={2}
              >
                {lecture.topicName}
              </Text>
            )}
            <View
              style={[
                styles.divider,
                { backgroundColor: colors.primary + '1A' },
              ]}
            />
            <DetailRow
              icon="place"
              label="Venue"
              value={lecture.location || '—'}
              colors={colors}
            />
            <DetailRow
              icon="event"
              label="Date"
              value={lectureDate || '—'}
              colors={colors}
            />
          </View>
        </ScrollView>
      )}
    </View>
  );
};

const DetailRow = ({
  icon,
  label,
  value,
  colors,
}: {
  icon: string;
  label: string;
  value: string;
  colors: any;
}) => (
  <View style={styles.detailRow}>
    <MaterialIcons name={icon} size={18} color={colors.primary} />
    <Text style={[styles.detailLabel, { color: colors.text }]}>{label}</Text>
    <Text
      style={[styles.detailValue, { color: colors.textDarker }]}
      numberOfLines={2}
    >
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  webNotice: { flex: 1, justifyContent: 'center', paddingHorizontal: 16 },
  body: { paddingHorizontal: 16, paddingBottom: 32, paddingTop: 8 },
  ringWrap: { alignItems: 'center', marginTop: 4 },
  circleOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  placeholder: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
    minHeight: 34,
  },
  instruction: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    textDecorationLine: 'underline',
    flexShrink: 1,
  },
  sub: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    opacity: 0.85,
    lineHeight: 20,
    paddingHorizontal: 8,
  },
  tips: { gap: 8, marginTop: 14 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tipText: { flex: 1, fontSize: 14, lineHeight: 20 },
  primaryBtn: { height: 54, borderRadius: 27, marginTop: 20 },
  linkBtn: {
    alignSelf: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 6,
  },
  linkText: { fontSize: 14.5, fontWeight: '700' },
  card: { borderRadius: 18, padding: 16, marginTop: 24 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  courseTitle: { fontSize: 18, fontWeight: '800' },
  courseCode: { fontSize: 14, fontWeight: '700', marginTop: 2, opacity: 0.85 },
  topic: { fontSize: 13.5, marginTop: 4, opacity: 0.8 },
  divider: { height: 1, marginVertical: 12 },
  successBadge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receipt: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 12,
    marginTop: 18,
  },
  receiptRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  receiptIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptTitle: { fontSize: 14.5, fontWeight: '700' },
  receiptDetail: { fontSize: 13, marginTop: 1, opacity: 0.8 },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  detailLabel: { width: 52, fontSize: 13.5, opacity: 0.8 },
  detailValue: { flex: 1, fontSize: 14, fontWeight: '600' },
});
