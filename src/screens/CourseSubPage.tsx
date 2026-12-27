import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import Toast from 'react-native-toast-message';
import { Course, Lecture } from '../types/firebase';
import { useAppSelector } from '../hooks/hooks';
import { CustomButton } from '../assets/components/AppUIComponents';
import { ActionProgressModal } from '../components/ActionProgressModal';
import {
  RenderViewLectureSchedule,
  AddExceptionModal,
  RenderStudentTest,
  RenderContents,
  RenderMaterials,
  RenderAssignments,
  RenderStudentExceptions,
  RenderLecturerExceptionsManage,
  RenderScheduleLecture,
  RenderLecturerTestManage,
  CourseActionStyles,
  LecturerLectureScheduleView,
  QuickPublicMeeting,
  GradeAccelerator,
  AssessmentReportScreen,
  ServerTestResult,
} from '../components/CourseActionsComponent';
import {
  getCourseDetails,
  getStudentLecturesTimeline,
  checkAssessmentStatus,
  getCourseExceptions,
  getCourseAssessments,
  fetchAllLecturesByCourseId,
  getLecturersLecturesTimeline,
} from '../api/localGetApis';
import {
  submitLectureException,
  createLectureSchedule,
  submitStudentTest,
} from '../api/localPostApis';
import { updateExceptionStatus } from '../api/localPatchApis';
import { deleteLectureSchedule } from '../api/localDeleteApis';
import { updateLectureDetails } from '../api/localPutApis';
import { useTheme } from '../context/ThemeContext';
import { EmptyState } from '../components/EmptyFlatlistComponent';
import { RootStackParamList } from '../../App';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

type Props = NativeStackScreenProps<RootStackParamList, 'CourseSubPage'>;

