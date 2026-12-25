import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { useLiveSession } from '../hooks/useLiveSession';
import { LecturerLiveClassSession } from '../components/LecturerLiveClassSession';
import { StudentLiveClassSession } from '../components/StudentLiveClassSession';
import { AccessDeniedScreen } from '../components/AccessDeniedScreen';
import Toast from 'react-native-toast-message';
import { submitOnlineClassAttendanceAPI } from '../api/localPostApis';
import { searchUsers } from '../api/localGetApis';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { CustomButton } from '../assets/components/AppUIComponents';
import { useLiveClass } from '../context/LiveClassContext';
import { LiveMiniPlayerCard } from '../components/liveClassComponents';
import {
  fetchMeetingGuestRequestStatus,
  requestMeetingGuestAccess,
} from '../api/meetingGuestApis';

// Students count as present after this long in the class (or at the end).
const ATTENDANCE_AFTER_MS = 10 * 60 * 1000;

const LoadingScreen = () => {
  const { colors } = useTheme();
  return (
    <View style={[styles.centered, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.subContainer,
          { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Initializing Class Session...
        </Text>
      </View>
    </View>
  );
};

/**
 * The route only anchors the class: the class itself is rendered by
 * LiveClassProvider above the navigator, full screen while this route is
 * focused and as a floating mini player once the user moves elsewhere.
 */
export const LiveClassSessions = ({ route }: any) => {
  const { colors } = useTheme();
  const { startLiveClass, setExpanded } = useLiveClass();
  const lectureId: string = route.params?.lectureId;
  const guestInviteToken: string | undefined = route.params?.guestInviteToken;
  // Some entry points (ongoing-lecture modal, /lectures/ongoing) pass the
  // populated course object here; the loaders need the id string.
  const rawCourseId = route.params?.courseId;
  const courseId: string =
    rawCourseId && typeof rawCourseId === 'object'
      ? rawCourseId.courseId || rawCourseId.id || ''
      : String(rawCourseId || '');

  useFocusEffect(
    useCallback(() => {
      if (guestInviteToken) return () => setExpanded(false);
      if (lectureId) startLiveClass({ lectureId, courseId });
      return () => setExpanded(false);
    }, [lectureId, courseId, guestInviteToken, startLiveClass, setExpanded]),
  );

  if (guestInviteToken && lectureId) {
    return (
      <GuestMeetingLobby
        lectureId={lectureId}
        inviteToken={guestInviteToken}
      />
    );
  }
  return <View style={[styles.container, { backgroundColor: colors.background }]} />;
};

const GuestMeetingLobby = ({
  lectureId,
  inviteToken,
}: {
  lectureId: string;
  inviteToken: string;
}) => {
  const { colors } = useTheme();
  const { startLiveClass } = useLiveClass();
  const [displayName, setDisplayName] = useState('');
  const [requestToken, setRequestToken] = useState('');
  const [status, setStatus] = useState<'idle' | 'requesting' | 'waiting' | 'joining' | 'denied' | 'error'>('idle');
  const [error, setError] = useState('');
  const checkingRef = useRef(false);

  const requestAccess = async () => {
    if (!displayName.trim() || status === 'requesting') return;
    setStatus('requesting');
    setError('');
    try {
      const result = await requestMeetingGuestAccess({
        lectureId,
        inviteToken,
        displayName: displayName.trim(),
      });
      setRequestToken(result.requestToken);
      setStatus('waiting');
    } catch (requestError: any) {
      setStatus('error');
      setError(requestError?.message || 'Could not request access.');
    }
  };

  useEffect(() => {
    if (!requestToken || status !== 'waiting') return;
    let active = true;
    const checkStatus = async () => {
      if (checkingRef.current) return;
      checkingRef.current = true;
      try {
        const result = await fetchMeetingGuestRequestStatus(requestToken);
        if (!active) return;
        if (result.status === 'approved' && result.sessionToken) {
          setStatus('joining');
          startLiveClass({
            lectureId,
            courseId: '',
            guestToken: result.sessionToken,
          });
        } else if (result.status === 'denied' || result.status === 'removed') {
          setStatus('denied');
        }
      } catch (pollError: any) {
        if (active) {
          setStatus('error');
          setError(pollError?.message || 'Could not check the approval status.');
        }
      } finally {
        checkingRef.current = false;
      }
    };
    checkStatus();
    const timer = setInterval(checkStatus, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [requestToken, status, lectureId, startLiveClass]);

  return (
    <View style={[styles.container, styles.guestLobby, { backgroundColor: colors.background }]}>
      <View style={[styles.guestCard, { backgroundColor: colors.backgroundSecondary }]}>
        <MaterialIcons name="video-call" size={42} color={colors.primary} />
        <Text style={[styles.guestTitle, { color: colors.textDarker }]}>
          Join this meeting
        </Text>
        <Text style={[styles.loadingText, { color: colors.text }]}>
          You can join without an iCampus account. The host must approve your request.
        </Text>
        {status === 'idle' || status === 'requesting' || status === 'error' ? (
          <>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your name"
              placeholderTextColor={colors.text + '99'}
              maxLength={60}
              autoCapitalize="words"
              style={[
                styles.guestNameInput,
                { color: colors.textDarker, borderColor: colors.border, backgroundColor: colors.background },
              ]}
            />
            {error ? <Text style={styles.guestError}>{error}</Text> : null}
            <TouchableOpacity
              disabled={!displayName.trim() || status === 'requesting'}
              onPress={requestAccess}
              style={[
                styles.guestJoinButton,
                { backgroundColor: colors.primary },
                (!displayName.trim() || status === 'requesting') && { opacity: 0.6 },
              ]}
            >
              {status === 'requesting' ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.guestJoinButtonText}>Request to join</Text>
              )}
            </TouchableOpacity>
          </>
        ) : (
          <Text style={[styles.guestStatus, { color: colors.primary }]}>
            {status === 'waiting'
              ? 'Waiting for the host to approve your request…'
              : status === 'denied'
                ? 'The host declined this request.'
                : 'Approved. Connecting to the meeting…'}
          </Text>
        )}
      </View>
    </View>
  );
};

export const LiveClassSessionHost = ({
  lectureId,
  courseId,
  guestToken,
  minimized,
}: {
  lectureId: string;
  courseId: string;
  guestToken?: string;
  minimized: boolean;
}) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const { expand, endLiveClass } = useLiveClass();
  const [lecturerUser, setLecturerUser] = useState<any | null>(null);
  const attendanceSavedRef = useRef(false);

  const {
    user,
    course,
    lecture,
    exceptions,
    socket,
    loading,
    loadError,
    isConnected,
    joinState,
    fetchLiveSessionData,
    isGuest,
  } = useLiveSession(lectureId, courseId, guestToken);

  const isLecturer = useMemo(() => {
    if (!user?.uid) return false;
    const isCourseLecturer = course?.lecturerIds?.includes(user.uid);
    const isLectureHost = lecture?.hostId === user.uid;
    return !!(isCourseLecturer || isLectureHost);
  }, [course?.lecturerIds, lecture?.hostId, user?.uid]);
  const isSchoolCourse = useMemo(() => {
    return (
      Array.isArray(course?.studentsEnrolled) &&
      course.studentsEnrolled.length > 0
    );
  }, [course?.studentsEnrolled]);
  const isHost = useMemo(() => {
    if (!user?.uid || !lecture?.hostId) return false;
    return lecture.hostId === user.uid;
  }, [lecture?.hostId, user?.uid]);
  const isStudent = useMemo(() => {
    if (!user?.uid) return false;
    return !!course?.studentsEnrolled?.includes(user.uid);
  }, [course?.studentsEnrolled, user?.uid]);
  const isEnrolled = useMemo(() => {
    if (!user?.uid || !course?.studentsEnrolled) return false;
    return course.studentsEnrolled.includes(user.uid);
  }, [course?.studentsEnrolled, user?.uid]);
  const canJoin = useMemo(() => {
    if (!lecture || !user?.uid) return false;
    const isOpenMeeting =
      !lecture.courseId && lecture.allowExternalGuests !== true;
    const isInstitutionalOnline =
      !!lecture.courseId && lecture.lectureType === 'Online';
    const isInstitutionalClass = !!lecture.courseId;
    if (isInstitutionalClass && !isInstitutionalOnline) return false;
    return (
      (isGuest ||
        isHost ||
        isOpenMeeting ||
        (!!course && (isEnrolled || isLecturer))) &&
      lecture.status !== 'cancelled' &&
      lecture.status !== 'completed'
    );
  }, [isHost, isEnrolled, isLecturer, lecture, course, user?.uid, isGuest]);

  const hostData = useMemo(() => {
    const activeHostUser = isHost ? user : lecturerUser;

    if (!activeHostUser) return null;

    return {
      ...activeHostUser,
      displayName:
        [activeHostUser.firstname, activeHostUser.lastname]
          .filter(Boolean)
          .join(' ')
          .trim() ||
        activeHostUser.username ||
        (lecture?.courseId ? 'Lecturer' : 'Meeting host'),
      profilePic: activeHostUser?.profilePic || [],
      isMuted: lecture?.isLecturerMuted ?? false,
      isCameraOn: lecture?.isLecturerCameraOn ?? false,
      cameraStreamUrl: lecture?.location || lecture?.videoUrl,
    };
  }, [lecture, user, isHost, lecturerUser]);

  /**
   * Marks the student present once. Called after they've been in the class
   * for ATTENDANCE_AFTER_MS, or when the host ends it while they're in. Before,
   * attendance was only sent if the student was still on this screen at the
   * very end, so anyone who left a minute early got nothing.
   */
  const saveAttendance = useCallback(
    async (silent = false) => {
      if (attendanceSavedRef.current) return;
      const hasApprovedException = exceptions.some(
        ex =>
          ex.studentId === user?.uid &&
          ex.lectureId === lectureId &&
          ex.status === 'approved',
      );
      if (isLecturer || !isStudent || !isSchoolCourse || !user?.uid || hasApprovedException) {
        return;
      }
      attendanceSavedRef.current = true;
      try {
        const result = await submitOnlineClassAttendanceAPI({
          lectureId,
          courseId: (lecture?.courseId as any) || courseId,
          status: 'Present',
          checkData: [],
        });
        if (!result.success) {
          attendanceSavedRef.current = false;
          if (!silent) {
            Toast.show({ type: 'error', text1: 'Attendance not saved', text2: result.message });
          }
        } else if (!silent) {
          Toast.show({ type: 'success', text1: 'Attendance recorded' });
        }
      } catch (err) {
        attendanceSavedRef.current = false;
        console.error('iCampus: Failed to save attendance:', err);
      }
    },
    [isLecturer, isStudent, isSchoolCourse, user?.uid, lectureId, courseId, lecture?.courseId, exceptions],
  );

  // Present after staying in the live class for a while.
  useEffect(() => {
    if (!joinState.joined || !isStudent || lecture?.status === 'completed') return;
    const timer = setTimeout(() => saveAttendance(true), ATTENDANCE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [joinState.joined, isStudent, lecture?.status, saveAttendance]);

  useEffect(() => {
    if (!socket) return;

    const handleLectureEnded = (data: {
      lectureId: string;
      status: string;
      summary: any;
    }) => {
      if (data.lectureId === lecture?.id) {
        if (isSchoolCourse) {
          saveAttendance();
        }
        Toast.show({
          type: 'info',
          text1: 'Class Concluded',
          text2: `Session ended. Topic: ${data.summary?.topicName || lecture?.topicName}`,
        });
        endLiveClass();
        // From the mini player, leave the student wherever they are.
        if (!minimized) {
          if (isGuest) {
            navigation.navigate('Login');
          } else {
            navigation.navigate('Home', {
              activeTab: lecture?.courseId ? 'classroom' : 'home',
            });
          }
        }
      }
    };
    const handleServerError = (data: { action: string; message: string }) => {
      console.warn(`[LIVE_CLASS] ${data.action} failed: ${data.message}`);
    };

    socket.on('lecture_ended_by_host', handleLectureEnded);
    socket.on('error_response', handleServerError);

    return () => {
      socket.off('lecture_ended_by_host', handleLectureEnded);
      socket.off('error_response', handleServerError);
    };
  }, [socket, lecture?.id, lecture?.topicName, isSchoolCourse, saveAttendance, navigation, endLiveClass, minimized, isGuest]);
  useEffect(() => {
    const fetchHostData = async () => {
      const targetId = lecture?.hostId;
      try {
        if (!targetId || !user?.tier || !user?.usertype) return;

        const data = await searchUsers({
          uid: targetId,
          viewerTier: user.tier,
          viewerRole: user.usertype,
        });
        // The uid search returns a one-item array.
        setLecturerUser(Array.isArray(data) ? data[0] ?? null : data);
      } catch (err) {
        console.error('Failed to fetch host:', err);
      }
    };

    fetchHostData();
  }, [lecture?.hostId, user]);

  // Backing out of an error / access-denied screen closes the class: there
  // is nothing to keep running.
  const cannotEnter =
    !loading &&
    (!!loadError ||
      !lecture ||
      (!!lecture.courseId && !course) ||
      !user ||
      !canJoin);
  useEffect(() => {
    if (minimized && cannotEnter) endLiveClass();
  }, [minimized, cannotEnter, endLiveClass]);

  if (minimized && cannotEnter) return null;
  if (minimized && loading) {
    return (
      <LiveMiniPlayerCard
        title={lecture?.topicName || 'Live class'}
        isLive={false}
        onExpand={expand}
        video={<ActivityIndicator color="#fff" />}
        actions={[{ icon: 'close', onPress: endLiveClass }]}
      />
    );
  }

  // Order matters: never show "access denied" while data is still loading.
  if (loading) {
    return <LoadingScreen />;
  }
  if (loadError || !lecture || (!!lecture.courseId && !course) || !user) {
    return (
      <View
        style={[styles.centered, { backgroundColor: colors.background }]}
      >
        <View
          style={[
            styles.subContainer,
            { backgroundColor: colors.backgroundSecondary },
          ]}
        >
          <MaterialIcons name="wifi-off" size={44} color={colors.primary} />
          <Text style={[styles.errorTitle, { color: colors.textDarker }]}>
            Couldn't open this class
          </Text>
          <Text style={[styles.loadingText, { color: colors.text }]}>
            {loadError || 'The lecture details could not be loaded.'}
          </Text>
          <CustomButton
            title="Try Again"
            iconName="refresh"
            onPress={fetchLiveSessionData}
            style={styles.retryButton}
          />
        </View>
      </View>
    );
  }
  if (!canJoin) {
    const isOpenMeeting = !lecture.courseId;
    const requiresGuestApproval =
      isOpenMeeting && lecture.allowExternalGuests === true;
    return (
      <AccessDeniedScreen
        homeTab={isOpenMeeting ? 'home' : 'classroom'}
        homeLabel={isOpenMeeting ? 'Open Home' : 'Open my classroom'}
        {...(lecture.status === 'completed'
          ? {
              title: isOpenMeeting
                ? 'This meeting has ended'
                : 'This class has ended',
              icon: 'event-busy',
              reason: isOpenMeeting
                ? 'This meeting is over. Ask the host for another meeting link.'
                : 'This live session is over. Check the course page for any materials your lecturer shared.',
            }
          : {
              title: requiresGuestApproval
                ? 'Host approval required'
                : isOpenMeeting
                ? "You can't join this meeting"
                : "You can't join this class",
              reason: requiresGuestApproval
                ? 'The host enabled guest access with approval. Use the guest invitation link and wait for the host to admit you.'
                : isOpenMeeting
                ? 'Only signed-in users can join an open meeting.'
                : 'This live session is only open to its course.',
              tips: requiresGuestApproval
                ? ['Ask the host for the guest invitation link', 'Wait for host approval']
                : isOpenMeeting
                ? ['Make sure you are signed in', 'Check that the meeting has not ended']
                : [
                    'Make sure you are enrolled in this course',
                    'Hosts must be listed on the session',
                    'Signed in with the right account?',
                  ],
            })}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {!minimized && (!isConnected || !joinState.joined) && (
        <View
          style={[
            styles.connectionBanner,
            { backgroundColor: joinState.error ? '#E53935' : colors.primary },
          ]}
        >
          <ActivityIndicator size="small" color="#fff" />
          <Text style={styles.connectionBannerText}>
            {joinState.error ||
              (isConnected ? 'Joining class…' : 'Connecting to live server…')}
          </Text>
        </View>
      )}
      {isHost ? (
        <LecturerLiveClassSession
          lecture={lecture}
          socket={socket}
          joined={joinState.joined}
          minimized={minimized}
        />
      ) : (
        <StudentLiveClassSession
          lecture={lecture}
          lecturerLiveData={hostData}
          socket={socket}
          joined={joinState.joined}
          minimized={minimized}
          guestUser={isGuest ? user : undefined}
          guestToken={guestToken}
        />
      )}
    </View>
  );
};
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  subContainer: {
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    width: '100%',
  },
  loadingText: {
    fontSize: 14,
    marginTop: 12,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginTop: 12,
  },
  retryButton: {
    marginTop: 18,
    paddingHorizontal: 22,
    borderRadius: 14,
    width: 'auto',
  },
  connectionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  connectionBannerText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  guestLobby: { alignItems: 'center', justifyContent: 'center', padding: 20 },
  guestCard: { width: '100%', maxWidth: 460, padding: 24, borderRadius: 20, alignItems: 'center' },
  guestTitle: { fontSize: 22, fontWeight: '800', marginTop: 12, marginBottom: 8 },
  guestNameInput: { width: '100%', borderWidth: 1, borderRadius: 12, padding: 14, marginTop: 20 },
  guestError: { color: '#E53935', marginTop: 10, textAlign: 'center' },
  guestJoinButton: { width: '100%', minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  guestJoinButtonText: { color: '#fff', fontWeight: '800' },
  guestStatus: { fontWeight: '700', marginTop: 20, textAlign: 'center' },
});