export const CourseSubPage = ({ route, navigation }: Props) => {
  const { colors } = useTheme();
  const user = useAppSelector(state => state.user) || {};

  const {
    title,
    course,
    lectures,
    userRole,
    exceptions: initialExceptions,
    editLecture,
  } = route.params;
  const [isModalVisible, setModalVisible] = useState(false);
  const [selectedExceptionLecture, setSelectedExceptionLecture] =
    useState<Lecture | null>(null);
  const [selectedExceptionCourse, setSelectedExceptionCourse] =
    useState<Course | null>(null);
  const [loading, setLoading] = useState(false);
  const [localExceptions, setLocalExceptions] = useState<any[]>(
    initialExceptions || [],
  );
  const [currentCourse, setCurrentCourse] = useState<Course | null>(
    course ?? null,
  );
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [scheduledLecture, setScheduledLecture] = useState<any | null>(null);
  const [actionProgress, setActionProgress] = useState<{
    action: string;
    status: string;
    progress: number;
  } | null>(null);
  const [tests, setTests] = useState<any[]>([]);
  const [activeTest, setActiveTest] = useState<any | null>(null);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [, setStartGateTick] = useState(0);
  const [allLectures, setAllLectures] = useState<any[]>(
    Array.isArray(lectures) ? lectures : [],
  );
  const [lecturersLectureTimeline, setLecturersLectureTimeline] = useState<
    any[]
  >([]);
  const fetchTests = useCallback(async () => {
    if (!course?.courseId) return;
    setLoading(true);
    try {
      const result = await getCourseAssessments({ courseId: course.courseId });
      if (result.success && result.data) {
        const sortedTests = result.data.sort(
          (a: any, b: any) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        setTests(sortedTests);
      } else {
        Toast.show({
          type: 'error',
          text1: 'Fetch Error',
          text2: result.error || 'Could not load assessments.',
        });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Sync Error',
        text2: 'Could not refresh assessments.',
      });
    } finally {
      setLoading(false);
    }
  }, [course?.courseId]);

  const fetchExceptions = useCallback(async () => {
    if (!course?.courseId) return;
    setLoading(true);
    try {
      const result = await getCourseExceptions({ courseId: course.courseId });
      if (result.success && result.data) {
        setLocalExceptions(result.data);
      } else {
        Toast.show({
          type: 'error',
          text1: 'Fetch Error',
          text2: result.error || 'Failed to fetch exceptions',
        });
      }
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Fetch Error', text2: error.message });
    } finally {
      setLoading(false);
    }
  }, [course?.courseId]);

  const fetchTimeline = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getStudentLecturesTimeline();
      if (result.success && result.data) {
        setAllLectures(result.data);
      } else {
        Toast.show({
          type: 'error',
          text1: 'Timeline Error',
          text2: result.message || 'Could not load upcoming schedule.',
          position: 'bottom',
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLecturerLectureTimeline = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getLecturersLecturesTimeline();
      if (result.success && result.data) {
        setLecturersLectureTimeline(result.data);
      } else {
        Toast.show({
          type: 'error',
          text1: 'Timeline Error',
          text2: result.message || 'Could not load upcoming schedule.',
          position: 'bottom',
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchCourseDetails = useCallback(async () => {
    if (!course?.courseId) return;
    setLoading(true);
    try {
      const result = await getCourseDetails({ courseId: course?.courseId });
      if (result.success && result.course) {
        setCurrentCourse(result.course);
      } else {
        Toast.show({
          type: 'error',
          text1: 'Refresh Failed',
          text2: result.message || 'Could not update course details.',
        });
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Refresh Failed',
        text2: err.message,
      });
    } finally {
      setLoading(false);
    }
  }, [course?.courseId]);

  const handleFetchCourseLectures = useCallback(async () => {
    if (!course?.courseId) return;
    const result = await fetchAllLecturesByCourseId({
      courseId: course?.courseId,
    });
    if (result.success) {
      setAllLectures(result.data);
    } else {
      Toast.show({
        type: 'error',
        text1: 'Fetch Error',
        text2: result.error || 'Failed to fetch course lectures',
      });
    }
  }, [course?.courseId]);

  const fetchStudentTest = useCallback(
    async (assessmentId: string) => {
      setLoading(true);
      try {
        if (!course?.courseId) return;
        const result = await checkAssessmentStatus(
          course?.courseId,
          assessmentId,
        );
        if (result.success) {
          if (result.hasSubmitted) {
            setHasSubmitted(true);
          } else {
            setActiveTest(result.test!);
          }
        } else {
          Toast.show({
            type: 'error',
            text1: 'Assessment Error',
            text2:
              result.message || 'Could not verify test access requirements.',
            position: 'bottom',
          });
        }
      } catch (error: any) {
        Toast.show({ type: 'error', text1: 'Error', text2: error.message });
      } finally {
        setLoading(false);
      }
    },
    [course?.courseId],
  );
  const handleSaveException = useCallback(
    async (newException: Partial<any>) => {
      setLoading(true);
      try {
        const result = await submitLectureException(newException);
        if (result.success && result.exception) {
          Toast.show({
            type: 'success',
            text1: 'Exception submitted successfully',
            position: 'bottom',
          });
          setLocalExceptions(prev => [result.exception, ...prev]);
          setModalVisible(false);
          setSelectedExceptionLecture(null);
          setSelectedExceptionCourse(null);
        } else {
          Toast.show({
            type: 'error',
            text1: 'Submission Error',
            text2: result.message,
            position: 'bottom',
          });
        }
      } catch (error: any) {
        Toast.show({
          type: 'error',
          text1: 'Submission Error',
          text2: error.message,
          position: 'bottom',
        });
      } finally {
        setLoading(false);
      }
    },
    [],
  );
  const handleRequestException = useCallback(
    async (lecture: Lecture) => {
      if (!lecture.courseId) {
        Toast.show({
          type: 'error',
          text1: 'Course details unavailable',
          text2: 'This meeting is not linked to a course.',
        });
        return;
      }
      let exceptionCourse = course;
      if (!exceptionCourse || exceptionCourse.courseId !== lecture.courseId) {
        try {
          const result = await getCourseDetails({
            courseId: lecture.courseId,
          });
          if (!result.success || !result.course) {
            Toast.show({
              type: 'error',
              text1: 'Course Details Unavailable',
              text2: result.message || 'Could not load lecture course details.',
            });
            return;
          }
          exceptionCourse = result.course;
        } catch (error) {
          Toast.show({
            type: 'error',
            text1: 'Course Details Unavailable',
            text2: 'Could not load lecture course details.',
          });
          console.error('Failed to load lecture course details:', error);
          return;
        }
      }

      setSelectedExceptionLecture(lecture);
      setSelectedExceptionCourse(exceptionCourse);
      setModalVisible(true);
    },
    [course],
  );

  // Resolves with the server's grade when the backend recorded the
  // submission, or null so the student can retry. Tests are not refetched
  // here: doing so would hand RenderStudentTest a new `test` mid-result screen.
  const handleTestSubmission = useCallback(
    async (payload: any): Promise<ServerTestResult | null> => {
      setLoading(true);
      try {
        const result = await submitStudentTest(payload);
        const graded: ServerTestResult | undefined = result.data?.result;
        if (result.success && graded) {
          const identityBlocked =
            result.data?.success === false || result.data?.isCancelled === true;
          const flagReasons: string[] = Array.isArray(result.data?.flagReasons)
            ? result.data.flagReasons
            : Array.isArray(graded.flagReasons)
              ? graded.flagReasons
              : [];
          Toast.show({
            type: identityBlocked ? 'error' : 'success',
            text1: identityBlocked ? 'Submission Cancelled' : 'Test Submitted!',
            text2: identityBlocked
              ? flagReasons[0] ||
                'Identity verification failed. This submission was recorded with no score.'
              : 'Your grade has been recorded.',
          });
          return {
            ...graded,
            identityBlocked,
            isCancelled: identityBlocked,
            flagReasons,
            verificationStatus:
              result.data?.verificationStatus || graded.verificationStatus,
            proctoringVideoUrl:
              result.data?.proctoringVideoUrl || graded.proctoringVideoUrl,
          };
        }
        Toast.show({
          type: 'error',
          text1: 'Submission Failure',
          text2: result.success
            ? 'The server did not return a grade. Please try again.'
            : result.message,
        });
        return null;
      } catch (error: any) {
        Toast.show({
          type: 'error',
          text1: 'Submission Error',
          text2: error.message,
        });
        return null;
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const handleUpdateStatus = useCallback(
    async (id: string, status: 'approved' | 'rejected') => {
      setLoading(true);
      try {
        const result = await updateExceptionStatus(id, { status });
        if (result.success) {
          setLocalExceptions(prev =>
            prev.map(ex => (ex.id === id ? { ...ex, status } : ex)),
          );
          Toast.show({
            type: 'success',
            text1: 'Status Updated',
            text2: `Exception was successfully ${status}.`,
          });
        } else {
          Toast.show({
            type: 'error',
            text1: 'Update Failed',
            text2: result.error || 'Could not update exception status.',
          });
        }
      } catch (error) {
        Toast.show({ type: 'error', text1: 'Failed to update status' });
      } finally {
        setLoading(false);
      }
    },
    [user],
  );

  const handleCreateLecture = useCallback(
    async (lectureData: any) => {
      if (!course?.courseId) return;
      setLoading(true);
      setActionProgress({
        action: editLecture ? 'Updating lecture' : 'Creating lecture',
        status: 'Saving lecture schedule...',
        progress: 18,
      });
      try {
        const result = editLecture
          ? await updateLectureDetails({
              courseId: course.courseId,
              lectureId: editLecture.id,
              topicName: lectureData.topicName,
              lectureType: lectureData.lectureType,
              location:
                lectureData.lectureType === 'Physical'
                  ? lectureData.location
                  : undefined,
              newDate:
                lectureData.date instanceof Date
                  ? lectureData.date.toISOString().slice(0, 10)
                  : undefined,
              newStartTime:
                lectureData.startTime instanceof Date
                  ? lectureData.startTime.toISOString().slice(11, 16)
                  : undefined,
              newStartAt:
                lectureData.startTime instanceof Date
                  ? lectureData.startTime.toISOString()
                  : undefined,
            })
          : await createLectureSchedule(course.courseId, lectureData);
        const savedLecture = editLecture
          ? 'data' in result
            ? result.data
            : undefined
          : 'lecture' in result
            ? result.lecture
            : undefined;
        if (result.success && savedLecture) {
          setScheduledLecture(savedLecture);
          setActionProgress({
            action: editLecture ? 'Updating lecture' : 'Creating lecture',
            status: 'Refreshing course and lecture information...',
            progress: 76,
          });
          await Promise.all([fetchCourseDetails(), handleFetchCourseLectures()]);
          setActionProgress({
            action: editLecture ? 'Updating lecture' : 'Creating lecture',
            status: editLecture
              ? 'Lecture schedule updated successfully.'
              : 'Lecture schedule created successfully.',
            progress: 100,
          });
        } else {
          setActionProgress(null);
          Toast.show({
            type: 'error',
            text1: 'Scheduling Failed',
            text2: result.error || 'Could not save schedule setup.',
          });
        }
      } catch (error: any) {
        setActionProgress(null);
        Toast.show({
          type: 'error',
          text1: 'Network Error',
          text2: error.message,
        });
      } finally {
        setLoading(false);
      }
    },
    [
      course?.courseId,
      editLecture,
      fetchCourseDetails,
      handleFetchCourseLectures,
    ],
  );

  const handleDeleteLecture = useCallback(async (lectureId: string) => {
    setLoading(true);
    try {
      const result = await deleteLectureSchedule(lectureId);
      if (result.success) {
        setAllLectures(prev => prev.filter(lec => lec.id !== lectureId));
        Toast.show({
          type: 'success',
          text2: result.message || 'Students have been notified.',
        });
      } else {
        Toast.show({
          type: 'error',
          text1: 'Delete Error',
          text2: result.error || 'Unauthorized Access',
        });
      }
    } catch (error: any) {
      Toast.show({ type: 'error', text1: 'Error', text2: error.message });
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLecturePress = useCallback(
    (item: any) => {
      if (item.lectureType === 'Online') {
        navigation.navigate('LiveClassSessions', {
          lectureId: item.id,
          courseId: item.courseId,
        });
      }
    },
    [navigation],
  );
  const displayLectures = useMemo(() => {
    return lectures && lectures.length > 0 ? lectures : allLectures;
  }, [lectures, allLectures]);

  useEffect(() => {
    if (title === 'Exceptions') fetchExceptions();
    if (title === 'Assessments') fetchTests();
  }, [title, fetchExceptions, fetchTests]);

  // Lecturers come back here from the assessment builder screen.
  useEffect(() => {
    if (title !== 'Assessments' || userRole !== 'lecturer') return;
    let wasBlurred = false;
    const offBlur = navigation.addListener('blur', () => {
      wasBlurred = true;
    });
    const offFocus = navigation.addListener('focus', () => {
      if (wasBlurred) fetchTests();
      wasBlurred = false;
    });
    return () => {
      offBlur();
      offFocus();
    };
  }, [navigation, title, userRole, fetchTests]);

  useEffect(() => {
    if (
      (title === 'Course Contents' ||
        title === 'Course Materials' ||
        title === 'Assignments') &&
      course?.courseId
    ) {
      fetchCourseDetails();
    }
  }, [title, course?.courseId, fetchCourseDetails]);

  const specificAssessmentId: string | undefined = (route.params as any)
    ?.assessmentId;
  const checkedTestIdRef = useRef<string | null>(null);

  // Without a deep-linked assessment, open the latest published test, but
  // always through check-status so already-submitted tests are blocked upfront.
  useEffect(() => {
    if (title !== 'Assessments' || userRole !== 'student') return;
    if (specificAssessmentId || tests.length === 0) return;
    const publishedTest = tests.find(t => t.isPublished);
    const testId = publishedTest?.id || publishedTest?._id;
    if (testId && checkedTestIdRef.current !== testId) {
      checkedTestIdRef.current = testId;
      fetchStudentTest(testId);
    }
  }, [tests, title, userRole, specificAssessmentId, fetchStudentTest]);

  useEffect(() => {
    if (
      title === 'Assessments' &&
      userRole === 'student' &&
      specificAssessmentId
    ) {
      fetchStudentTest(specificAssessmentId);
    }
  }, [title, userRole, specificAssessmentId, fetchStudentTest]);

  useEffect(() => {
    if (title === 'View Lecture Schedule') {
      if (userRole === 'student') {
        fetchTimeline();
      } else {
        fetchLecturerLectureTimeline();
      }
    }
  }, [title, userRole, fetchTimeline, fetchLecturerLectureTimeline]);

  useEffect(() => {
    if (
      title === 'Exceptions' &&
      (!Array.isArray(lectures) || lectures.length === 0)
    ) {
      handleFetchCourseLectures();
    }
  }, [title, lectures, handleFetchCourseLectures]);

  useEffect(() => {
    if (
      title === 'Assessments' &&
      activeTest?.scheduledStart &&
      userRole === 'student'
    ) {
      const startTime = new Date(activeTest.scheduledStart).getTime();
      const buffer = 30000;
      const delay = startTime - buffer - Date.now();

      if (delay > 0) {
        const countdownTimer = setInterval(
          () => setStartGateTick(t => t + 1),
          60_000,
        );
        const gateTimer = setTimeout(() => setStartGateTick(t => t + 1), delay);
        return () => {
          clearInterval(countdownTimer);
          clearTimeout(gateTimer);
        };
      }
    }
  }, [activeTest, userRole, title]);

  const goBack = useCallback(() => navigation.goBack(), [navigation]);
  const lectureStart = scheduledLecture?.startTime
    ? new Date(scheduledLecture.startTime)
    : null;
  const lectureEnd = scheduledLecture?.endTime
    ? new Date(scheduledLecture.endTime)
    : null;
  const lectureDateText =
    lectureStart && !Number.isNaN(lectureStart.getTime())
      ? lectureStart.toLocaleDateString(undefined, {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        })
      : 'Date saved to your schedule';
  const lectureTimeText =
    lectureStart &&
    lectureEnd &&
    !Number.isNaN(lectureStart.getTime()) &&
    !Number.isNaN(lectureEnd.getTime())
      ? `${lectureStart.toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        })} – ${lectureEnd.toLocaleTimeString(undefined, {
          hour: 'numeric',
          minute: '2-digit',
        })}`
      : null;

  return (
    <SafeAreaView
      style={CourseActionStyles.safeArea}
      edges={['top', 'left', 'right']}
    >
      <View style={CourseActionStyles.body}>
        {title === 'Course Contents' && (
          <RenderContents
            course={currentCourse!}
            onRefresh={fetchCourseDetails}
          />
        )}
        {title === 'Course Materials' && (
          <RenderMaterials
            course={currentCourse!}
            onRefresh={fetchCourseDetails}
          />
        )}
        {title === 'Assignments' && (
          <RenderAssignments
            course={currentCourse}
            onCourseRefresh={fetchCourseDetails}
          />
        )}
        {title === 'Exceptions' &&
          (userRole === 'lecturer' ? (
            <RenderLecturerExceptionsManage
              exceptions={localExceptions}
              onUpdateStatus={handleUpdateStatus}
              refreshing={loading}
              onRefresh={fetchExceptions}
            />
          ) : (
            <RenderStudentExceptions
              exceptions={localExceptions}
              refreshing={loading}
              onRefresh={fetchExceptions}
            />
          ))}
        {title === 'Set Lecture Schedule' && (
          <RenderScheduleLecture
            course={course!}
            onSave={handleCreateLecture}
            isLoading={loading}
            initialLecture={editLecture}
          />
        )}
        {title === 'Grade Accelerator' && userRole === 'lecturer' && (
          <GradeAccelerator courseId={course?.courseId!} />
        )}
        {title === 'View Assessment Report' && userRole === 'lecturer' && (
          <AssessmentReportScreen route={route} navigation={navigation} />
        )}
        {title === 'QuickPublicClass' && <QuickPublicMeeting />}
        {title === 'Assessments' &&
          (userRole === 'lecturer' ? (
            <RenderLecturerTestManage
              course={course!}
              refreshing={loading}
              tests={tests}
              onRefresh={fetchTests}
            />
          ) : hasSubmitted ? (
            <View
              style={[
                CourseActionStyles.centered,
                { backgroundColor: colors.background },
              ]}
            >
              <View
                style={[
                  CourseActionStyles.centeredSecondary,
                  { backgroundColor: colors.backgroundSecondary },
                ]}
              >
                <MaterialIcons
                  name="check-circle"
                  size={80}
                  color={colors.primary}
                />
                <Text
                  style={[
                    CourseActionStyles.successTitle,
                    { color: colors.textDarker },
                  ]}
                >
                  Assessment Completed
                </Text>
                <Text
                  style={[
                    CourseActionStyles.successText,
                    { color: colors.text },
                  ]}
                >
                  You have already submitted this assessment. Multiple attempts
                  are not allowed.
                </Text>
                <CustomButton
                  title="Back to Course"
                  style={[CourseActionStyles.doneButton]}
                  onPress={goBack}
                />
              </View>
            </View>
          ) : activeTest ? (
            (() => {
              if (!activeTest.scheduledStart) {
                return (
                  <EmptyState
                    iconName="search-off"
                    title="Assessment start time not set"
                  />
                );
              }
              const now = Date.now();
              const scheduledStart = new Date(activeTest.scheduledStart);
              const startTime = scheduledStart.getTime();
              const buffer = 30000;
              if (!Number.isFinite(startTime) || now >= startTime - buffer) {
                return (
                  <RenderStudentTest
                    test={activeTest}
                    course={course}
                    user={user}
                    onSubmit={handleTestSubmission}
                  />
                );
              } else {
                return (
                  <View
                    style={[
                      CourseActionStyles.centered,
                      { backgroundColor: colors.background },
                    ]}
                  >
                    <View
                      style={[
                        CourseActionStyles.centeredSecondary,
                        { backgroundColor: colors.backgroundSecondary },
                      ]}
                    >
                      <MaterialIcons
                        name="timer"
                        size={80}
                        color={colors.primary}
                      />
                      <Text
                        style={[
                          CourseActionStyles.successTitle,
                          { color: colors.textDarker },
                        ]}
                      >
                        {activeTest.title ||
                          activeTest.testTitle ||
                          activeTest.name ||
                          'Assessment'}
                      </Text>
                      <Text
                        style={[
                          CourseActionStyles.successText,
                          { color: colors.text },
                        ]}
                      >
                        This assessment is scheduled to start on {'\n'}
                        <Text style={{ fontWeight: 'bold' }}>
                          {scheduledStart.toLocaleDateString(undefined, {
                            weekday: 'long',
                            month: 'long',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                          {' at '}
                          {scheduledStart.toLocaleTimeString(undefined, {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </Text>
                        {'\n'}
                        Starts in{' '}
                        <Text style={{ fontWeight: 'bold' }}>
                          {Math.max(
                            1,
                            Math.ceil((startTime - now) / 60_000),
                          )}{' '}
                          {Math.ceil((startTime - now) / 60_000) === 1
                            ? 'minute'
                            : 'minutes'}
                        </Text>
                        .
                      </Text>
                      <CustomButton
                        title="Back to Course"
                        style={[CourseActionStyles.doneButton]}
                        onPress={goBack}
                      />
                    </View>
                  </View>
                );
              }
            })()
          ) : (
            <EmptyState iconName="search-off" title="Assessment not found" />
          ))}
        {title === 'View Lecture Schedule' &&
          (userRole === 'lecturer' ? (
            <LecturerLectureScheduleView
              lectures={lecturersLectureTimeline}
              onDeleteLecture={handleDeleteLecture}
              onEditLecture={lecture =>
                navigation.push('CourseSubPage', {
                  title: 'Set Lecture Schedule',
                  course,
                  userRole,
                  editLecture: lecture,
                })
              }
            />
          ) : (
            <RenderViewLectureSchedule
              lectures={displayLectures}
              onPress={handleLecturePress}
              onRequestException={handleRequestException}
              onViewExceptions={
                userRole === 'student'
                  ? () =>
                      navigation.push('CourseSubPage', {
                        title: 'Exceptions',
                        course,
                        userRole,
                        exceptions: localExceptions,
                        lectures: displayLectures,
                      })
                  : undefined
              }
            />
          ))}
      </View>

      <AddExceptionModal
        visible={isModalVisible}
        onClose={() => {
          setModalVisible(false);
          setSelectedExceptionLecture(null);
          setSelectedExceptionCourse(null);
        }}
        course={selectedExceptionCourse!}
        selectedLecture={selectedExceptionLecture}
        onSave={handleSaveException}
        isSaving={loading}
      />
      {actionProgress && (
        <ActionProgressModal
          action={actionProgress.action}
          status={actionProgress.status}
          progress={actionProgress.progress}
          onComplete={() => {
            const showLectureSuccess =
              actionProgress.action === 'Creating lecture' &&
              !!scheduledLecture;
            setActionProgress(null);
            if (showLectureSuccess) setShowSuccessModal(true);
          }}
        />
      )}
      <Modal visible={showSuccessModal} transparent animationType="slide">
        <View style={lectureSuccessUi.overlay}>
          <View
            style={[
              lectureSuccessUi.card,
              {
                backgroundColor: colors.backgroundSecondary,
                borderColor: colors.border + '70',
              },
            ]}
          >
            <View
              style={[
                lectureSuccessUi.iconBadge,
                { backgroundColor: colors.primary + '18' },
              ]}
            >
              <MaterialIcons name="event-available" size={34} color={colors.primary} />
            </View>
            <Text style={[lectureSuccessUi.eyebrow, { color: colors.primary }]}>
              LECTURE SCHEDULED
            </Text>
            <Text
              style={[
                lectureSuccessUi.title,
                { color: colors.textDarker },
              ]}
            >
              You’re ready to teach
            </Text>
            <Text
              style={[lectureSuccessUi.subtitle, { color: colors.text }]}
            >
              Your lecture has been added to the course schedule.
            </Text>
            <View
              style={[
                lectureSuccessUi.detailsCard,
                { backgroundColor: colors.background, borderColor: colors.border + '60' },
              ]}
            >
              <View style={lectureSuccessUi.detailRow}>
                <View style={[lectureSuccessUi.detailIcon, { backgroundColor: colors.primary + '14' }]}>
                  <MaterialIcons name="menu-book" size={18} color={colors.primary} />
                </View>
                <View style={lectureSuccessUi.detailCopy}>
                  <Text style={[lectureSuccessUi.detailLabel, { color: colors.text }]}>TOPIC</Text>
                  <Text style={[lectureSuccessUi.detailValue, { color: colors.textDarker }]}>
                    {scheduledLecture?.topicName || 'Course lecture'}
                  </Text>
                </View>
              </View>
              <View style={[lectureSuccessUi.separator, { backgroundColor: colors.border + '60' }]} />
              <View style={lectureSuccessUi.detailRow}>
                <View style={[lectureSuccessUi.detailIcon, { backgroundColor: colors.primary + '14' }]}>
                  <MaterialIcons name="calendar-month" size={18} color={colors.primary} />
                </View>
                <View style={lectureSuccessUi.detailCopy}>
                  <Text style={[lectureSuccessUi.detailLabel, { color: colors.text }]}>WHEN</Text>
                  <Text style={[lectureSuccessUi.detailValue, { color: colors.textDarker }]}>
                    {lectureDateText}
                  </Text>
                  {!!lectureTimeText && (
                    <Text style={[lectureSuccessUi.detailMeta, { color: colors.text }]}>
                      {lectureTimeText}
                    </Text>
                  )}
                </View>
              </View>
              {scheduledLecture?.lectureType !== 'Online' && !!scheduledLecture?.location && (
                <>
                  <View style={[lectureSuccessUi.separator, { backgroundColor: colors.border + '60' }]} />
                  <View style={lectureSuccessUi.detailRow}>
                    <View style={[lectureSuccessUi.detailIcon, { backgroundColor: colors.primary + '14' }]}>
                      <MaterialIcons name="place" size={18} color={colors.primary} />
                    </View>
                    <View style={lectureSuccessUi.detailCopy}>
                      <Text style={[lectureSuccessUi.detailLabel, { color: colors.text }]}>VENUE</Text>
                      <Text style={[lectureSuccessUi.detailValue, { color: colors.textDarker }]}>
                        {scheduledLecture.location}
                      </Text>
                    </View>
                  </View>
                </>
              )}
            </View>
            {scheduledLecture?.lectureType === 'Online' &&
              !!scheduledLecture.location && (
              <>
                <View style={[lectureSuccessUi.meetingLink, { borderColor: colors.border }]}>
                  <MaterialIcons name="videocam" size={18} color={colors.primary} />
                  <Text numberOfLines={1} style={[lectureSuccessUi.meetingText, { color: colors.text }]}>
                    {scheduledLecture.location}
                  </Text>
                  <TouchableOpacity
                    style={[lectureSuccessUi.copyButton, { backgroundColor: colors.primary + '16' }]}
                    accessibilityRole="button"
                    accessibilityLabel="Copy meeting link"
                    onPress={() => {
                      Clipboard.setString(scheduledLecture.location || '');
                      Toast.show({ type: 'success', text1: 'Link copied!' });
                    }}
                  >
                    <MaterialIcons
                      name="content-copy"
                      size={18}
                      color={colors.primary}
                    />
                  </TouchableOpacity>
                </View>
              </>
            )}
            <TouchableOpacity
              activeOpacity={0.85}
              style={[lectureSuccessUi.primaryAction, { backgroundColor: colors.primary }]}
              onPress={() => {
                setShowSuccessModal(false);
                navigation.navigate('Home', { activeTab: 'classroom' });
              }}
            >
              <MaterialIcons name="done" size={20} color="#fff" />
              <Text style={lectureSuccessUi.primaryActionText}>Back to Classroom</Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.75}
              style={lectureSuccessUi.secondaryAction}
              onPress={() => {
                setShowSuccessModal(false);
                navigation.navigate('CourseSubPage', {
                  title: 'View Lecture Schedule',
                  course,
                  userRole,
                });
              }}
            >
              <Text style={[lectureSuccessUi.secondaryActionText, { color: colors.primary }]}>
                View lecture schedule
              </Text>
              <MaterialIcons name="arrow-forward" size={17} color={colors.primary} />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const lectureSuccessUi = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 18, 30, 0.68)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 450,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    elevation: 22,
  },
  iconBadge: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.6,
  },
  title: {
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 6,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 7,
    marginBottom: 18,
  },
  detailsCard: {
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  detailIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  detailCopy: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 3,
    opacity: 0.7,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  detailMeta: {
    fontSize: 12,
    marginTop: 3,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 48,
  },
  meetingLink: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 8,
    marginBottom: 16,
  },
  meetingText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    marginHorizontal: 8,
  },
  copyButton: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryAction: {
    width: '100%',
    minHeight: 50,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  primaryActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryAction: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 6,
    paddingHorizontal: 12,
  },
  secondaryActionText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
