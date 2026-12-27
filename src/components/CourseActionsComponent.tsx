import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import Clipboard from '@react-native-clipboard/clipboard';
import { IconOutline } from '@ant-design/icons-react-native';
import { useMediaPicker } from '../hooks/useMediaPicker.ts';
import * as RNHTMLtoPDF from 'react-native-html-to-pdf';
import ReactNativeBlobUtil from 'react-native-blob-util';
import { ActionModal } from './LogoutModal.tsx';
import { CustomButton } from '../assets/components/AppUIComponents';
import {
  View,
  Image,
  TextInput,
  ScrollView,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  Pressable,
  Modal,
  ActivityIndicator,
  AppState,
  BackHandler,
  Dimensions,
  Alert,
  Share,
  LayoutAnimation,
} from 'react-native';
import {
  TestSubmission,
  Course,
  Lecture,
  Assignment,
  CourseResource,
  CourseException,
  Question,
  CreateLecturePayload,
  CreateTestPayload,
  User,
} from '../types/firebase';
import { useNavigation } from '@react-navigation/native';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { create, all } from 'mathjs';
import { PRIMARY_COLOR, PRIMARY_COLOR_TINT } from '../assets/styles/colors';
import Toast from 'react-native-toast-message';
import { errorCodes, isErrorWithCode } from '@react-native-documents/picker';
import RNFS from 'react-native-fs';
import { PermissionsAndroid, Platform, Linking } from 'react-native';
import DatePicker from 'react-native-date-picker';
import { useAppSelector } from '../hooks/hooks';
import { Picker } from '@react-native-picker/picker';
import {
  Camera,
  CommonResolutions,
  useCameraDevice,
  useCameraPermission,
  usePhotoOutput,
  useVideoOutput,
  type Recorder,
} from 'react-native-vision-camera';
import Video from 'react-native-video';
import { LivenessCamera, LivenessResult } from './LivenessCamera';
import {
  WebAssessmentCamera,
  WebAssessmentCameraHandle,
} from './WebAssessmentCamera';
import { LivenessFace } from '../utils/liveness';
import {
  createHeadTurnState,
  MAX_HEAD_TURN_MS,
  trackHeadTurn,
} from '../utils/proctorAttention';
import ImageResizer from '@bam.tech/react-native-image-resizer';
import { precheckSelfie } from '../utils/facePrecheck';
import { MathSymbolBar, insertAtSelection } from './MathSymbolBar';
import { EmptyState } from './EmptyFlatlistComponent';
import { getUniqueId } from 'react-native-device-info';
import { PieChart } from 'react-native-chart-kit';
import { OngoingLectureModal } from './OngoingLiveLecturesModal';
import {
  createAssignment,
  saveCourseMaterial,
  createPublicMeeting,
  uploadAssignmentAttachments,
} from '../api/localPostApis';
import { deleteCourseMaterial } from '../api/localDeleteApis';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { ActionProgressModal } from './ActionProgressModal';
import { updateCourseContent } from '../api/localPutApis';
import {
  createCourseContent,
  extractCourseContentFromImage,
  verifyFacialIdentity,
  uploadAssessmentProctoringVideo,
} from '../api/localPostApis';
import { deleteCourseContent, deleteAssignment } from '../api/localDeleteApis';
import { useTheme, type ColorsType } from '../context/ThemeContext';
import {
  formatDate,
  parseFirestoreDate,
  safeParseDate,
  getDateKey,
  safeFormatDate,
  safeToISOString,
} from '../utils/dateFormatter';
import { useDateTimePicker } from '../hooks/useDateTimePicker';
import {
  fetchAllAssignments,
  getAssessmentAnalysisUrl,
  fetchCourseGradebook,
} from '../api/localGetApis';
import { downloadFile } from '../utils/downloadHelper';
import { downloadTestReviewPdf } from '../utils/testReviewPdf';
const { width } = Dimensions.get('window');
import {
  getCourseDetailsForOngoingLecture,
  getAllExceptionsForOngoingLecture,
} from '../api/localGetApis';
const math = create(all);
import { PageHeader } from './PageHeader';
import { StudentGradeCard } from './MyQRCodeSection';
import moment from 'moment';
import { LectureDayHeader, LectureScheduleCard } from './LectureScheduleCard';
import {
  isLectureWithinScheduledTime,
  lectureDayKey,
  resolveLectureTime,
  todayKey,
} from '../utils/lectureTime';
import {
  openLecturerAttendance,
  openStudentAttendance,
} from '../utils/attendance';
import { addLectureToCalendar } from '../utils/lectureCalendar';
import {
  FormCard,
  FieldLabel,
  FormInput,
  PickerTile,
  SegmentedControl,
  InfoBanner,
  timeToMinutes,
  describeDuration,
  pickerValueFrom,
} from './FormKit';
import { mimeFromUri, uploadExtension } from '../utils/formDataFile';

type PageType =
  | 'Course Contents'
  | 'Course Materials'
  | 'Assignments'
  | 'Exceptions'
  | 'Assessments'
  | 'Set Lecture Schedule'
  | 'View Lecture Schedule'
  | 'View Assessment Report'
  | 'QuickPublicClass'
  | 'Grade Accelerator';
interface LecturerManageProps {
  exceptions: CourseException[];
  refreshing: boolean;
  onRefresh: () => void;
  onUpdateStatus: (
    id: string,
    status: 'approved' | 'rejected',
  ) => Promise<void>;
}
interface LecturerTestManageProps {
  course: Course;
  refreshing: boolean;
  onRefresh: () => void;
  tests: CreateTestPayload[];
}
interface RenderScheduleProps {
  course: Course;
  onSave: (data: CreateLecturePayload) => Promise<void>;
  isLoading: boolean;
  initialLecture?: Lecture;
}
interface StudentExceptionsProps {
  exceptions: CourseException[];
  refreshing: boolean;
  onRefresh: () => void;
}
interface AddExceptionProps {
  visible: boolean;
  onClose: () => void;
  course: Course;
  onSave: (data: Partial<CourseException>) => void;
  isSaving: boolean;
  selectedLecture: Lecture | null;
}
interface HeaderProps {
  onBack?: () => void;
  title: PageType;
  searchQuery: string;
  setSearchQuery: (text: string) => void;
  placeholder?: string;
  userRole?: 'student' | 'lecturer' | 'otherUser';
}
interface CreateAssignmentProps {
  visible: boolean;
  onClose: () => void;
  courseId: string;
  onRefresh?: () => Promise<void> | void;
  colors: any;
}
interface StudentTestProps {
  test: CreateTestPayload;
  course?: Course | null;
  user: any;
  /**
   * Resolves with the server's grade, or null when the backend did not
   * record the submission. Grading happens on the server only: the test the
   * student receives has no answer key.
   */
  onSubmit: (payload: any) => Promise<ServerTestResult | null>;
}
export type ServerTestResult = {
  score: number;
  total: number;
  correct: number;
  identityBlocked?: boolean;
  isCancelled?: boolean;
  flagReasons?: string[];
  verificationStatus?: string;
  proctoringVideoUrl?: string | null;
  /** Correct answers are only sent once the test window has closed. */
  answersRevealed?: boolean;
  answers?: Array<{
    questionId: string;
    questionText?: string;
    studentAnswer: string;
    isCorrect: boolean;
    pointsEarned: number;
    correctAnswer?: string;
  }>;
};
interface SearchBarProps {
  shouldShowSearch: boolean;
  textInput: string;
  setTextInput: (text: string) => void;
  placeholder?: string;
  colors: any;
  CourseActionStyles: any;
}
interface RenderMaterialsProps {
  course: Course | null;
  onRefresh: () => Promise<void> | void;
}
const normalizeAssignment = (
  assignment: Assignment & { assignmentId?: string },
): Assignment => ({
  ...assignment,
  id: assignment.id || assignment.assignmentId || assignment._id || '',
});
const isCurrentUserAuthor = (
  authorId: string | undefined,
  authorName: string | undefined,
  user: Partial<User>,
) => {
  if (!user.uid) return false;
  if (authorId) return authorId === user.uid;
  const currentUserName =
    [user.firstname, user.lastname].filter(Boolean).join(' ').trim() ||
    user.username;
  return !!currentUserName && authorName?.trim() === currentUserName;
};

export const CourseSearchBar: React.FC<SearchBarProps> = ({
  shouldShowSearch,
  textInput,
  setTextInput,
  placeholder = 'Search Course Contents...',
  colors,
  CourseActionStyles,
}) => {
  if (!shouldShowSearch) return null;

  return (
    <View
      style={[
        CourseActionStyles.searchBarWrapper,
        { backgroundColor: colors.backgroundSecondary },
      ]}
    >
      <View
        style={[
          CourseActionStyles.searchBarInner,
          { borderColor: colors.border },
        ]}
      >
        <MaterialIcons
          name="search"
          size={20}
          color={colors.inputTextHolder}
          style={CourseActionStyles.searchIcon}
        />
        <TextInput
          style={[CourseActionStyles.searchInput, { color: colors.text }]}
          placeholder={placeholder}
          value={textInput}
          onChangeText={setTextInput}
          placeholderTextColor={colors.inputTextHolder}
          clearButtonMode="while-editing"
        />
        {textInput.length > 0 && Platform.OS === 'android' && (
          <TouchableOpacity onPress={() => setTextInput('')}>
            <MaterialIcons
              name="cancel"
              size={20}
              color={colors.inputTextHolder}
              style={{ padding: 10 }}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};
const shuffleArray = (array: any[]) => {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};
export const FloatingCalculator = ({
  visible,
  onClose,
  expression,
  result,
  handlePress,
  buttons,
  colors,
}: any) => {
  if (!visible) return null;
  return (
    <View
      style={[
        CourseActionStyles.miniCalculator,
        { backgroundColor: colors.backgroundSecondary },
      ]}
    >
      <View style={CourseActionStyles.miniCalculatorHeader}>
        <Text
          style={[
            CourseActionStyles.miniCalculatorHeaderText,
            { color: colors.text },
          ]}
        >
          Calc
        </Text>
        <TouchableOpacity onPress={onClose}>
          <MaterialIcons
            name="cancel"
            size={20}
            color={colors.primary}
            style={{ padding: 10 }}
          />
        </TouchableOpacity>
      </View>
      <View style={CourseActionStyles.miniCalcDisplay}>
        <Text
          numberOfLines={1}
          style={[
            CourseActionStyles.miniCalcDisplayExpressionText,
            { color: colors.text },
          ]}
        >
          {expression || '0'}
        </Text>
        <Text
          numberOfLines={1}
          style={[
            CourseActionStyles.miniCalcDisplayResultsText,
            { color: colors.text },
          ]}
        >
          {result || ''}
        </Text>
      </View>
      <View>
        {buttons.map((row: string[], i: number) => (
          <View key={i} style={CourseActionStyles.btnContainer}>
            {row.map(btn => (
              <TouchableOpacity
                key={btn}
                style={[
                  CourseActionStyles.miniButton,
                  btn === '=' && { backgroundColor: colors.btnColor },
                ]}
                onPress={() => handlePress(btn)}
              >
                <Text
                  style={[
                    CourseActionStyles.miniBtnText,
                    btn === '='
                      ? { color: colors.btnTextColor }
                      : { color: colors.text },
                  ]}
                >
                  {btn}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
};
export const getChartConfig = (colors: any, isDarkMode: boolean) => ({
  backgroundGradientFrom: isDarkMode ? colors.backgroundSecondary : '#FFFFFF',
  backgroundGradientTo: isDarkMode ? colors.backgroundSecondary : '#EFEFEF',
  decimalPlaces: 0,
  color: (opacity = 1) =>
    isDarkMode
      ? `rgba(255, 255, 255, ${opacity})`
      : `rgba(44, 62, 80, ${opacity})`,
  labelColor: (opacity = 1) =>
    isDarkMode
      ? `rgba(255, 255, 255, ${opacity})`
      : `rgba(52, 73, 94, ${opacity})`,
  style: {
    borderRadius: 16,
  },
  propsForBackgroundLines: {
    strokeDasharray: '',
    stroke: isDarkMode ? `${colors.text}20` : '#ECEFF1',
  },
});
const toLocalDateTimeInputValue = (date: Date) => {
  const localDate = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000,
  );
  return localDate.toISOString().slice(0, 16);
};

interface WebDateTimePickerModalProps {
  visible: boolean;
  title: string;
  type: 'date' | 'time' | 'datetime-local';
  value: string;
  min?: string;
  colors: ColorsType;
  onChange: (value: string) => void;
  onClose: () => void;
}

const WebDateTimePickerModal = ({
  visible,
  title,
  type,
  value,
  min,
  colors,
  onChange,
  onClose,
}: WebDateTimePickerModalProps) => (
  <Modal
    visible={visible}
    transparent
    animationType="fade"
    onRequestClose={onClose}
  >
    {React.createElement(
      'div',
      {
        onClick: onClose,
        style: {
          position: 'fixed',
          inset: 0,
          zIndex: 1000,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxSizing: 'border-box',
          padding: '24px',
          backgroundColor: 'rgba(0, 0, 0, 0.62)',
          overflow: 'auto',
        },
      },
      React.createElement(
        'div',
        {
          onClick: (event: React.MouseEvent<HTMLDivElement>) =>
            event.stopPropagation(),
          style: {
            width: 'min(440px, calc(100vw - 48px))',
            boxSizing: 'border-box',
            padding: '24px',
            borderRadius: '20px',
            border: `1px solid ${colors.border}`,
            backgroundColor: colors.backgroundSecondary,
            boxShadow: '0 18px 48px rgba(0, 0, 0, 0.28)',
          },
        },
        [
          <Text
            key="title"
            style={[
              CourseActionStyles.webPickerTitle,
              { color: colors.textDarker },
              { paddingBottom: 12 },
            ]}
          >
            {title}
          </Text>,
          React.createElement('input', {
            key: 'picker',
            type,
            value,
            min,
            autoFocus: true,
            'aria-label': title,
            onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
              if (event.currentTarget.value) {
                onChange(event.currentTarget.value);
              }
            },
            style: {
              flex: 1,
              boxSizing: 'border-box',
              minHeight: 52,
              padding: '0 12px',
              borderRadius: 12,
              border: `1px solid ${colors.border}`,
              backgroundColor: colors.background,
              color: colors.text,
              fontSize: 16,
              fontFamily: 'inherit',
              outlineColor: colors.primary,
              cursor: 'pointer',
            },
          }),
          <TouchableOpacity
            key="done"
            style={[
              CourseActionStyles.webPickerDoneButton,
              { backgroundColor: colors.primary },
            ]}
            onPress={onClose}
          >
            <Text
              style={[
                CourseActionStyles.webPickerDoneText,
                { color: colors.btnTextColor },
              ]}
            >
              Done
            </Text>
          </TouchableOpacity>,
        ],
      ),
    )}
  </Modal>
);

const attendanceOverview = (
  item: any,
  lecturesHeld: number,
): { percentage: number; excusedCount: number } => {
  const serverPercentage = Number(item?.attendancePct);
  const presentCount = Number(item?.presentCount);
  const excusedCount = Number(item?.excusedCount) || 0;
  const held = Number(lecturesHeld) || 0;

  if (held > 0 && excusedCount > 0 && Number.isFinite(presentCount)) {
    const eligibleLectures = Math.max(held - excusedCount, 0);
    const percentage =
      eligibleLectures > 0 ? (presentCount / eligibleLectures) * 100 : 100;
    return {
      percentage: Math.min(100, Math.max(0, percentage)),
      excusedCount,
    };
  }

  return {
    percentage: Number.isFinite(serverPercentage)
      ? Math.min(100, Math.max(0, serverPercentage))
      : 0,
    excusedCount,
  };
};

const CreateAssignmentModal = ({
  visible,
  onClose,
  courseId,
  onRefresh,
  colors,
}: CreateAssignmentProps) => {
  const [title, setTitle] = useState('');
  const [submissionInfo, setSubmissionInfo] = useState('Submit in-person');
  const [date, setDate] = useState(new Date());
  const [open, setOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<{
    uri: string;
    name: string;
  } | null>(null);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [actionProgress, setActionProgress] = useState<{
    action: string;
    status: string;
    progress: number;
  } | null>(null);
  const { pickDocument, pickProductImages } = useMediaPicker();
  const handlePickFile = async () => {
    try {
      const fileData = await pickDocument();
      if (fileData) {
        setSelectedFile({
          uri: fileData.uri,
          name: fileData.name || 'document.pdf',
        });
      }
    } catch (err: any) {
      if (!(
        isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED
      )) {
        Toast.show({
          type: 'error',
          text1: 'Document Error',
          text2: 'Attachment process failed.',
        });
      }
    }
  };

  const handlePickImage = async () => {
    const remainingSlots = 5 - selectedImages.length;
    if (remainingSlots <= 0) {
      Toast.show({ type: 'info', text1: 'Maximum of 5 images allowed' });
      return;
    }
    const imageUris = await pickProductImages(remainingSlots);
    if (imageUris?.length) {
      setSelectedImages(current =>
        [...current, ...imageUris.filter(uri => !current.includes(uri))].slice(
          0,
          5,
        ),
      );
    }
  };
  const handleCreate = async () => {
    if (!title.trim()) {
      return Toast.show({ type: 'error', text1: 'Title required' });
    }
    setIsSaving(true);
    setActionProgress({
      action: 'Creating assignment',
      status: 'Preparing your assignment...',
      progress: 10,
    });
    let completed = false;
    try {
      const attachmentUrls: string[] = [];
      const assignmentAttachments: Array<{
        url: string;
        type: 'image' | 'file';
        fileName: string;
        mimeType?: string;
        size?: number;
      }> = [];
      setIsUploadingMedia(selectedImages.length > 0 || !!selectedFile);
      const attachmentCount = selectedImages.length + (selectedFile ? 1 : 0);
      const files = [
        ...selectedImages.map((uri, index) => ({
          uri,
          name: `assignment-image-${index + 1}.${uploadExtension(uri, 'image')}`,
          type: mimeFromUri(uri, 'image'),
        })),
        ...(selectedFile
          ? [
              {
                uri: selectedFile.uri,
                name: selectedFile.name,
                type: mimeFromUri(selectedFile.uri, 'file'),
              },
            ]
          : []),
      ];
      if (files.length > 0) {
        setActionProgress({
          action: 'Creating assignment',
          status: `Uploading ${attachmentCount} attachment${attachmentCount === 1 ? '' : 's'} to secure storage...`,
          progress: 30,
        });
        const uploadResult = await uploadAssignmentAttachments(courseId, files);
        if (!uploadResult.success) {
          throw new Error(
            uploadResult.error || 'Could not upload the selected attachments.',
          );
        }
        attachmentUrls.push(...uploadResult.urls);
        assignmentAttachments.push(...uploadResult.attachments);
      }
      setActionProgress({
        action: 'Creating assignment',
        status: 'Saving assignment details...',
        progress: 75,
      });
      const result = await createAssignment(courseId, {
        title: title.trim(),
        dueDate: safeToISOString(date) ?? new Date().toISOString(),
        submissionMethod: 'Physical',
        submissionInfo: submissionInfo.trim(),
        ...(attachmentUrls.length
          ? {
              fileUrl: attachmentUrls[0],
              fileUrls: attachmentUrls,
              attachments: assignmentAttachments,
            }
          : {}),
      });
      if (result.success) {
        Toast.show({ type: 'success', text1: 'Assignment Posted' });
        setTitle('');
        setSubmissionInfo('Submit in-person');
        setSelectedFile(null);
        setSelectedImages([]);
        setDate(new Date());
        setActionProgress({
          action: 'Creating assignment',
          status: 'Refreshing course information...',
          progress: 90,
        });
        await onRefresh?.();
        completed = true;
        setActionProgress({
          action: 'Creating assignment',
          status: 'Assignment created successfully.',
          progress: 100,
        });
        onClose();
      } else {
        setActionProgress(null);
        Toast.show({
          type: 'error',
          text1: 'Creation Failed',
          text2: result.error || 'Server error occurred while executing.',
        });
      }
    } catch (error: any) {
      setActionProgress(null);
      Toast.show({
        type: 'error',
        text1: 'System Error',
        text2:
          error.message || 'An unexpected execution thread failure occurred.',
      });
    } finally {
      setIsSaving(false);
      setIsUploadingMedia(false);
      if (!completed) setActionProgress(null);
    }
  };

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        transparent
        onRequestClose={onClose}
      >
        <Pressable style={CourseActionStyles.modalOverlay} onPress={onClose}>
          <Pressable
            style={[
              CourseActionStyles.assignmentModalContent,
              { backgroundColor: colors.backgroundSecondary },
            ]}
            onPress={() => {}}
          >
            <View style={CourseActionStyles.sheetGrabber} />
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text
                style={[
                  CourseActionStyles.modalTitle,
                  { color: colors.textDarker },
                ]}
              >
                Create New Assignment
              </Text>

              <TextInput
                style={[
                  CourseActionStyles.input,
                  { color: colors.text, borderColor: colors.border },
                ]}
                placeholder="Assignment Title (e.g. Mid-term Project)"
                value={title}
                multiline
                onChangeText={setTitle}
                placeholderTextColor={colors.inputTextHolder}
              />
              {/* Submission Info Input Field */}
              <Text style={[CourseActionStyles.label, { color: colors.text }]}>
                Submission Routing Instructions:
              </Text>
              <TextInput
                style={[
                  CourseActionStyles.input,
                  { color: colors.text, borderColor: colors.border },
                ]}
                placeholder="e.g. Submit to your course rep"
                value={submissionInfo}
                onChangeText={setSubmissionInfo}
                placeholderTextColor={colors.inputTextHolder}
              />

              <TouchableOpacity
                style={[
                  CourseActionStyles.dateSelector,
                  { backgroundColor: colors.btnColor },
                ]}
                onPress={() => setOpen(true)}
              >
                <MaterialIcons
                  name="calendar-month"
                  size={20}
                  color={colors.btnTextColor}
                />
                <Text
                  style={[
                    CourseActionStyles.dateText,
                    { color: colors.btnTextColor },
                  ]}
                >
                  Due: {date.toLocaleDateString()} ·{' '}
                  {date.toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </Text>
              </TouchableOpacity>
              {Platform.OS !== 'web' && (
                <DatePicker
                  modal
                  open={open}
                  date={date}
                  mode="datetime"
                  locale="en"
                  minimumDate={new Date()}
                  onConfirm={datei => {
                    setOpen(false);
                    setDate(datei);
                  }}
                  onCancel={() => setOpen(false)}
                />
              )}

              {/* Fixed Submission Mode View */}
              <Text style={[CourseActionStyles.label, { color: colors.text }]}>
                Submission Method:
              </Text>
              <Text
                style={[
                  CourseActionStyles.methodBtnText,
                  { color: colors.primary },
                ]}
              >
                Physical Submission Only
              </Text>

              {/* Asset Attachment Actions Panel */}
              <Text style={[CourseActionStyles.label, { color: colors.text }]}>
                Attachment Brief (Optional):
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 15 }}>
                <TouchableOpacity
                  style={[
                    CourseActionStyles.filePickerBtn,
                    { borderColor: colors.primary },
                  ]}
                  onPress={handlePickFile}
                >
                  <MaterialIcons
                    name="insert-drive-file"
                    size={18}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      CourseActionStyles.filePickerText,
                      { color: colors.primary },
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {selectedFile?.name || 'Pick Document'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    CourseActionStyles.filePickerBtn,
                    { borderColor: colors.primary },
                  ]}
                  onPress={handlePickImage}
                >
                  <MaterialIcons
                    name="image"
                    size={18}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      CourseActionStyles.filePickerText,
                      { color: colors.primary },
                    ]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    Add Images{' '}
                    {selectedImages.length
                      ? `(${selectedImages.length}/5)`
                      : ''}
                  </Text>
                </TouchableOpacity>
              </View>
              {selectedImages.length > 0 && (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 10,
                    marginBottom: 15,
                  }}
                >
                  {selectedImages.map((uri, index) => (
                    <View
                      key={`${uri}-${index}`}
                      style={{ width: 76, height: 76, position: 'relative' }}
                    >
                      <Image
                        source={{ uri }}
                        style={{
                          width: 76,
                          height: 76,
                          borderRadius: 10,
                          backgroundColor: colors.border,
                        }}
                        accessibilityLabel={`Assignment image ${index + 1}`}
                      />
                      <TouchableOpacity
                        onPress={() =>
                          setSelectedImages(images =>
                            images.filter(
                              (_, imageIndex) => imageIndex !== index,
                            ),
                          )
                        }
                        disabled={isSaving}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove assignment image ${index + 1}`}
                        style={{
                          position: 'absolute',
                          top: -6,
                          right: -6,
                          width: 24,
                          height: 24,
                          borderRadius: 12,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: colors.primary,
                        }}
                      >
                        <MaterialIcons name="close" size={16} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <View style={CourseActionStyles.modalActions}>
                <TouchableOpacity
                  style={[
                    CourseActionStyles.cancelBtn,
                    { borderColor: colors.primary },
                  ]}
                  onPress={onClose}
                  disabled={isSaving || isUploadingMedia}
                >
                  <Text
                    style={[
                      CourseActionStyles.cancelBtnText,
                      { color: colors.primary },
                    ]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
                <CustomButton
                  title={
                    isUploadingMedia
                      ? 'Uploading Asset...'
                      : isSaving
                        ? 'Creating...'
                        : 'Add Assignment'
                  }
                  onPress={handleCreate}
                  disabled={isSaving}
                  isLoading={isSaving}
                  style={CourseActionStyles.saveBtn}
                />
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
      {Platform.OS === 'web' && (
        <WebDateTimePickerModal
          visible={open}
          title="Choose assignment due date and time"
          type="datetime-local"
          value={toLocalDateTimeInputValue(date)}
          min={toLocalDateTimeInputValue(new Date())}
          colors={colors}
          onChange={value => {
            const selectedDate = new Date(value);
            if (!Number.isNaN(selectedDate.getTime())) {
              setDate(selectedDate);
            }
          }}
          onClose={() => setOpen(false)}
        />
      )}
      {actionProgress && (
        <ActionProgressModal
          action={actionProgress.action}
          status={actionProgress.status}
          progress={actionProgress.progress}
          onComplete={() => setActionProgress(null)}
        />
      )}
    </>
  );
};
export const AddExceptionModal = ({
  visible,
  onClose,
  course,
  onSave,
  isSaving,
  selectedLecture,
}: AddExceptionProps) => {
  // Hooks must run on every render, so the `course` guard comes after them.
  const user = useAppSelector(state => state.user);
  const { colors } = useTheme();
  const [category, setCategory] =
    useState<CourseException['reasonCategory']>('Personal');
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (visible) {
      setCategory('Personal');
      setReason('');
    }
  }, [visible, selectedLecture?.id]);
  if (!course || !selectedLecture) {
    return null;
  }

  const handleSubmit = () => {
    if (!reason.trim()) {
      return Toast.show({
        type: 'error',
        text1: 'Please provide a reason for your request.',
        position: 'bottom',
      });
    }

    const newException: Partial<CourseException> = {
      studentId: user.uid,
      studentInfo: {
        fullname: `${user.firstname} ${user.lastname}`,
        matricNumber: user.matricNumber,
      },
      courseInfo: {
        courseTitle: course.courseTitle,
        courseCode: course.courseCode,
      },
      courseId: course.courseId,
      lectureId: selectedLecture.id,
      reasonCategory: category,
      reason: reason,
      status: 'pending',
      date: new Date().toISOString(),
    };
    onSave(newException);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <Pressable
        style={CourseActionStyles.upgradedModalOverlay}
        onPress={onClose}
      >
        <TouchableWithoutFeedback>
          <View
            style={[
              CourseActionStyles.upgradedModalSheet,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <View style={CourseActionStyles.upgradedSheetHeader}>
              <View>
                <Text
                  style={[
                    CourseActionStyles.upgradedSheetTitle,
                    { color: colors.textDarker },
                  ]}
                >
                  Request Exception
                </Text>
                <Text
                  style={[
                    CourseActionStyles.upgradedSheetSubtitle,
                    { color: colors.text },
                  ]}
                >
                  Exception request for {course.courseTitle}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose}>
                <MaterialIcons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 30 }}
            >
              <View
                style={[
                  CourseActionStyles.selectedExceptionLecture,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                  },
                ]}
              >
                <MaterialIcons
                  name="event"
                  size={22}
                  color={colors.primary}
                  style={CourseActionStyles.selectedExceptionIcon}
                />
                <View style={CourseActionStyles.selectedExceptionDetails}>
                  <Text
                    style={[
                      CourseActionStyles.selectedExceptionTopic,
                      { color: colors.textDarker },
                    ]}
                    numberOfLines={2}
                  >
                    {selectedLecture.topicName}
                  </Text>
                  <Text
                    style={[
                      CourseActionStyles.selectedExceptionDate,
                      { color: colors.text },
                    ]}
                  >
                    {safeFormatDate(selectedLecture.date)}
                  </Text>
                </View>
                <MaterialIcons
                  name="check-circle"
                  size={20}
                  color={colors.success}
                />
              </View>
              <Text style={[CourseActionStyles.label, { color: colors.text }]}>
                Reason Category
              </Text>
              <View style={CourseActionStyles.categoryGrid}>
                {(
                  [
                    'Medical',
                    'Family Emergency',
                    'Technical Issue',
                    'Personal',
                    'Other',
                  ] as const
                ).map(cat => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      CourseActionStyles.catBtn,
                      { borderColor: colors.border },
                      category === cat && {
                        ...CourseActionStyles.catBtnActive,
                        backgroundColor: colors.primary,
                        borderColor: colors.primary,
                      },
                    ]}
                    onPress={() => setCategory(cat)}
                  >
                    <Text
                      style={[
                        CourseActionStyles.catBtnText,
                        category === cat
                          ? { color: '#fff' }
                          : { color: colors.text },
                      ]}
                    >
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                style={[
                  CourseActionStyles.textArea,
                  { color: colors.text, borderColor: colors.border },
                ]}
                placeholder="Explain your reason in detail..."
                multiline
                numberOfLines={5}
                value={reason}
                onChangeText={setReason}
                placeholderTextColor={colors.inputTextHolder}
              />

              <View
                style={[
                  CourseActionStyles.costWarning,
                  { borderLeftColor: colors.primary },
                ]}
              >
                <MaterialIcons
                  name="info-outline"
                  size={19}
                  color={colors.primary}
                />
                <Text
                  style={[
                    CourseActionStyles.costText,
                    { color: colors.primary, flex: 1 },
                  ]}
                >
                  Exception requests are free. Explain your reason and your
                  lecturer will review the request.
                </Text>
              </View>

              <View style={CourseActionStyles.modalActions}>
                <TouchableOpacity
                  style={[
                    CourseActionStyles.cancelBtn,
                    { borderColor: colors.primary },
                  ]}
                  onPress={onClose}
                >
                  <Text
                    style={[
                      CourseActionStyles.cancelBtnText,
                      { color: colors.primary },
                    ]}
                  >
                    Cancel
                  </Text>
                </TouchableOpacity>
                <CustomButton
                  title={isSaving ? 'Submitting...' : 'Submit Request'}
                  onPress={handleSubmit}
                  disabled={isSaving}
                  isLoading={isSaving}
                  style={CourseActionStyles.saveBtn}
                />
              </View>
            </ScrollView>
          </View>
        </TouchableWithoutFeedback>
      </Pressable>
    </Modal>
  );
};
export const DetailHeader = ({
  title,
  searchQuery,
  setSearchQuery,
  placeholder,
  userRole,
}: HeaderProps) => {
  const { colors } = useTheme();
  const shouldShowSearch = !(
    title === 'Assessments' ||
    userRole === 'student' ||
    title === 'QuickPublicClass' ||
    title === 'Set Lecture Schedule' ||
    title === 'Grade Accelerator'
  );

  return (
    <>
      {shouldShowSearch && (
        <View
          style={[
            CourseActionStyles.searchBarWrapper,
            { backgroundColor: colors.backgroundSecondary },
          ]}
        >
          <View
            style={[
              CourseActionStyles.searchBarInner,
              { borderColor: colors.border },
            ]}
          >
            <MaterialIcons
              name="search"
              size={20}
              color={colors.inputTextHolder}
              style={CourseActionStyles.searchIcon}
            />
            <TextInput
              style={[CourseActionStyles.searchInput, { color: colors.text }]}
              placeholder={placeholder || `Search ${title}...`}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor={colors.inputTextHolder}
              clearButtonMode="while-editing"
            />
            {/* Android Clear Button Logic */}
            {searchQuery.length > 0 && Platform.OS === 'android' && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <MaterialIcons
                  name="cancel"
                  size={18}
                  color={colors.inputTextHolder}
                  style={{ padding: 10 }}
                />
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    </>
  );
};
export const RenderContents = ({
  course,
  onRefresh,
}: {
  course: Course | null;
  onRefresh: () => void;
}) => {
  const currentUser = useAppSelector(state => state.user);
  const userRole = currentUser?.usertype;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [contents, setContents] = useState<string[]>(
    course?.courseContents || [],
  );
  const [actionProgress, setActionProgress] = useState<{
    action: string;
    status: string;
    progress: number;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [isModalVisible, setModalVisible] = useState(false);
  const [currentText, setCurrentText] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [isExtractingContent, setIsExtractingContent] = useState(false);
  const [selectedImageName, setSelectedImageName] = useState<string | null>(
    null,
  );
  const { pickImage } = useMediaPicker();
  const shouldShowSearch = !(userRole === 'student' || false);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [selectedCourseContent, setSelectedCourseContent] = useState<{
    index: number;
    topicName: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setContents(course?.courseContents || []);
  }, [course?.courseContents]);

  if (!course) {
    console.log('Course details missing.');
    return null;
  }

  const filteredData = contents.filter((item: string) =>
    item.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const openModal = (index: number | null = null) => {
    setEditingIndex(index);
    setCurrentText(index !== null ? contents[index] : '');
    setSelectedImageName(null);
    setModalVisible(true);
  };
  const handleDeletePress = (index: number) => {
    setSelectedCourseContent({
      index,
      topicName: contents[index],
    });
    setDeleteModalVisible(true);
  };
  const confirmDelete = async () => {
    if (selectedCourseContent === null) return;

    const { index } = selectedCourseContent;

    try {
      setIsDeleting(true);

      const result = await deleteCourseContent(course.courseId, index);

      if (result.success) {
        setContents(contents.filter((_, i) => i !== index));
        await onRefresh();
        setDeleteModalVisible(false);
        setSelectedCourseContent(null);
        Toast.show({
          type: 'success',
          text1: 'Topic Removed',
          position: 'bottom',
          bottomOffset: insets.bottom || 20,
        });
      } else {
        Toast.show({
          type: 'error',
          text1: 'Delete Failed',
          text2: result.error,
          position: 'bottom',
          bottomOffset: insets.bottom || 20,
        });
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSave = async () => {
    if (!currentText.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Empty Topic',
        position: 'bottom',
        bottomOffset: insets.bottom || 20,
      });
      return;
    }

    const isEditing = editingIndex !== null;
    setActionProgress({
      action: isEditing ? 'Updating course content' : 'Creating course content',
      status: 'Saving course content...',
      progress: 15,
    });
    let completed = false;
    try {
      const result = isEditing
        ? await updateCourseContent(course.courseId, editingIndex, currentText)
        : await createCourseContent(course.courseId, currentText);

      if (!result.success) {
        setActionProgress(null);
        Toast.show({
          type: 'error',
          text1: 'Sync Error',
          text2: result.error,
          position: 'bottom',
          bottomOffset: insets.bottom || 20,
        });
        return;
      }

      setActionProgress({
        action: isEditing
          ? 'Updating course content'
          : 'Creating course content',
        status: 'Refreshing course information...',
        progress: 78,
      });
      await onRefresh();
      if (Array.isArray(result.data)) setContents(result.data);
      else if (isEditing) {
        setContents(current =>
          current.map((topic, index) =>
            index === editingIndex ? currentText : topic,
          ),
        );
      } else {
        setContents(current => [...current, currentText]);
      }

      setModalVisible(false);
      completed = true;
      setActionProgress({
        action: isEditing
          ? 'Updating course content'
          : 'Creating course content',
        status: isEditing
          ? 'Course content updated.'
          : 'Course content created.',
        progress: 100,
      });
      Toast.show({
        type: 'success',
        text1: isEditing ? 'Topic Updated' : 'Topic Added',
        position: 'bottom',
        bottomOffset: insets.bottom || 20,
      });
    } catch (error: any) {
      setActionProgress(null);
      Toast.show({
        type: 'error',
        text1: 'Course Content Failed',
        text2: error?.message || 'Could not save course content.',
        position: 'bottom',
        bottomOffset: insets.bottom || 20,
      });
    } finally {
      if (!completed) setActionProgress(null);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <PageHeader
        title={
          userRole === 'lecturer'
            ? 'Curriculum Management'
            : 'Syllabus Overview'
        }
        rightElement={
          userRole === 'lecturer' && (
            <CustomButton
              title="Add New Topic"
              onPress={() => openModal()}
              iconName="add"
              iconColor="#fff"
              style={CourseActionStyles.addContentBtn}
            />
          )
        }
      />
      {shouldShowSearch && (
        <CourseSearchBar
          shouldShowSearch={shouldShowSearch}
          textInput={searchQuery}
          setTextInput={setSearchQuery}
          placeholder="Search topics, or notes..."
          colors={colors}
          CourseActionStyles={CourseActionStyles}
        />
      )}
      <FlatList
        data={filteredData}
        keyExtractor={(_, i) => i.toString()}
        contentContainerStyle={[
          CourseActionStyles.listPadding,
          { paddingBottom: insets.bottom + 20, flexGrow: 1 },
        ]}
        renderItem={({ item, index }) => (
          <View
            style={[
              CourseActionStyles.contentRow,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <View style={CourseActionStyles.numberCircle}>
              <Text
                style={[CourseActionStyles.numberText, { color: colors.text }]}
              >
                Wk {index + 1}
              </Text>
            </View>
            <Text
              style={[CourseActionStyles.topicText, { color: colors.text }]}
            >
              {item}
            </Text>

            {userRole === 'lecturer' && (
              <View style={CourseActionStyles.actionRow}>
                <TouchableOpacity
                  onPress={() => openModal(index)}
                  style={CourseActionStyles.iconBtn}
                >
                  <MaterialIcons name="edit" size={20} color={colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDeletePress(index)}
                  style={CourseActionStyles.iconBtn}
                >
                  <MaterialIcons
                    name="delete"
                    size={20}
                    color={colors.primary}
                  />
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            iconName="search-off"
            title="Course Contents Not Found"
            subtitle={
              userRole === 'lecturer'
                ? "You haven't uploaded any course content yet."
                : "Your Instructor hasn't uploaded any course content for this course yet."
            }
            buttonText={userRole === 'lecturer' ? 'Add First Topic' : 'Refresh'}
            onPress={userRole === 'lecturer' ? () => openModal() : onRefresh}
          />
        }
      />
      <Modal visible={isModalVisible} transparent animationType="fade">
        <Pressable
          style={CourseActionStyles.modalOverlay}
          onPress={() => setModalVisible(false)}
        >
          <TouchableWithoutFeedback>
            <View style={CourseActionStyles.centeredView}>
              <View
                style={[
                  CourseActionStyles.editModalContent,
                  { backgroundColor: colors.backgroundSecondary },
                ]}
              >
                <Text
                  style={[
                    CourseActionStyles.modalTitle,
                    { color: colors.textDarker },
                  ]}
                >
                  {editingIndex !== null
                    ? 'Edit Course Content'
                    : 'Create Course Content'}
                </Text>
                {!!selectedImageName && (
                  <Text
                    style={{
                      color: colors.text,
                      fontSize: 12,
                      marginBottom: 8,
                    }}
                    numberOfLines={1}
                  >
                    {selectedImageName}
                  </Text>
                )}
                <TextInput
                  style={[
                    CourseActionStyles.input,
                    {
                      color: colors.text,
                      borderColor: colors.border,
                      minHeight: 140,
                      maxHeight: 260,
                      textAlignVertical: 'top',
                    },
                  ]}
                  value={currentText}
                  onChangeText={setCurrentText}
                  placeholder="Enter course content..."
                  multiline
                  placeholderTextColor={colors.primaryTint}
                />
                <View style={CourseActionStyles.modalActions}>
                  <TouchableOpacity
                    style={[
                      CourseActionStyles.cancelBtn,
                      { borderColor: colors.border },
                    ]}
                    onPress={() => setModalVisible(false)}
                  >
                    <Text
                      style={[
                        CourseActionStyles.cancelBtnText,
                        { color: colors.primary },
                      ]}
                    >
                      Cancel
                    </Text>
                  </TouchableOpacity>
                  <CustomButton
                    title={
                      editingIndex !== null ? 'Save Changes' : 'Create Content'
                    }
                    onPress={handleSave}
                    style={CourseActionStyles.saveBtn}
                    disabled={isExtractingContent}
                  />
                </View>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Pressable>
      </Modal>
      <ActionModal
        visible={deleteModalVisible}
        onClose={() => {
          if (!isDeleting) {
            setDeleteModalVisible(false);
            setSelectedCourseContent(null);
          }
        }}
        onContinue={confirmDelete}
        title="Delete Topic?"
        subtitle={`Are you sure you want to delete the selected course content? This action cannot be undone.`}
        continueText="Delete"
        loading={isDeleting}
      />
      {actionProgress && (
        <ActionProgressModal
          action={actionProgress.action}
          status={actionProgress.status}
          progress={actionProgress.progress}
          onComplete={() => setActionProgress(null)}
        />
      )}
    </View>
  );
};
export const RenderMaterials: React.FC<RenderMaterialsProps> = ({
  course,
  onRefresh,
}) => {
  const currentUser = useAppSelector((state: any) => state.user);
  const userRole = currentUser?.usertype;
  const { colors } = useTheme();
  const { pickDocument } = useMediaPicker();
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [isUploadModalVisible, setIsUploadModalVisible] = useState(false);
  const [uploadTitleInput, setUploadTitleInput] = useState('');
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [isUploading, setIsUploading] = useState(false);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const [actionProgress, setActionProgress] = useState<{
    action: string;
    status: string;
    progress: number;
  } | null>(null);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [selectedResource, setSelectedResource] =
    useState<CourseResource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [expandedResourceId, setExpandedResourceId] = useState<string | null>(
    null,
  );
  if (!course) {
    return null;
  }

  const shouldShowSearch = userRole !== 'student';

  // Normalize resources (handles array / object-map / string / missing shapes)
  const rawResources: any = (course as any)?.resources;
  const resourceArray: any[] = Array.isArray(rawResources)
    ? rawResources
    : rawResources && typeof rawResources === 'object'
      ? Object.values(rawResources)
      : [];
  const formattedResources: CourseResource[] = resourceArray
    .filter(
      res =>
        res != null && (typeof res === 'string' || typeof res === 'object'),
    )
    .map((res: any, index) => {
      if (typeof res === 'string') {
        return {
          resourceId: `legacy_${index}`,
          resourceTitle: res.split('/').pop() || 'General Reference',
          resourceUrl: res,
          resourceSize: 'Unknown size',
          resourceMimetype: 'application/pdf',
        };
      }
      return {
        resourceId: String(res.resourceId ?? res.id ?? `res_${index}`),
        resourceTitle: String(
          res.resourceTitle ?? res.title ?? res.name ?? 'Untitled Document',
        ),
        resourceUrl: String(res.resourceUrl ?? res.url ?? ''),
        resourceSize: (res.resourceSize ?? res.size ?? 'Unknown size') as any,
        resourceMimetype: String(
          res.resourceMimetype ??
            res.mimetype ??
            res.type ??
            'application/octet-stream',
        ),
        uploadedAt: res.uploadedAt ?? res.createdAt,
        uploadedBy: res.uploadedBy ?? course.instructorName,
        uploadedById: res.uploadedById,
      } as CourseResource;
    })
    .filter(r => !!r.resourceUrl);
  const handleOpenPicker = async () => {
    try {
      const fileData = await pickDocument();
      if (fileData) {
        const maxSize = 15 * 1024 * 1024;
        if (fileData.size && fileData.size > maxSize) {
          Toast.show({
            type: 'error',
            text1: 'File Too Large',
            text2: 'Choose a course material smaller than 15 MB.',
          });
          return;
        }
        const allowedExtension =
          /\.(pdf|doc|docx|ppt|pptx|xls|xlsx|txt|csv|jpe?g|png|webp|heic|heif)$/i;
        if (!allowedExtension.test(fileData.name || '')) {
          Toast.show({
            type: 'error',
            text1: 'Unsupported File',
            text2: 'Upload PDF, Office, text, CSV, or image files.',
          });
          return;
        }
        setSelectedFile(fileData);
        setUploadTitleInput(fileData.name?.replace(/\.[^/.]+$/, '') || '');
        setIsUploadModalVisible(true);
      }
    } catch (err: any) {
      if (!(
        isErrorWithCode(err) && err.code === errorCodes.OPERATION_CANCELED
      )) {
        Toast.show({
          type: 'error',
          text1: 'Document Error',
          text2: 'Could not select document.',
        });
      }
    }
  };
  const handleConfirmUpload = async () => {
    if (!selectedFile || isUploading) return;
    if (!uploadTitleInput.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Title Required',
        text2: 'Enter a title before uploading.',
      });
      return;
    }

    const uploadController = new AbortController();
    uploadAbortRef.current = uploadController;
    setActionProgress({
      action: 'Uploading course material',
      status: 'Preparing your file...',
      progress: 10,
    });
    let completed = false;
    try {
      setIsUploading(true);
      setActionProgress({
        action: 'Uploading course material',
        status: 'Uploading file and saving course material...',
        progress: 55,
      });
      const apiResult = await saveCourseMaterial(
        course.courseId,
        {
          resourceTitle:
            uploadTitleInput.trim() ||
            selectedFile.name ||
            'Untitled Document',
          file: {
            uri: selectedFile.uri,
            name: selectedFile.name || 'course-material',
            type:
              selectedFile.type ||
              selectedFile.mimeType ||
              'application/octet-stream',
          },
        },
        uploadController.signal,
        progress => {
          setActionProgress({
            action: 'Uploading course material',
            status: 'Uploading file and saving course material...',
            progress,
          });
        },
      );
      if (apiResult.success) {
        Toast.show({
          type: 'success',
          text1: 'Material Uploaded Successfully',
        });
        setIsUploadModalVisible(false);
        setSelectedFile(null);
        setUploadTitleInput('');
        setActionProgress({
          action: 'Uploading course material',
          status: 'Refreshing course information...',
          progress: 88,
        });
        await onRefresh();
        completed = true;
        setActionProgress({
          action: 'Uploading course material',
          status: 'Course material uploaded successfully.',
          progress: 100,
        });
      } else {
        throw new Error(apiResult.error || 'Backend synchronization failed.');
      }
    } catch (err: any) {
      if (uploadController.signal.aborted) {
        setActionProgress(null);
        return;
      }
      setActionProgress(null);
      Toast.show({
        type: 'error',
        text1: 'Upload Failed',
        text2: err?.message || 'Please try again later.',
      });
    } finally {
      uploadAbortRef.current = null;
      setIsUploading(false);
      if (!completed) setActionProgress(null);
    }
  };
  const handleDownload = async (
    url: string,
    fileName: string,
    mimeType?: string,
  ) => downloadFile(url, fileName, mimeType);
  const handleDeleteClick = (resource: CourseResource) => {
    setSelectedResource(resource);
    setDeleteModalVisible(true);
  };
  const confirmDelete = async () => {
    if (!selectedResource) return;
    try {
      setIsDeleting(true);
      const apiResult = await deleteCourseMaterial(course.courseId, {
        resourceId: selectedResource.resourceId,
      });

      if (apiResult.success) {
        Toast.show({ type: 'success', text1: 'Material Deleted Successfully' });
        setDeleteModalVisible(false);
        setSelectedResource(null);
        await onRefresh();
      } else {
        throw new Error(apiResult.error || 'Backend failed to delete asset.');
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Deletion Failed',
        text2: err?.message || 'Please try again',
      });
    } finally {
      setIsDeleting(false);
    }
  };
  const filteredData = formattedResources.filter(
    item =>
      item?.resourceTitle
        ?.toLowerCase()
        .includes((searchQuery || '').toLowerCase()) ||
      item?.resourceUrl
        ?.toLowerCase()
        .includes((searchQuery || '').toLowerCase()),
  );
  const formatBytes = (bytes?: number | string) => {
    if (!bytes || typeof bytes !== 'number') return '';
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <View
      style={[
        CourseActionStyles.container,
        { backgroundColor: colors.background },
      ]}
    >
      <PageHeader
        title="Course Materials"
        rightElement={
          userRole === 'lecturer' ? (
            <TouchableOpacity
              style={[
                CourseActionStyles.primaryButton,
                { backgroundColor: colors.primary },
              ]}
              onPress={handleOpenPicker}
              activeOpacity={0.8}
            >
              <MaterialIcons name="add" size={18} color="#fff" />
              <Text style={CourseActionStyles.primaryButtonText}>
                Add Material
              </Text>
            </TouchableOpacity>
          ) : null
        }
      />
      {shouldShowSearch && (
        <View
          style={[
            CourseActionStyles.searchContainer,
            { backgroundColor: colors.backgroundSecondary || '#f5f5f5' },
          ]}
        >
          <MaterialIcons
            name="search"
            size={20}
            color="#888"
            style={{ marginRight: 8 }}
          />
          <TextInput
            style={[CourseActionStyles.searchInput, { color: colors.text }]}
            placeholder="Search documents..."
            placeholderTextColor="#888"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialIcons name="close" size={18} color="#888" />
            </TouchableOpacity>
          )}
        </View>
      )}
      <FlatList
        data={filteredData}
        keyExtractor={item => item.resourceId}
        refreshing={refreshing}
        onRefresh={onRefresh}
        contentContainerStyle={[
          CourseActionStyles.listContent,
          { paddingBottom: insets.bottom + 24 },
        ]}
        renderItem={({ item }) => {
          const urlFileName =
            item.resourceUrl.split('?')[0].split('/').pop() || 'document';
          const titleExtension = item.resourceTitle.match(
            /\.[a-z0-9]{2,5}$/i,
          )?.[0];
          const mimeExtension =
            item.resourceMimetype?.split('/').pop()?.replace('vnd.', '') ||
            'pdf';
          const fileName =
            titleExtension
              ? item.resourceTitle
              : `${item.resourceTitle}.${urlFileName.includes('.') ? urlFileName.split('.').pop() : mimeExtension}`;
          const formattedSize = formatBytes(item.resourceSize as number);
          const expanded = expandedResourceId === item.resourceId;
          const uploadedByYou = isCurrentUserAuthor(
            item.uploadedById,
            item.uploadedBy,
            currentUser || {},
          );

          return (
            <View
              style={[
                CourseActionStyles.materialCard,
                { backgroundColor: colors.backgroundSecondary || '#ffffff' },
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  LayoutAnimation.configureNext(
                    LayoutAnimation.Presets.easeInEaseOut,
                  );
                  setExpandedResourceId(expanded ? null : item.resourceId);
                }}
                style={CourseActionStyles.accordionHeader}
              >
                <View
                  style={[
                    CourseActionStyles.iconContainer,
                    { backgroundColor: `${colors.primary}15` },
                  ]}
                >
                  <MaterialIcons
                    name="insert-drive-file"
                    size={24}
                    color={colors.primary}
                  />
                </View>

                <View style={CourseActionStyles.cardInfo}>
                  <Text
                    style={[
                      CourseActionStyles.materialTitle,
                      { color: colors.text },
                    ]}
                    numberOfLines={1}
                  >
                    {item.resourceTitle}
                  </Text>
                  <View style={CourseActionStyles.metaRow}>
                    {formattedSize ? (
                      <Text style={CourseActionStyles.metaText}>
                        {formattedSize}
                      </Text>
                    ) : null}
                    {item.resourceMimetype && (
                      <Text style={CourseActionStyles.metaText}>
                        • {item.resourceMimetype.split('/').pop()?.toUpperCase()}
                      </Text>
                    )}
                  </View>
                </View>
                <MaterialIcons
                  name={expanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
                  size={22}
                  color={colors.text}
                />
              </TouchableOpacity>

              {expanded && (
                <View
                  style={[
                    CourseActionStyles.accordionContent,
                    { borderTopColor: colors.border },
                  ]}
                >
                  <Text
                    style={[
                      CourseActionStyles.detailLabel,
                      { color: colors.textDarker },
                    ]}
                  >
                    {uploadedByYou ? 'Uploaded by you' : 'Uploaded by'}
                  </Text>
                  {!uploadedByYou && (
                    <Text
                      style={[
                        CourseActionStyles.detailValue,
                        { color: colors.text },
                      ]}
                    >
                      {item.uploadedBy || course.instructorName || 'Your lecturer'}
                    </Text>
                  )}
                  <Text
                    style={[
                      CourseActionStyles.detailLabel,
                      { color: colors.textDarker },
                    ]}
                  >
                    Uploaded
                  </Text>
                  <Text
                    style={[
                      CourseActionStyles.detailValue,
                      { color: colors.text },
                    ]}
                  >
                    {item.uploadedAt
                      ? safeFormatDate(item.uploadedAt)
                      : 'Date unavailable'}
                  </Text>
                  <View style={CourseActionStyles.accordionActions}>
                    <TouchableOpacity
                      style={[
                        CourseActionStyles.downloadButton,
                        { backgroundColor: colors.primary },
                      ]}
                      onPress={() =>
                        handleDownload(
                          item.resourceUrl,
                          fileName,
                          item.resourceMimetype,
                        )
                      }
                    >
                      <MaterialIcons name="download" size={18} color="#fff" />
                      <Text style={CourseActionStyles.downloadButtonText}>
                        Download
                      </Text>
                    </TouchableOpacity>
                    {userRole === 'lecturer' && (
                      <TouchableOpacity
                        style={[
                          CourseActionStyles.deleteButton,
                          { borderColor: colors.border },
                        ]}
                        onPress={() => handleDeleteClick(item)}
                      >
                        <MaterialIcons
                          name="delete-outline"
                          size={18}
                          color="#FF3B30"
                        />
                        <Text
                          style={[
                            CourseActionStyles.deleteButtonText,
                            { color: '#FF3B30' },
                          ]}
                        >
                          Delete
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            title="No Materials Found"
            subtitle={
              userRole === 'lecturer'
                ? "You haven't uploaded any resources for this course yet."
                : "Your instructor hasn't posted any materials yet."
            }
            iconName="folder-open"
          />
        }
      />
      <Modal visible={isUploadModalVisible} transparent animationType="fade">
        <View style={CourseActionStyles.modalOverlay}>
          <View
            style={[
              CourseActionStyles.modalContent,
              { backgroundColor: colors.background },
            ]}
          >
            <Text
              style={[
                CourseActionStyles.modalHeaderTitle,
                { color: colors.text },
              ]}
            >
              Upload Material
            </Text>
            <Text
              style={[CourseActionStyles.modalSubText, { color: colors.text }]}
            >
              Provide a custom title for your document.
            </Text>

            <TextInput
              style={[
                CourseActionStyles.titleInput,
                { color: colors.text, borderColor: colors.border || '#ddd' },
              ]}
              placeholder="Resource Title (e.g., Week 1 Lecture Notes)"
              placeholderTextColor={colors.inputTextHolder}
              value={uploadTitleInput}
              onChangeText={setUploadTitleInput}
            />

            {selectedFile && (
              <View style={CourseActionStyles.filePreviewBadge}>
                <MaterialIcons
                  name="attach-file"
                  size={16}
                  color={colors.primary}
                />
                <Text
                  style={[
                    CourseActionStyles.filePreviewText,
                    { color: colors.text },
                  ]}
                  numberOfLines={1}
                >
                  {selectedFile.name} ({formatBytes(selectedFile.size)})
                </Text>
              </View>
            )}

            <View style={CourseActionStyles.modalButtonRow}>
              <TouchableOpacity
                style={[
                  CourseActionStyles.modalBtn,
                  CourseActionStyles.cancelBtn,
                ]}
                onPress={() => {
                  if (isUploading) {
                    uploadAbortRef.current?.abort();
                  } else {
                    setIsUploadModalVisible(false);
                    setSelectedFile(null);
                  }
                }}
              >
                <Text style={CourseActionStyles.cancelBtnText}>
                  {isUploading ? 'Cancel Upload' : 'Cancel'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  CourseActionStyles.modalBtn,
                  CourseActionStyles.submitBtn,
                  { backgroundColor: colors.primary },
                ]}
                onPress={handleConfirmUpload}
                disabled={isUploading}
              >
                {isUploading ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={CourseActionStyles.submitBtnText}>
                    Upload & Save
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      <ActionModal
        visible={deleteModalVisible}
        onClose={() => {
          if (!isDeleting) {
            setDeleteModalVisible(false);
            setSelectedResource(null);
          }
        }}
        onContinue={confirmDelete}
        title="Delete Material?"
        subtitle={`Are you sure you want to permanently delete "${selectedResource?.resourceTitle}"? This action cannot be undone.`}
        continueText="Delete"
        loading={isDeleting}
      />
      {actionProgress && (
        <ActionProgressModal
          action={actionProgress.action}
          status={actionProgress.status}
          progress={actionProgress.progress}
          onComplete={() => setActionProgress(null)}
        />
      )}
    </View>
  );
};
export const RenderAssignments = ({
  course,
  onCourseRefresh,
}: {
  course: Course | null;
  onCourseRefresh?: () => Promise<void>;
}) => {
  const { colors } = useTheme();
  const user = useAppSelector(state => state.user);
  const userRole = user?.usertype;
  const insets = useSafeAreaInsets();
  const [isModalVisible, setModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [localAssignments, setLocalAssignments] = useState<Assignment[]>(
    course?.assignments?.map(normalizeAssignment) || [],
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [expandedAssignmentId, setExpandedAssignmentId] = useState<
    string | null
  >(null);
  useEffect(() => {
    setLocalAssignments(course?.assignments?.map(normalizeAssignment) || []);
  }, [course?.assignments]);
  if (!course) {
    console.log('Course details missing.');
    return null;
  }

  const shouldShowSearch = !(userRole === 'student' || false);
  const filteredData = localAssignments.filter(
    (item: any) =>
      item?.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item?.fileUrl
        ?.split('/')
        .pop()
        ?.toLowerCase()
        .includes(searchQuery.toLowerCase()),
  );

  const isPastDue = (dueDate: string) => {
    const d = safeParseDate(dueDate);
    if (!d) return false;
    return new Date() > d;
  };

  const fetchAssignments = async () => {
    try {
      const response = await fetchAllAssignments(course.courseId);
      if (response.success && Array.isArray(response.data)) {
        setLocalAssignments(
          response.data.map(normalizeAssignment),
        );
      }
    } catch (error) {
      console.error('Refresh assignments failed:', error);
    }
  };
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([fetchAssignments(), onCourseRefresh?.()]);
    } finally {
      setRefreshing(false);
    }
  };
  const handleAssignmentDeletePress = (
    assignmentId: string,
    assignmentTitle: string,
  ) => {
    setSelectedAssignment({ id: assignmentId, title: assignmentTitle });
    setDeleteModalVisible(true);
  };
  const confirmAssignmentDelete = async () => {
    if (!selectedAssignment) return;
    try {
      setIsDeleting(true);
      const result = await deleteAssignment(
        course.courseId,
        selectedAssignment.id,
      );
      if (result.success) {
        Toast.show({
          type: 'success',
          text1: 'Assignment Removed',
          position: 'bottom',
          bottomOffset: insets.bottom > 0 ? insets.bottom : 20,
        });
        setDeleteModalVisible(false);
        setSelectedAssignment(null);
        await onRefresh();
      } else {
        Toast.show({
          type: 'error',
          text1: 'Deletion Failed',
          text2:
            result.error || 'Could not remove assignment, please try again.',
          position: 'bottom',
          bottomOffset: insets.bottom > 0 ? insets.bottom : 20,
        });
      }
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Network Error',
        text2: error.message || 'Server connection timed out.',
        position: 'bottom',
        bottomOffset: insets.bottom > 0 ? insets.bottom : 20,
      });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <View style={{ backgroundColor: colors.background, flex: 1 }}>
      <PageHeader
        title="Assignments"
        rightElement={
          userRole === 'lecturer' && (
            <CustomButton
              title="Create"
              onPress={() => setModalVisible(true)}
              iconName="add"
              iconColor="#fff"
              style={CourseActionStyles.addButton}
            />
          )
        }
      />
      {shouldShowSearch && (
        <CourseSearchBar
          shouldShowSearch={shouldShowSearch}
          textInput={searchQuery}
          setTextInput={setSearchQuery}
          placeholder="Search assignments..."
          colors={colors}
          CourseActionStyles={CourseActionStyles}
        />
      )}
      <FlatList
        data={filteredData || []}
        refreshing={refreshing}
        onRefresh={onRefresh}
        keyExtractor={(item, i) => item?.id || i.toString()}
        contentContainerStyle={[
          CourseActionStyles.listPadding,
          { paddingBottom: insets.bottom + 20, flexGrow: 1 },
        ]}
        renderItem={({ item }) => {
          const overdue = isPastDue(item.dueDate);
          const assignmentId = item.id || item.assignmentId || item._id;
          const assignmentKey =
            assignmentId || `assignment-${item.title}-${item.dueDate}`;
          const expanded = expandedAssignmentId === assignmentKey;
          const postedByYou = isCurrentUserAuthor(
            item.uploadedById,
            item.uploadedBy,
            user || {},
          );
          const attachments =
            item.attachments?.length
              ? item.attachments
              : (item.fileUrls || (item.fileUrl ? [item.fileUrl] : [])).map(
                  (url: string) => ({
                    url,
                    type: /\.(png|jpe?g|webp|gif|heic)$/i.test(url)
                      ? ('image' as const)
                      : ('file' as const),
                    fileName: url.split('?')[0].split('/').pop(),
                    mimeType: undefined,
                  }),
                );

          return (
            <View
              style={[
                CourseActionStyles.assignmentCard,
                { backgroundColor: colors.backgroundSecondary },
              ]}
            >
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  LayoutAnimation.configureNext(
                    LayoutAnimation.Presets.easeInEaseOut,
                  );
                  setExpandedAssignmentId(expanded ? null : assignmentKey);
                }}
                style={CourseActionStyles.accordionHeader}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      CourseActionStyles.assignmentName,
                      { color: colors.text },
                    ]}
                  >
                    {item.title}
                  </Text>
                  <Text
                    style={[
                      CourseActionStyles.methodText,
                      { color: colors.text },
                    ]}
                  >
                    Method of Submission: {item.submissionMethod}
                  </Text>
                  <Text
                    style={[
                      CourseActionStyles.dueDate,
                      overdue
                        ? { color: colors.primary }
                        : { color: colors.text },
                    ]}
                  >
                    {overdue ? 'Past Due: ' : 'Due: '}{' '}
                    {safeFormatDate(item?.dueDate)}
                  </Text>
                </View>
                <MaterialIcons
                  name={expanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
                  size={22}
                  color={colors.text}
                />
              </TouchableOpacity>
              {expanded && (
                <View
                  style={[
                    CourseActionStyles.accordionContent,
                    { borderTopColor: colors.border },
                  ]}
                >
                  <Text
                    style={[
                      CourseActionStyles.detailLabel,
                      { color: colors.textDarker },
                    ]}
                  >
                    {postedByYou ? 'Posted by you' : 'Posted by'}
                  </Text>
                  {!postedByYou && (
                    <Text
                      style={[
                        CourseActionStyles.detailValue,
                        { color: colors.text },
                      ]}
                    >
                      {item.uploadedBy || course.instructorName || 'Your lecturer'}
                    </Text>
                  )}
                  {!!item.submissionInfo && (
                    <>
                      <Text
                        style={[
                          CourseActionStyles.detailLabel,
                          { color: colors.textDarker },
                        ]}
                      >
                        Instructions
                      </Text>
                      <Text
                        style={[
                          CourseActionStyles.detailValue,
                          { color: colors.text },
                        ]}
                      >
                        {item.submissionInfo}
                      </Text>
                    </>
                  )}
                  {attachments.map((attachment, index) => (
                    <TouchableOpacity
                      key={`${attachment.url}-${index}`}
                      onPress={() =>
                        downloadFile(
                          attachment.url,
                          attachment.fileName || `Assignment attachment ${index + 1}`,
                          attachment.mimeType,
                        )
                      }
                      style={[
                        CourseActionStyles.attachmentRow,
                        {
                          borderColor: colors.border,
                          backgroundColor: colors.background,
                        },
                      ]}
                    >
                      <MaterialIcons
                        name={attachment.type === 'image' ? 'image' : 'description'}
                        size={20}
                        color={colors.primary}
                      />
                      <Text
                        numberOfLines={1}
                        style={[
                          CourseActionStyles.attachmentName,
                          { color: colors.text },
                        ]}
                      >
                        {attachment.fileName || 'Assignment attachment'}
                      </Text>
                      <MaterialIcons name="download" size={18} color={colors.primary} />
                    </TouchableOpacity>
                  ))}
                  {userRole === 'lecturer' && !overdue && assignmentId && (
                    <TouchableOpacity
                      style={[
                        CourseActionStyles.deleteButton,
                        { borderColor: colors.border, alignSelf: 'flex-start' },
                      ]}
                      onPress={() =>
                        handleAssignmentDeletePress(
                          assignmentId,
                          item?.title ?? 'Assignment',
                        )
                      }
                    >
                      <MaterialIcons
                        name="delete"
                        color="#FF3B30"
                        size={18}
                      />
                      <Text
                        style={[
                          CourseActionStyles.deleteButtonText,
                          { color: '#FF3B30' },
                        ]}
                      >
                        Delete assignment
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            iconName="content-paste-off"
            title="No Assignments Posted"
            subtitle="Check back later for upcoming tasks and deadlines."
            buttonText={
              userRole === 'lecturer' ? 'Create Assignment' : undefined
            }
            onPress={() => setModalVisible(true)}
          />
        }
      />
      <CreateAssignmentModal
        visible={isModalVisible}
        courseId={course.courseId}
        onClose={() => setModalVisible(false)}
        onRefresh={onRefresh}
        colors={colors}
      />
      <ActionModal
        visible={deleteModalVisible}
        onClose={() => {
          if (!isDeleting) {
            setDeleteModalVisible(false);
            setSelectedAssignment(null);
          }
        }}
        onContinue={confirmAssignmentDelete}
        title="Delete Assignment?"
        subtitle={`Are you sure you want to permanently delete "${selectedAssignment?.title}"? This will also remove all student submissions and cannot be undone.`}
        continueText="Delete"
        loading={isDeleting}
      />
    </View>
  );
};
export const RenderStudentExceptions = ({
  exceptions,
  refreshing,
  onRefresh,
}: StudentExceptionsProps) => {
  const { colors } = useTheme();
  const safeExceptions = Array.isArray(exceptions) ? exceptions : [];
  const [searchQuery, setSearchQuery] = useState('');
  const shouldShowSearch = true;

  const filteredData = safeExceptions.filter(item => {
    const title = item?.courseInfo?.courseTitle?.toLowerCase() ?? '';
    const code = item?.courseInfo?.courseCode?.toLowerCase() ?? '';
    const category = item?.reasonCategory?.toLowerCase() ?? '';
    const query = (searchQuery || '').toLowerCase();
    return (
      title.includes(query) || code.includes(query) || category.includes(query)
    );
  });

  return (
    <FlatList
      data={filteredData}
      refreshing={refreshing}
      onRefresh={onRefresh}
      keyExtractor={item => String((item as any)?.id ?? Math.random())}

      ListHeaderComponent={
        <>
          <PageHeader
            title="My Lecture Exceptions"
            subtitle="Track requests submitted for your lectures"
          />
          <View
            style={[
              CourseActionStyles.costWarning,
              { borderLeftColor: colors.primary, marginHorizontal: 15 },
            ]}
          >
            <MaterialIcons
              name="info-outline"
              size={19}
              color={colors.primary}
            />
            <Text
              style={[
                CourseActionStyles.costText,
                { color: colors.text, flex: 1 },
              ]}
            >
              Exception requests are free. Your lecturer will review each
              submission.
            </Text>
          </View>
          {shouldShowSearch && (
            <CourseSearchBar
              shouldShowSearch={shouldShowSearch}
              textInput={searchQuery}
              setTextInput={setSearchQuery}
              placeholder="Search lecture exceptions..."
              colors={colors}
              CourseActionStyles={CourseActionStyles}
            />
          )}
        </>
      }
      renderItem={({ item }) => (
        <View
          style={[
            CourseActionStyles.exceptionCard,
            { backgroundColor: colors.backgroundSecondary },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={[CourseActionStyles.courseIdText, { color: colors.text }]}
            >
              {item?.courseInfo?.courseTitle ?? 'Untitled course'}
            </Text>
            <Text
              style={[CourseActionStyles.reasonText, { color: colors.text }]}
              numberOfLines={2}
            >
              {item?.reasonCategory ?? 'Exception'}: {item?.reason ?? ''}
            </Text>
            <Text
              style={[CourseActionStyles.dateText2, { color: colors.text }]}
            >
              {safeFormatDate(item?.date)}
            </Text>
          </View>
          <View style={CourseActionStyles.statusBadge}>
            <MaterialIcons
              name={
                item?.status === 'approved'
                  ? 'check-circle'
                  : item?.status === 'rejected'
                    ? 'error-outline'
                    : 'access-time'
              }
              size={14}
              color={colors.primary}
              style={{ marginRight: 4 }}
            />
            <Text
              style={[
                CourseActionStyles.statusLabel,
                { color: colors.primary },
              ]}
            >
              {item?.status ?? 'pending'}
            </Text>
          </View>
        </View>
      )}
      ListEmptyComponent={
        <EmptyState
          iconName="search-off"
          title="No Exceptions Found"
          subtitle="All your course registrations are currently within normal limits."
        />
      }
    />
  );
};
type ExceptionFilter = 'pending' | 'approved' | 'rejected' | 'all';
const EXCEPTION_CATEGORY_ICONS: Record<string, string> = {
  Medical: 'local-hospital',
  'Family Emergency': 'family-restroom',
  'Technical Issue': 'wifi-off',
  Personal: 'person-outline',
  Other: 'more-horiz',
};
const initialsOf = (name?: string) =>
  (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase())
    .join('') || '?';

export const RenderLecturerExceptionsManage = ({
  exceptions,
  onUpdateStatus,
  refreshing,
  onRefresh,
}: LecturerManageProps) => {
  const { colors } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<ExceptionFilter>('pending');
  const [updating, setUpdating] = useState<{
    id: string;
    status: 'approved' | 'rejected';
  } | null>(null);

  const statusColor = (status: CourseException['status']) =>
    status === 'approved'
      ? colors.success
      : status === 'rejected'
        ? colors.criticalSeverity
        : colors.pendingDelivery;

  const counts = useMemo(
    () => ({
      pending: exceptions.filter(e => e.status === 'pending').length,
      approved: exceptions.filter(e => e.status === 'approved').length,
      rejected: exceptions.filter(e => e.status === 'rejected').length,
      all: exceptions.length,
    }),
    [exceptions],
  );

  const query = searchQuery.trim().toLowerCase();
  const filteredData = exceptions.filter(item => {
    if (filter !== 'all' && item.status !== filter) return false;
    if (!query) return true;
    return [
      item.studentInfo?.fullname,
      item.studentInfo?.matricNumber,
      item.courseInfo?.courseTitle,
      item.courseInfo?.courseCode,
      item.reasonCategory,
      item.reason,
    ].some(value => value?.toLowerCase().includes(query));
  });

  const handleUpdate = async (id: string, status: 'approved' | 'rejected') => {
    setUpdating({ id, status });
    try {
      await onUpdateStatus(id, status);
    } finally {
      setUpdating(null);
    }
  };

  const filters: { key: ExceptionFilter; label: string }[] = [
    { key: 'pending', label: 'Pending' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
    { key: 'all', label: 'All' },
  ];

  return (
    <FlatList
      data={filteredData}
      refreshing={refreshing}
      onRefresh={onRefresh}
      keyExtractor={item => item.id}
      contentContainerStyle={exceptionUi.list}
      renderItem={({ item }) => {
        const tone = statusColor(item.status);
        const submitted = moment(item.createdAt || item.date);
        const isBusy = updating?.id === item.id;
        return (
          <View
            style={[
              exceptionUi.card,
              {
                backgroundColor: colors.backgroundSecondary,
                borderColor: colors.border + '40',
              },
            ]}
          >
            <View style={exceptionUi.headerRow}>
              <View
                style={[
                  exceptionUi.avatar,
                  { backgroundColor: colors.primary + '18' },
                ]}
              >
                <Text
                  style={[exceptionUi.avatarText, { color: colors.primary }]}
                >
                  {initialsOf(item.studentInfo?.fullname)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={[exceptionUi.name, { color: colors.textDarker }]}
                >
                  {item.studentInfo?.fullname || 'Unknown Student'}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[exceptionUi.subline, { color: colors.text }]}
                >
                  {[item.studentInfo?.matricNumber, item.courseInfo?.courseCode]
                    .filter(Boolean)
                    .join('  ·  ') || 'No matric number'}
                </Text>
              </View>
              <View
                style={[
                  exceptionUi.statusPill,
                  { backgroundColor: tone + '1F' },
                ]}
              >
                <View
                  style={[exceptionUi.statusDot, { backgroundColor: tone }]}
                />
                <Text style={[exceptionUi.statusText, { color: tone }]}>
                  {item.status}
                </Text>
              </View>
            </View>

            <View style={exceptionUi.metaRow}>
              {item.reasonCategory && (
                <View
                  style={[
                    exceptionUi.categoryChip,
                    { backgroundColor: colors.primary + '12' },
                  ]}
                >
                  <MaterialIcons
                    name={
                      EXCEPTION_CATEGORY_ICONS[item.reasonCategory] ||
                      'label-outline'
                    }
                    size={14}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      exceptionUi.categoryText,
                      { color: colors.primary },
                    ]}
                  >
                    {item.reasonCategory}
                  </Text>
                </View>
              )}
              {submitted.isValid() && (
                <Text style={[exceptionUi.timeText, { color: colors.text }]}>
                  {submitted.fromNow()}
                </Text>
              )}
            </View>

            {!!item.reason && (
              <View
                style={[
                  exceptionUi.reasonBox,
                  { backgroundColor: colors.background },
                ]}
              >
                <Text style={[exceptionUi.reasonText, { color: colors.text }]}>
                  {item.reason}
                </Text>
              </View>
            )}

            {!!item.attachmentUrl && (
              <TouchableOpacity
                style={exceptionUi.attachmentRow}
                onPress={() => Linking.openURL(item.attachmentUrl!)}
              >
                <MaterialIcons
                  name="attach-file"
                  size={16}
                  color={colors.primary}
                />
                <Text
                  style={[
                    exceptionUi.attachmentText,
                    { color: colors.primary },
                  ]}
                >
                  View supporting document
                </Text>
              </TouchableOpacity>
            )}

            {item.status === 'pending' && (
              <View style={exceptionUi.actionRow}>
                <TouchableOpacity
                  disabled={isBusy}
                  onPress={() => handleUpdate(item.id, 'rejected')}
                  style={[
                    exceptionUi.actionBtn,
                    {
                      borderColor: colors.criticalSeverity,
                      opacity: isBusy ? 0.6 : 1,
                    },
                  ]}
                >
                  {isBusy && updating?.status === 'rejected' ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.criticalSeverity}
                    />
                  ) : (
                    <>
                      <MaterialIcons
                        name="close"
                        size={18}
                        color={colors.criticalSeverity}
                      />
                      <Text
                        style={[
                          exceptionUi.actionText,
                          { color: colors.criticalSeverity },
                        ]}
                      >
                        Reject
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={isBusy}
                  onPress={() => handleUpdate(item.id, 'approved')}
                  style={[
                    exceptionUi.actionBtn,
                    {
                      backgroundColor: colors.primary,
                      borderColor: colors.primary,
                      opacity: isBusy ? 0.6 : 1,
                    },
                  ]}
                >
                  {isBusy && updating?.status === 'approved' ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.btnTextColor}
                    />
                  ) : (
                    <>
                      <MaterialIcons
                        name="check"
                        size={18}
                        color={colors.btnTextColor}
                      />
                      <Text
                        style={[
                          exceptionUi.actionText,
                          { color: colors.btnTextColor },
                        ]}
                      >
                        Approve
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      }}
      ListEmptyComponent={
        <EmptyState
          iconName="done-all"
          title={filter === 'pending' ? 'All Caught Up!' : 'Nothing here'}
          subtitle={
            query
              ? `No exceptions match "${searchQuery}".`
              : filter === 'pending'
                ? 'There are no pending student exceptions requiring your approval right now.'
                : `No ${filter === 'all' ? '' : filter + ' '}exceptions yet.`
          }
          style={{ marginTop: 60 }}
        />
      }
      ListHeaderComponent={
        <>
          <PageHeader title="Manage Lecture Exceptions" />
          <CourseSearchBar
            shouldShowSearch
            textInput={searchQuery}
            setTextInput={setSearchQuery}
            placeholder="Search student, matric or reason..."
            colors={colors}
            CourseActionStyles={CourseActionStyles}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={exceptionUi.filterRow}
          >
            {filters.map(f => {
              const selected = filter === f.key;
              return (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => setFilter(f.key)}
                  style={[
                    exceptionUi.filterChip,
                    {
                      borderColor: selected
                        ? colors.primary
                        : colors.border + '80',
                      backgroundColor: selected
                        ? colors.primary
                        : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      exceptionUi.filterText,
                      { color: selected ? colors.btnTextColor : colors.text },
                    ]}
                  >
                    {f.label}
                  </Text>
                  <View
                    style={[
                      exceptionUi.filterCount,
                      {
                        backgroundColor: selected
                          ? 'rgba(255,255,255,0.25)'
                          : colors.primary + '15',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        exceptionUi.filterCountText,
                        {
                          color: selected
                            ? colors.btnTextColor
                            : colors.primary,
                        },
                      ]}
                    >
                      {counts[f.key]}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </>
      }
    />
  );
};
const exceptionUi = StyleSheet.create({
  list: { paddingBottom: 40 },
  filterRow: { gap: 8, paddingHorizontal: 16, paddingBottom: 14 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 18,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 5,
  },
  filterText: { fontSize: 13, fontWeight: '700' },
  filterCount: {
    minWidth: 22,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  filterCountText: { fontSize: 11, fontWeight: '800' },
  card: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '800' },
  name: { fontSize: 15, fontWeight: '700' },
  subline: { fontSize: 12, marginTop: 2, opacity: 0.8 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: {
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'capitalize',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  categoryText: { fontSize: 12, fontWeight: '700' },
  timeText: { fontSize: 12, opacity: 0.7 },
  reasonBox: { borderRadius: 12, padding: 12, marginTop: 10 },
  reasonText: { fontSize: 13.5, lineHeight: 20 },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  attachmentText: { fontSize: 13, fontWeight: '600' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  actionBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionText: { fontSize: 14, fontWeight: '700' },
});

const todayString = () => moment().format('YYYY-MM-DD');
const prettyDate = (date: string) =>
  moment(date, 'YYYY-MM-DD').isValid()
    ? moment(date, 'YYYY-MM-DD').format('ddd, D MMM YYYY')
    : '';
const prettyTime = (time: string) =>
  moment(time, 'HH:mm').isValid()
    ? moment(time, 'HH:mm').format('h:mm A')
    : time;

export const RenderScheduleLecture = ({
  course,
  onSave,
  isLoading,
  initialLecture,
}: RenderScheduleProps) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const initialStart = initialLecture
    ? resolveLectureTime(initialLecture, 'start')
    : null;
  const initialEnd = initialLecture
    ? resolveLectureTime(initialLecture, 'end')
    : null;
  const [showTopicPicker, setShowTopicPicker] = useState(false);
  const [form, setForm] = useState({
    topicName: initialLecture?.topicName || '',
    lectureType: (initialLecture?.lectureType === 'Online'
      ? 'Online'
      : 'Physical') as 'Physical' | 'Online',
    location: initialLecture?.location || '',
    startTime: initialStart ? moment(initialStart).format('HH:mm') : '08:00',
    endTime: initialEnd ? moment(initialEnd).format('HH:mm') : '10:00',
    date: initialStart
      ? moment(initialStart).format('YYYY-MM-DD')
      : todayString(),
  });
  const { pickerMode, showPicker, hidePicker, formatTime } =
    useDateTimePicker();
  const isOnline = form.lectureType === 'Online';
  const topics = course?.courseContents || [];
  const startMinutes = timeToMinutes(form.startTime);
  const endMinutes = timeToMinutes(form.endTime);
  const lengthMinutes =
    startMinutes !== null && endMinutes !== null
      ? endMinutes - startMinutes
      : 0;

  const validateAndSave = () => {
    if (!form.topicName) {
      Toast.show({
        type: 'error',
        text1: 'Pick a topic',
        text2: 'Choose the syllabus topic this lecture covers.',
      });
      return;
    }
    if (!isOnline && !form.location.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Add a venue',
        text2: 'Tell students where the lecture holds.',
      });
      return;
    }
    if (lengthMinutes <= 0) {
      Toast.show({
        type: 'error',
        text1: 'Check the time',
        text2: 'The lecture must end after it starts.',
      });
      return;
    }
    const payload: CreateLecturePayload = {
      courseId: course.courseId,
      topicName: form.topicName,
      lectureType: form.lectureType,
      location: isOnline ? '' : form.location.trim(),
      startTime:
        safeParseDate(`${form.date}T${form.startTime}:00`) ?? new Date(),
      endTime: safeParseDate(`${form.date}T${form.endTime}:00`) ?? new Date(),
      date: safeParseDate(form.date) ?? new Date(),
    };
    onSave(payload);
  };

  const handleConfirm = (event: any, selectedDate?: Date) => {
    const mode = pickerMode;
    hidePicker();
    if (event?.type === 'dismissed' || !selectedDate) return;
    if (mode === 'date') {
      setForm(prev => ({
        ...prev,
        date: moment(selectedDate).format('YYYY-MM-DD'),
      }));
    } else if (mode === 'startTime') {
      setForm(prev => ({ ...prev, startTime: formatTime(selectedDate) }));
    } else if (mode === 'endTime') {
      setForm(prev => ({ ...prev, endTime: formatTime(selectedDate) }));
    }
  };

  const summary = `${prettyDate(form.date)}, ${prettyTime(form.startTime)}–${prettyTime(form.endTime)}`;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <PageHeader
        title={initialLecture ? 'Edit Lecture' : 'Create Lecture'}
        subtitle={course?.courseCode || course?.courseTitle}
      />
      <ScrollView
        contentContainerStyle={lectureFormUi.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FormCard title="What are you teaching?" icon="menu-book">
          <PickerTile
            icon="topic"
            label="Syllabus topic"
            value={form.topicName}
            placeholder="Choose a topic from the syllabus"
            onPress={() => setShowTopicPicker(true)}
          />
        </FormCard>

        <FormCard title="Format" icon="co-present">
          <SegmentedControl
            value={form.lectureType}
            onChange={type => setForm(prev => ({ ...prev, lectureType: type }))}
            options={[
              { value: 'Physical', label: 'In person', icon: 'apartment' },
              { value: 'Online', label: 'Online', icon: 'videocam' },
            ]}
          />
          {isOnline ? (
            <InfoBanner
              icon="link"
              text="An iCampus meeting link is generated automatically and shared with your students."
            />
          ) : (
            <>
              <FieldLabel>Venue</FieldLabel>
              <FormInput
                icon="place"
                placeholder="e.g. Lecture Hall 1, Room 302"
                value={form.location}
                onChangeText={val =>
                  setForm(prev => ({ ...prev, location: val }))
                }
                containerStyle={{ marginBottom: 0 }}
              />
            </>
          )}
        </FormCard>

        <FormCard
          title="When"
          icon="event"
          rightElement={
            lengthMinutes > 0 ? (
              <View
                style={[
                  lectureFormUi.durationChip,
                  { backgroundColor: colors.primary + '15' },
                ]}
              >
                <Text
                  style={[
                    lectureFormUi.durationText,
                    { color: colors.primary },
                  ]}
                >
                  {describeDuration(lengthMinutes)}
                </Text>
              </View>
            ) : null
          }
        >
          <PickerTile
            icon="calendar-month"
            label="Date"
            value={prettyDate(form.date)}
            onPress={() => showPicker('date')}
            style={{ marginBottom: 10 }}
          />
          <View style={lectureFormUi.row}>
            <PickerTile
              icon="schedule"
              label="Starts"
              value={prettyTime(form.startTime)}
              onPress={() => showPicker('startTime')}
            />
            <PickerTile
              icon="schedule"
              label="Ends"
              value={prettyTime(form.endTime)}
              onPress={() => showPicker('endTime')}
            />
          </View>
        </FormCard>

        <InfoBanner icon="event-available" text={summary} />
      </ScrollView>

      <View
        style={[
          lectureFormUi.footer,
          {
            paddingBottom: Math.max(insets.bottom, 12),
            backgroundColor: colors.background,
            borderTopColor: colors.border + '40',
          },
        ]}
      >
        <CustomButton
          title={
            isLoading
              ? 'Saving...'
              : initialLecture
                ? 'Save Changes'
                : 'Create Lecture'
          }
          onPress={validateAndSave}
          isLoading={isLoading}
          disabled={isLoading}
          iconName="check"
        />
      </View>

      <Modal
        visible={showTopicPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowTopicPicker(false)}
      >
        <Pressable
          style={CourseActionStyles.modalOverlayEnd}
          onPress={() => setShowTopicPicker(false)}
        >
          <Pressable
            style={[
              lectureFormUi.sheet,
              {
                backgroundColor: colors.backgroundSecondary,
                paddingBottom: Math.max(insets.bottom, 16),
              },
            ]}
            onPress={() => {}}
          >
            <View
              style={[
                lectureFormUi.grabber,
                { backgroundColor: colors.primaryTint },
              ]}
            />
            <Text
              style={[lectureFormUi.sheetTitle, { color: colors.textDarker }]}
            >
              Course Syllabus
            </Text>
            <FlatList
              data={topics}
              keyExtractor={(item, index) => `${index}-${item}`}
              renderItem={({ item, index }) => {
                const selected = form.topicName === item;
                return (
                  <TouchableOpacity
                    style={[
                      lectureFormUi.topicRow,
                      selected && { backgroundColor: colors.primary + '12' },
                    ]}
                    onPress={() => {
                      setForm(prev => ({ ...prev, topicName: item }));
                      setShowTopicPicker(false);
                    }}
                  >
                    <Text
                      style={[
                        lectureFormUi.topicIndex,
                        { color: colors.primary },
                      ]}
                    >
                      {index + 1}
                    </Text>
                    <Text
                      style={[lectureFormUi.topicText, { color: colors.text }]}
                    >
                      {item}
                    </Text>
                    {selected && (
                      <MaterialIcons
                        name="check-circle"
                        size={20}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <EmptyState
                  iconName="search-off"
                  title="No syllabus topics found."
                  subtitle="Please add topics to the course curriculum first."
                />
              }
            />
          </Pressable>
        </Pressable>
      </Modal>
      {pickerMode &&
        (Platform.OS === 'web' ? (
          <WebDateTimePickerModal
            visible
            title={
              pickerMode === 'date'
                ? 'Choose lecture date'
                : pickerMode === 'startTime'
                  ? 'Choose lecture start time'
                  : 'Choose lecture end time'
            }
            type={pickerMode === 'date' ? 'date' : 'time'}
            value={
              pickerMode === 'date'
                ? form.date
                : pickerMode === 'startTime'
                  ? form.startTime
                  : form.endTime
            }
            min={
              pickerMode === 'date' ? moment().format('YYYY-MM-DD') : undefined
            }
            colors={colors}
            onChange={value => {
              if (!value) return;
              if (pickerMode === 'date') {
                setForm(prev => ({ ...prev, date: value }));
              } else if (pickerMode === 'startTime') {
                setForm(prev => ({ ...prev, startTime: value }));
              } else {
                setForm(prev => ({ ...prev, endTime: value }));
              }
            }}
            onClose={hidePicker}
          />
        ) : (
          <DateTimePicker
            value={pickerValueFrom(
              form.date,
              pickerMode === 'date'
                ? undefined
                : pickerMode === 'startTime'
                  ? form.startTime
                  : form.endTime,
            )}
            mode={pickerMode === 'date' ? 'date' : 'time'}
            minimumDate={pickerMode === 'date' ? new Date() : undefined}
            is24Hour={false}
            display="default"
            onChange={handleConfirm}
          />
        ))}
    </View>
  );
};
const lectureFormUi = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 30 },
  row: { flexDirection: 'row', gap: 10 },
  durationChip: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
  durationText: { fontSize: 12, fontWeight: '800' },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 6,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: { fontSize: 15, fontWeight: '700' },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: '70%',
  },
  grabber: {
    width: 40,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetTitle: { fontSize: 17, fontWeight: '800', marginBottom: 10 },
  topicRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  topicIndex: { width: 22, fontSize: 13, fontWeight: '800' },
  topicText: { flex: 1, fontSize: 14.5 },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 17, fontWeight: '800' },
  heroText: { fontSize: 13, lineHeight: 19, marginTop: 4, opacity: 0.85 },
  successCard: {
    width: '88%',
    maxWidth: 400,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  successTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  successText: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    opacity: 0.85,
  },
  linkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 4,
    marginBottom: 16,
  },
  linkText: { flex: 1, fontSize: 13, fontWeight: '600' },
  copyBtn: { padding: 10 },
  successActions: { flexDirection: 'row', gap: 10, width: '100%' },
  secondaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700' },
});

export const QuickPublicMeeting = ({
  returnTab = 'classroom',
  mode = 'class',
}: {
  returnTab?: 'home' | 'classroom';
  mode?: 'class' | 'meeting';
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const [saving, setIsSaving] = useState(false);
  const [successData, setSuccessData] = useState<{ link: string } | null>(null);
  const [form, setForm] = useState({
    topicName: '',
    startTime: '08:00',
    endTime: '10:00',
    date: todayString(),
    allowExternalGuests: false,
  });
  const { pickerMode, showPicker, hidePicker, formatTime } =
    useDateTimePicker();
  const startMinutes = timeToMinutes(form.startTime);
  const endMinutes = timeToMinutes(form.endTime);
  const lengthMinutes =
    startMinutes !== null && endMinutes !== null
      ? endMinutes - startMinutes
      : 0;
  const meetingNoun = mode === 'meeting' ? 'meeting' : 'class';

  const handleSave = async () => {
    if (!form.topicName.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Missing topic',
        text2: 'Give your class a topic so people know what it is about.',
      });
      return;
    }
    if (lengthMinutes <= 0) {
      Toast.show({
        type: 'error',
        text1: 'Check the time',
        text2: 'The class must end after it starts.',
      });
      return;
    }

    setIsSaving(true);
    const result = await createPublicMeeting({
      ...form,
      topicName: form.topicName.trim(),
    });
    setIsSaving(false);

    if (result.success && result.meeting) {
      setSuccessData({ link: result.meeting.location });
    } else {
      Toast.show({
        type: 'error',
        text1: 'Could not schedule class',
        text2: result.error || 'Please try again.',
      });
    }
  };
  const handleConfirm = (event: any, selectedDate?: Date) => {
    const mode = pickerMode;
    hidePicker();
    if (event?.type === 'dismissed' || !selectedDate) return;
    if (mode === 'date') {
      setForm(prev => ({
        ...prev,
        date: moment(selectedDate).format('YYYY-MM-DD'),
      }));
    } else if (mode === 'startTime') {
      setForm(prev => ({ ...prev, startTime: formatTime(selectedDate) }));
    } else if (mode === 'endTime') {
      setForm(prev => ({ ...prev, endTime: formatTime(selectedDate) }));
    }
  };
  const finish = () => {
    setSuccessData(null);
    navigation.navigate('Home', { activeTab: returnTab });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <PageHeader
        title={`Quick Online ${mode === 'meeting' ? 'Meeting' : 'Class'}`}
        showBackButton={mode !== 'meeting'}
      />
      <ScrollView
        contentContainerStyle={lectureFormUi.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <FormCard>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <View
              style={[
                lectureFormUi.heroIcon,
                { backgroundColor: colors.primary + '15' },
              ]}
            >
              <MaterialIcons
                name="video-call"
                size={28}
                color={colors.primary}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={[lectureFormUi.heroTitle, { color: colors.textDarker }]}
              >
                Host a public {meetingNoun}
              </Text>
              <Text style={[lectureFormUi.heroText, { color: colors.text }]}>
                Not tied to a course.{' '}
                {form.allowExternalGuests
                  ? 'Guests can request access from the link; you decide who gets admitted.'
                  : 'Only signed-in iCampus users with the link can join.'}
              </Text>
            </View>
          </View>
        </FormCard>

        <FormCard title="External guests" icon="people">
          <TouchableOpacity
            onPress={() =>
              setForm(prev => ({
                ...prev,
                allowExternalGuests: !prev.allowExternalGuests,
              }))
            }
            accessibilityRole="switch"
            accessibilityState={{ checked: form.allowExternalGuests }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
          >
            <MaterialIcons
              name={form.allowExternalGuests ? 'toggle-on' : 'toggle-off'}
              size={38}
              color={form.allowExternalGuests ? colors.primary : colors.text}
            />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.textDarker, fontWeight: '700' }}>
                Allow guests without iCampus accounts
              </Text>
              <Text style={{ color: colors.text, fontSize: 13, marginTop: 4 }}>
                {form.allowExternalGuests
                  ? 'On. Guests wait for your approval and can use audio and chat, but not video.'
                  : 'Off. Guests cannot use the invite link; account sign-in is required.'}
              </Text>
            </View>
          </TouchableOpacity>
        </FormCard>

        <FormCard title="Topic" icon="title">
          <FormInput
            icon="edit"
            placeholder="e.g. Project sync, Revision session"
            value={form.topicName}
            onChangeText={val => setForm(prev => ({ ...prev, topicName: val }))}
            maxLength={120}
            containerStyle={{ marginBottom: 0 }}
          />
        </FormCard>

        <FormCard
          title="When"
          icon="event"
          rightElement={
            lengthMinutes > 0 ? (
              <View
                style={[
                  lectureFormUi.durationChip,
                  { backgroundColor: colors.primary + '15' },
                ]}
              >
                <Text
                  style={[
                    lectureFormUi.durationText,
                    { color: colors.primary },
                  ]}
                >
                  {describeDuration(lengthMinutes)}
                </Text>
              </View>
            ) : null
          }
        >
          <PickerTile
            icon="calendar-month"
            label="Date"
            value={prettyDate(form.date)}
            onPress={() => showPicker('date')}
            style={{ marginBottom: 10 }}
          />
          <View style={lectureFormUi.row}>
            <PickerTile
              icon="schedule"
              label="Starts"
              value={prettyTime(form.startTime)}
              onPress={() => showPicker('startTime')}
            />
            <PickerTile
              icon="schedule"
              label="Ends"
              value={prettyTime(form.endTime)}
              onPress={() => showPicker('endTime')}
            />
          </View>
        </FormCard>
      </ScrollView>

      <View
        style={[
          lectureFormUi.footer,
          {
            paddingBottom: Math.max(insets.bottom, 12),
            backgroundColor: colors.background,
            borderTopColor: colors.border + '40',
          },
        ]}
      >
        <CustomButton
          title={
            saving
              ? 'Scheduling...'
              : `Schedule ${mode === 'meeting' ? 'Meeting' : 'Class'}`
          }
          onPress={handleSave}
          isLoading={saving}
          disabled={saving}
          iconName="video-call"
        />
      </View>

      <Modal
        visible={!!successData}
        transparent
        animationType="fade"
        onRequestClose={finish}
      >
        <View style={CourseActionStyles.alertOverlay}>
          <View
            style={[
              lectureFormUi.successCard,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <View
              style={[
                lectureFormUi.successIcon,
                { backgroundColor: colors.success + '1F' },
              ]}
            >
              <MaterialIcons name="check" size={38} color={colors.success} />
            </View>
            <Text
              style={[lectureFormUi.successTitle, { color: colors.textDarker }]}
            >
              {mode === 'meeting' ? 'Meeting scheduled' : 'Class scheduled'}
            </Text>
            <Text style={[lectureFormUi.successText, { color: colors.text }]}>
              {form.topicName.trim()} · {prettyDate(form.date)},{' '}
              {prettyTime(form.startTime)}–{prettyTime(form.endTime)}
            </Text>
            <View
              style={[
                lectureFormUi.linkBox,
                {
                  borderColor: colors.border + '80',
                  backgroundColor: colors.background,
                },
              ]}
            >
              <MaterialIcons name="link" size={18} color={colors.primary} />
              <Text
                numberOfLines={1}
                selectable
                style={[lectureFormUi.linkText, { color: colors.text }]}
              >
                {successData?.link}
              </Text>
              <TouchableOpacity
                style={lectureFormUi.copyBtn}
                accessibilityLabel="Copy link"
                onPress={() => {
                  Clipboard.setString(successData?.link || '');
                  Toast.show({ type: 'success', text1: 'Link copied' });
                }}
              >
                <MaterialIcons
                  name="content-copy"
                  size={18}
                  color={colors.primary}
                />
              </TouchableOpacity>
            </View>
            <View style={lectureFormUi.successActions}>
              <TouchableOpacity
                onPress={finish}
                style={[
                  lectureFormUi.secondaryBtn,
                  { borderColor: colors.primary },
                ]}
              >
                <Text
                  style={[
                    lectureFormUi.secondaryBtnText,
                    { color: colors.primary },
                  ]}
                >
                  Done
                </Text>
              </TouchableOpacity>
              <CustomButton
                title="Share"
                iconName="share"
                style={{ flex: 1, width: 'auto', height: 48 }}
                onPress={async () => {
                  try {
                    await Share.share({
                      message: `Join my ${meetingNoun} "${form.topicName.trim()}": ${successData?.link}`,
                      url: successData?.link,
                      title: `${mode === 'meeting' ? 'Meeting' : 'Class'} Link`,
                    });
                  } catch (error) {
                    console.error('Error sharing:', error);
                  }
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
      {pickerMode &&
        (Platform.OS === 'web' ? (
          <WebDateTimePickerModal
            visible
            title={
              pickerMode === 'date'
                ? 'Choose class date'
                : pickerMode === 'startTime'
                  ? 'Choose class start time'
                  : 'Choose class end time'
            }
            type={pickerMode === 'date' ? 'date' : 'time'}
            value={
              pickerMode === 'date'
                ? form.date
                : pickerMode === 'startTime'
                  ? form.startTime
                  : form.endTime
            }
            min={
              pickerMode === 'date' ? moment().format('YYYY-MM-DD') : undefined
            }
            colors={colors}
            onChange={value => {
              if (!value) return;
              if (pickerMode === 'date') {
                setForm(prev => ({ ...prev, date: value }));
              } else if (pickerMode === 'startTime') {
                setForm(prev => ({ ...prev, startTime: value }));
              } else {
                setForm(prev => ({ ...prev, endTime: value }));
              }
            }}
            onClose={hidePicker}
          />
        ) : (
          <DateTimePicker
            value={pickerValueFrom(
              form.date,
              pickerMode === 'date'
                ? undefined
                : pickerMode === 'startTime'
                  ? form.startTime
                  : form.endTime,
            )}
            mode={pickerMode === 'date' ? 'date' : 'time'}
            minimumDate={pickerMode === 'date' ? new Date() : undefined}
            is24Hour={false}
            display="default"
            onChange={handleConfirm}
          />
        ))}
    </View>
  );
};
export const RenderLecturerTestManage = ({
  course,
  refreshing,
  onRefresh,
  tests,
}: LecturerTestManageProps) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const [searchQuery, setSearchQuery] = useState('');
  const shouldShowSearch = true;
  const filteredTests = tests.filter(t =>
    t.title.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const currentCourse = Array.isArray(course) ? course[0] : course;
  const openBuilder = (test?: CreateTestPayload) =>
    navigation.navigate('CreateAssessment', { course: currentCourse, test });
  const openReport = (test: CreateTestPayload) => {
    const assessmentId = test.id || test._id;
    if (!assessmentId) {
      Toast.show({
        type: 'error',
        text1: 'Report unavailable',
        text2: 'Missing assessment identifier.',
      });
      return;
    }
    navigation.push('CourseSubPage', {
      title: 'View Assessment Report',
      course: currentCourse,
      userRole: 'lecturer',
      assessmentId,
    });
  };

  return (
    <View
      style={[
        CourseActionStyles.container,
        { backgroundColor: colors.backgroundSecondary },
      ]}
    >
      <FlatList
        data={filteredTests}
        refreshing={refreshing}
        onRefresh={onRefresh}
        keyExtractor={(item, index) => item.id || item._id || index.toString()}
        ListEmptyComponent={
          searchQuery ? (
            <EmptyState
              iconName="text-box-search-outline"
              title="No Assessments Found"
              subtitle={`No results found matching "${searchQuery}". Try a different search term.`}
              buttonText="Clear Search"
              onPress={() => setSearchQuery('')}
            />
          ) : (
            <EmptyState
              iconName="quiz"
              title="No assessments yet"
              subtitle="Upload a question paper and iCampus will turn it into a test you can review and publish."
              buttonText="Create Assessment"
              onPress={() => openBuilder()}
            />
          )
        }
        renderItem={({ item }) => {
          const due = safeParseDate((item as any)?.dueDate);
          const start = safeParseDate((item as any)?.scheduledStart);
          const isPastDue = !!due && new Date() > due;
          // Drafts stay editable; only a finished published test is locked.
          const isLocked = isPastDue && item.isPublished;
          return (
            <View style={CourseActionStyles.pastTestCard}>
              <TouchableOpacity
                style={{ flex: 1 }}
                onPress={() => !isLocked && openBuilder(item)}
                activeOpacity={isLocked ? 1 : 0.7}
              >
                <Text
                  style={[
                    CourseActionStyles.testTitle,
                    { color: colors.textDarker },
                  ]}
                >
                  {item.title}
                </Text>
                <Text style={CourseActionStyles.testMeta}>
                  {item.questions.length} Questions •{' '}
                  {item.isPublished ? 'Published' : 'Draft'}
                  {start ? ` • ${moment(start).format('D MMM, HH:mm')}` : ''}
                </Text>
              </TouchableOpacity>
              {isPastDue && item.isPublished ? (
                <CustomButton
                  title="Report"
                  onPress={() => openReport(item)}
                  iconName="assessment"
                  iconColor="#fff"
                  style={CourseActionStyles.downloadTestBtn}
                />
              ) : (
                <TouchableOpacity
                  onPress={() => !isLocked && openBuilder(item)}
                  style={[
                    CourseActionStyles.downloadTestBtn,
                    { flexDirection: 'row', alignItems: 'center' },
                  ]}
                >
                  <MaterialIcons
                    name={isLocked ? 'access-time' : 'edit'}
                    size={18}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      CourseActionStyles.downloadBtnText,
                      { color: colors.primary },
                    ]}
                  >
                    {isLocked ? 'Report pending' : 'Edit'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
        ListHeaderComponent={
          <>
            <PageHeader
              title="Assessments"
              rightElement={
                <CustomButton
                  title="Create"
                  onPress={() => openBuilder()}
                  iconName="add"
                  iconColor="#fff"
                  style={CourseActionStyles.createCard}
                />
              }
            />
            {shouldShowSearch && (
              <CourseSearchBar
                shouldShowSearch={shouldShowSearch}
                textInput={searchQuery}
                setTextInput={setSearchQuery}
                placeholder="Search assessments..."
                colors={colors}
                CourseActionStyles={CourseActionStyles}
              />
            )}
          </>
        }
      />
    </View>
  );
};
type TestPhase =
  | 'intro'
  | 'active'
  // Final identity check: blink + one random action before the photo.
  | 'liveness'
  | 'verifying'
  | 'retryVerify'
  | 'submitting'
  | 'submitFailed'
  | 'done'
  | 'rejected';

type IdentityCheck = {
  // 'retake': rejected on-device (no face, extra people, looking away)
  // before anything was uploaded.
  outcome: 'verified' | 'mismatch' | 'error' | 'skipped' | 'retake';
  // Stored as proctoringData.entrySelfieUrl; the backend keys off the
  // "FRAUD_BLOCKED", "Skipped" and "Failed" markers in this string.
  label: string;
  message?: string;
};

type PendingSubmission = {
  payload: Partial<TestSubmission>;
  flagged: boolean;
};

const MAX_GRACES = 3;
const MAX_VERIFY_ATTEMPTS = 3;
// After this many on-device rejections the photo goes to the server anyway,
// so a detector misread (bad light, glasses) can't block submission.
const MAX_LOCAL_FACE_REJECTIONS = 2;
// Leaving the app briefly without it reaching the background (an incoming
// call screen, the notification shade) is logged but not a strike.
const BRIEF_INTERRUPTION_MS = 15 * 1000;
// Away longer than this and the test submits on return.
const MAX_AWAY_MS = 2 * 60 * 1000;
// Random proctoring snapshots.
const MIN_SNAPSHOT_GAP_MS = 45 * 1000;
const ENTRY_SNAPSHOT_DELAY_MS = 5 * 1000;

type ProctorInterruption = {
  at: string;
  seconds: number;
  kind: 'brief' | 'left';
  counted: boolean;
};
type ProctorSnapshot = {
  at: string;
  reason: 'entry' | 'random' | 'return' | 'headTurn';
  outcome: 'ok' | 'mismatch' | 'away' | 'multipleFaces' | 'error';
  faceCount?: number | null;
  lookingAtScreen?: boolean | null;
  suspicious?: string | null;
};
const OPTION_LETTERS = 'ABCDEFGH';

const formatClock = (totalSeconds: number) => {
  const safe = Math.max(0, totalSeconds);
  const m = Math.floor(safe / 60);
  const s = (safe % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

export const RenderStudentTest = ({
  test,
  course,
  user,
  onSubmit,
}: StudentTestProps) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const [phase, setPhase] = useState<TestPhase>('intro');
  const [windowNow, setWindowNow] = useState(() => Date.now());
  const isWeb = Platform.OS === 'web';
  const assessmentStart = safeParseDate((test as any)?.scheduledStart);
  const assessmentDeadline = safeParseDate(
    (test as any)?.dueDate ?? (test as any)?.endTime,
  );
  const assessmentWindowState = (() => {
    const now = windowNow;
    if (assessmentDeadline && now >= assessmentDeadline.getTime()) {
      return 'closed';
    }
    if (assessmentStart && now < assessmentStart.getTime()) {
      return 'not_started';
    }
    if (assessmentStart && now > assessmentStart.getTime() + 15 * 60 * 1000) {
      return 'late';
    }
    return 'open';
  })();
  const assessmentWindowMessage =
    assessmentWindowState === 'closed'
      ? 'This assessment is closed. Submissions after the due date are not accepted.'
      : assessmentWindowState === 'not_started'
        ? 'This assessment has not started yet.'
        : assessmentWindowState === 'late'
          ? 'The 15-minute late-start window has ended.'
          : null;
  useEffect(() => {
    if (phase !== 'intro') return;
    const timer = setInterval(() => setWindowNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [phase]);
  useEffect(() => {
    if (assessmentWindowState === 'closed') {
      Toast.show({
        type: 'info',
        text1: 'Assessment closed',
        text2: 'This test is past its due time and cannot be opened.',
      });
      navigation.navigate('Home', { activeTab: 'classroom' });
    }
  }, [assessmentWindowState, navigation]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [shuffledQuestions, setShuffledQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const durationMinutes = Math.max(0, Number(test.duration) || 0);
  const hasTimeLimit = durationMinutes > 0;
  const [timeLeft, setTimeLeft] = useState(durationMinutes * 60);
  const [cheatingCount, setCheatingCount] = useState(0);
  const [finalResult, setFinalResult] = useState({
    score: 0,
    total: 0,
    correct: 0,
  });
  const [answersRevealed, setAnswersRevealed] = useState(false);
  const [isCalcVisible, setIsCalcVisible] = useState(false);
  const [expression, setExpression] = useState('');
  const [result, setResult] = useState('');
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [cancellationReasons, setCancellationReasons] = useState<string[]>([]);
  const [videoAttachedForReview, setVideoAttachedForReview] = useState(false);
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [submissionMetadata, setSubmissionMetadata] = useState<{
    deviceId: string;
    startTime: string;
    isUnrecognizedDevice: boolean;
  } | null>(null);

  const appState = useRef(AppState.currentState);
  const phaseRef = useRef<TestPhase>('intro');
  // Held from the first submit attempt onward so timers, strikes and taps can
  // never send a second submission.
  const submitLockRef = useRef(false);
  const verifyAttemptsRef = useRef(0);
  const localFaceRejectionsRef = useRef(0);
  // Cursor position in the short-answer box, for the symbol bar.
  const answerSelectionRef = useRef<{ start: number; end: number } | null>(
    null,
  );
  // A new question starts with the cursor at the end of its answer.
  useEffect(() => {
    answerSelectionRef.current = null;
  }, [currentIndex]);
  const pendingRef = useRef<PendingSubmission | null>(null);
  const gradedAnswersRef = useRef<any[]>([]);
  const submittedAtRef = useRef<Date | null>(null);
  // VisionCamera v5 takes photos through a photo output and records video
  // through a video output (low bitrate, video-only for compact evidence files).
  const proctorPhotoOutput = usePhotoOutput({
    targetResolution: CommonResolutions.HD_4_3,
    qualityPrioritization: 'speed',
  });
  const proctorVideoOutput = useVideoOutput({
    targetResolution: CommonResolutions.VGA_4_3,
    targetBitRate: 350_000,
    enableAudio: false,
    fileType: 'mp4',
  });
  const recorderRef = useRef<Recorder | null>(null);
  const recordedVideoRef = useRef<{
    uri: string;
    name: string;
    type: string;
  } | null>(null);
  const recordingStartingRef = useRef(false);
  const recordingFinishedPromiseRef = useRef<Promise<{
    uri: string;
    name: string;
    type: string;
  } | null> | null>(null);
  const recordingFinishResolverRef = useRef<
    ((video: { uri: string; name: string; type: string } | null) => void) | null
  >(null);
  const webCameraRef = useRef<WebAssessmentCameraHandle>(null);
  const captureProctorPhoto = async () => {
    if (isWeb) {
      if (!webCameraRef.current) throw new Error('Web camera is unavailable.');
      return webCameraRef.current.capture();
    }
    return (
      await proctorPhotoOutput.capturePhotoToFile(
        { flashMode: 'off', enableShutterSound: false },
        {},
      )
    ).filePath;
  };
  const [livenessAttempt, setLivenessAttempt] = useState(0);
  const livenessResultRef = useRef<LivenessResult | 'skipped'>('skipped');
  const device = useCameraDevice('front');
  const { hasPermission, requestPermission } = useCameraPermission();
  // Wall-clock deadline: JS timers pause in the background, so counting down
  // with setInterval let students "stop the clock" by leaving the app.
  const deadlineRef = useRef<number | null>(null);
  const leftAtRef = useRef<number | null>(null);
  const reachedBackgroundRef = useRef(false);
  const interruptionsRef = useRef<ProctorInterruption[]>([]);
  const snapshotsRef = useRef<ProctorSnapshot[]>([]);
  const snapshotBusyRef = useRef(false);
  const snapshotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attentionWarningsRef = useRef(0);
  const headTurnStateRef = useRef(createHeadTurnState());
  const [awayNotice, setAwayNotice] = useState<{ seconds: number } | null>(
    null,
  );

  const goTo = useCallback((next: TestPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);
  const proctorFaceDetectorOutput = useMemo(() => {
    if (Platform.OS === 'web') return null;
    try {
      const { createFaceDetectorOutput } = require('react-native-vision-camera-face-detector');
      return createFaceDetectorOutput({
        performanceMode: 'fast',
        runClassifications: true,
        trackingEnabled: true,
        minFaceSize: 0.15,
        cameraFacing: 'front',
        outputResolution: 'preview',
        onFacesDetected: (faces: LivenessFace[]) => {
          if (phaseRef.current !== 'active' || appState.current !== 'active') {
            headTurnStateRef.current = createHeadTurnState();
            return;
          }
          const face = faces.length === 1 ? faces[0] : null;
          const tracked = trackHeadTurn(
            headTurnStateRef.current,
            faces.length,
            face?.yawAngle,
            face?.pitchAngle,
            Date.now(),
          );
          headTurnStateRef.current = tracked.state;
          if (!tracked.exceeded) return;

          snapshotsRef.current.push({
            at: new Date().toISOString(),
            reason: 'headTurn',
            outcome: 'away',
            faceCount: 1,
            lookingAtScreen: false,
            suspicious: `Head turned away for more than ${MAX_HEAD_TURN_MS / 1000} seconds`,
          });
          attentionWarningsRef.current += 1;
          setCheatingCount(count => count + 1);
          Toast.show({
            type: 'error',
            text1: 'Strike: looking away',
            text2: `Face the screen. A head turn over ${MAX_HEAD_TURN_MS / 1000} seconds is recorded.`,
          });
        },
        onError: (error: Error) =>
          console.warn('[Assessment proctoring] Face detector error:', error),
      });
    } catch (error) {
      console.warn('[Assessment proctoring] Face detector unavailable:', error);
      return null;
    }
  }, []);
  const proctorOutputs = useMemo(
    () =>
      proctorFaceDetectorOutput
        ? [proctorPhotoOutput, proctorVideoOutput, proctorFaceDetectorOutput]
        : [proctorPhotoOutput, proctorVideoOutput],
    [proctorPhotoOutput, proctorVideoOutput, proctorFaceDetectorOutput],
  );

  const stopProctoringRecording = useCallback(async () => {
    if (isWeb) {
      const video = (await webCameraRef.current?.stopRecording()) || null;
      if (video) recordedVideoRef.current = video;
      setIsRecordingVideo(false);
      return recordedVideoRef.current;
    }
    const recorder = recorderRef.current;
    if (!recorder) {
      setIsRecordingVideo(false);
      return recordedVideoRef.current;
    }
    recorderRef.current = null;
    try {
      await recorder.stopRecording();
      const finished = recordingFinishedPromiseRef.current
        ? await Promise.race([
            recordingFinishedPromiseRef.current,
            new Promise<null>(resolve => setTimeout(() => resolve(null), 5000)),
          ])
        : null;
      if (finished) recordedVideoRef.current = finished;
    } catch (err) {
      console.warn('[Assessment proctoring] Stop recording failed:', err);
    } finally {
      recordingFinishedPromiseRef.current = null;
      recordingFinishResolverRef.current = null;
      setIsRecordingVideo(false);
    }
    return recordedVideoRef.current;
  }, [isWeb]);

  const startProctoringRecording = useCallback(async () => {
    if (isWeb) {
      webCameraRef.current?.startRecording();
      setIsRecordingVideo(true);
      return;
    }
    if (
      recorderRef.current ||
      recordingStartingRef.current ||
      !device ||
      !hasPermission
    ) {
      return;
    }
    recordingStartingRef.current = true;
    try {
      const maxDuration = Math.min(
        2 * 60 * 60,
        Math.max(5 * 60, (durationMinutes || 60) * 60 + 60),
      );
      const recorder = await proctorVideoOutput.createRecorder({
        maxDuration,
        maxFileSize: 45 * 1024 * 1024,
      });
      recordingFinishedPromiseRef.current = new Promise(resolve => {
        recordingFinishResolverRef.current = resolve;
      });
      await recorder.startRecording(
        filePath => {
          const normalizedUri = filePath.startsWith('file://')
            ? filePath
            : `file://${filePath}`;
          const video = {
            uri: normalizedUri,
            name: `proctoring-${test.id || 'test'}-${Date.now()}.mp4`,
            type: 'video/mp4',
          };
          recordedVideoRef.current = video;
          recorderRef.current = null;
          setIsRecordingVideo(false);
          recordingFinishResolverRef.current?.(video);
          recordingFinishResolverRef.current = null;
        },
        err => {
          console.warn('[Assessment proctoring] Recording error:', err);
          recorderRef.current = null;
          setIsRecordingVideo(false);
          recordingFinishResolverRef.current?.(null);
          recordingFinishResolverRef.current = null;
        },
      );
      recorderRef.current = recorder;
      setIsRecordingVideo(true);
    } catch (err) {
      console.warn('[Assessment proctoring] Could not start video recording:', err);
    } finally {
      recordingStartingRef.current = false;
    }
  }, [device, durationMinutes, hasPermission, isWeb, proctorVideoOutput, test.id]);

  // Start recording shortly after the proctoring camera mounts in the active phase.
  useEffect(() => {
    if (phase !== 'active') return;
    if (!isWeb && (!device || !hasPermission)) return;
    const timer = setTimeout(() => {
      void startProctoringRecording();
    }, 900);
    return () => clearTimeout(timer);
  }, [phase, isWeb, device, hasPermission, startProctoringRecording]);

  useEffect(
    () => () => {
      if (recorderRef.current) {
        void recorderRef.current.cancelRecording().catch(() => {});
        recorderRef.current = null;
      }
    },
    [],
  );

  const activeQuestions: any[] =
    shuffledQuestions.length > 0 ? shuffledQuestions : test.questions || [];
  const totalQuestions = activeQuestions.length;
  const currentQuestion = activeQuestions[currentIndex];
  const answeredCount = activeQuestions.filter(q =>
    (answers[q.id] || '').trim(),
  ).length;
  const isStarted = phase !== 'intro';
  // The clock keeps running during the liveness check.
  const isTestLive =
    phase === 'active' || phase === 'retryVerify' || phase === 'liveness';
  const isFinal = phase === 'done' || phase === 'rejected';
  const pointsPerQuestion =
    totalQuestions > 0
      ? Number((test.totalMarks / totalQuestions).toFixed(2))
      : 0;

  const handlePress = (val: string) => {
    if (val === '=') {
      try {
        const evalResult = math.evaluate(expression);
        setResult(String(evalResult));
      } catch (e) {
        setResult('Error');
      }
    } else if (val === 'AC') {
      setExpression('');
      setResult('');
    } else if (val === '⌫') {
      setExpression(prev => prev.slice(0, -1));
    } else {
      setExpression(prev => prev + val);
    }
  };
  const buttons = [
    ['sin(', 'cos(', 'log(', '^'],
    ['7', '8', '9', '/'],
    ['4', '5', '6', '*'],
    ['1', '2', '3', '-'],
    ['0', '.', 'AC', '+'],
    ['pi', 'e', '⌫', '='],
  ];
  const startTestWithSecurity = async () => {
    if (assessmentWindowMessage) {
      Toast.show({
        type: 'error',
        text1: 'Assessment unavailable',
        text2: assessmentWindowMessage,
      });
      return;
    }
    if (!isWeb) {
      if (!hasPermission) {
        const granted = await requestPermission();
        if (!granted) {
          Toast.show({
            type: 'error',
            text1: 'Camera Required',
            text2: 'Camera access is needed to proctor this assessment.',
          });
          return;
        }
      }
    } else {
      try {
        await webCameraRef.current?.start();
      } catch (error: any) {
        Toast.show({
          type: 'error',
          text1: 'Camera Required',
          text2:
            error?.message ||
            'Camera access is needed to proctor this assessment.',
        });
        return;
      }
    }
    try {
      const currentDeviceId = await getUniqueId();
      const isRecognizedDevice =
        user.sessions?.deviceType?.includes(currentDeviceId);
      if (!isRecognizedDevice) {
        Toast.show({
          type: 'error',
          text1: 'Identity Verification',
          text2:
            'This device is not recognized. Please contact your administrator.',
        });
      }
      setShuffledQuestions(shuffleArray(test.questions || []));
      setSubmissionMetadata({
        deviceId: currentDeviceId,
        startTime: new Date().toISOString(),
        isUnrecognizedDevice: !isRecognizedDevice,
      });
      if (hasTimeLimit || assessmentDeadline) {
        const durationDeadline = Date.now() + durationMinutes * 60 * 1000;
        deadlineRef.current = assessmentDeadline
          ? Math.min(durationDeadline, assessmentDeadline.getTime())
          : durationDeadline;
        setTimeLeft(
          Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)),
        );
      }
      // The permission dialog can flip AppState; don't count it as a strike.
      appState.current = AppState.currentState;
      leftAtRef.current = null;
      goTo('active');
      // Identity check shortly after starting, then at random moments.
      snapshotTimerRef.current = setTimeout(async () => {
        await takeSnapshotRef.current('entry');
        scheduleNextSnapshotRef.current();
      }, ENTRY_SNAPSHOT_DELAY_MS);
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Device Verification',
        text2: 'Could not initialize device for assessment.',
      });
    }
  };
  const selectAnswer = (questionId: string, value: string) => {
    setAnswers(prev => ({ ...prev, [questionId]: value }));
  };
  // Only what the student chose is sent; the server holds the answer key
  // and does all grading (the test sent to the app has no answers in it).
  const collectAnswers = useCallback(
    () =>
      activeQuestions.map((q: any) => ({
        questionId: q.id,
        studentAnswer: (answers[q.id] || '').trim(),
      })),
    [activeQuestions, answers],
  );

  const captureIdentity = async ({
    precheck = true,
    photoPath,
  }: {
    precheck?: boolean;
    photoPath?: string;
  } = {}): Promise<IdentityCheck> => {
    if (!user.schoolAvatarUrl) {
      return {
        outcome: 'skipped',
        label: 'Skipped: Missing baseline profile configuration picture.',
      };
    }
    try {
      // The liveness camera's photo when there is one; otherwise (forced
      // submit) a silent shot from the proctoring camera.
      const sourcePath = photoPath ?? (await captureProctorPhoto());
      const isDataUrl = sourcePath.startsWith('data:image/');
      let base64Image = isDataUrl ? sourcePath.split(',')[1] : '';
      // Full-resolution captures are several MB; 512px is plenty for matching
      // and uploads much faster.
      let resized: any = null;
      if (!isDataUrl) {
        resized = await ImageResizer.createResizedImage(
          sourcePath,
          512,
          512,
          'JPEG',
          75,
        );
        base64Image = await RNFS.readFile(resized.path, 'base64');
      }
      if (precheck && resized) {
        const local = precheckSelfie(resized.uri || resized.path);
        if (!local.ok) {
          return {
            outcome: 'retake',
            label: `Retake: ${local.issue}`,
            message: local.message,
          };
        }
      }
      const verification = await verifyFacialIdentity(
        base64Image,
        user.schoolAvatarUrl,
      );
      if (verification.verified) {
        return {
          outcome: 'verified',
          label: `Verified Successfully (Match Confidence: ${
            verification.similarity ?? 'n/a'
          })`,
        };
      }
      if (verification.isError) {
        // A service outage is not evidence of impersonation.
        return {
          outcome: 'error',
          label: `Not Verified / Verification Failed: ${verification.message}`,
          message: verification.message,
        };
      }
      const reason = verification.message || 'Face mismatch detected.';
      return {
        outcome: 'mismatch',
        label: `FRAUD_BLOCKED: ${reason}`,
        message: reason,
      };
    } catch (err) {
      console.error('Identity capture error:', err);
      return { outcome: 'error', label: 'Not Verified / Snap Failed' };
    }
  };

  // ---- Random proctoring snapshots ----------------------------------------
  // Taken at unpredictable moments (and after returning to the app) so a
  // different person can't sit the test and hand back for the final check,
  // and so looking away / extra people in frame are noticed.
  const takeProctorSnapshot = async (reason: ProctorSnapshot['reason']) => {
    if (snapshotBusyRef.current || !user.schoolAvatarUrl) return;
    if (phaseRef.current !== 'active' || appState.current !== 'active') return;
    snapshotBusyRef.current = true;
    const at = new Date().toISOString();
    try {
      const photoPath = await captureProctorPhoto();
      const isDataUrl = photoPath.startsWith('data:image/');
      let resized: any = null;
      let base64Image = isDataUrl ? photoPath.split(',')[1] : '';
      if (!isDataUrl) {
        resized = await ImageResizer.createResizedImage(
          photoPath,
          512,
          512,
          'JPEG',
          70,
        );
        base64Image = await RNFS.readFile(resized.path, 'base64');
      }
      // On-device first: no face / extra people / looking away is recorded
      // instantly without an upload. Only clean shots go to the server
      // for the identity match.
      const local = resized
        ? precheckSelfie(resized.uri || resized.path)
        : { ok: true, faceCount: null, issue: null };
      let res: Awaited<ReturnType<typeof verifyFacialIdentity>>;
      if (local.ok) {
        res = await verifyFacialIdentity(base64Image, user.schoolAvatarUrl);
        if (res.isError) {
          snapshotsRef.current.push({ at, reason, outcome: 'error' });
          return;
        }
      } else {
        res = {
          verified: false,
          faceCount: local.faceCount,
          lookingAtScreen: local.issue === 'noFace' ? null : false,
          suspicious: `On-device check: ${local.issue}`,
        };
      }
      const noFace = res.faceCount === 0;
      const multipleFaces = (res.faceCount ?? 1) > 1;
      const away = noFace || res.lookingAtScreen === false;
      // A local rejection is never treated as an identity mismatch.
      const mismatch = local.ok && !res.verified && !noFace;
      const outcome: ProctorSnapshot['outcome'] = mismatch
        ? 'mismatch'
        : multipleFaces
          ? 'multipleFaces'
          : away
            ? 'away'
            : 'ok';
      snapshotsRef.current.push({
        at,
        reason,
        outcome,
        faceCount: res.faceCount ?? null,
        lookingAtScreen: res.lookingAtScreen ?? null,
        suspicious: res.suspicious ?? null,
      });
      if (outcome === 'mismatch' || outcome === 'multipleFaces') {
        Toast.show({
          type: 'error',
          text1: 'Identity check',
          text2:
            outcome === 'multipleFaces'
              ? 'Only you should be in view of the camera. This has been recorded.'
              : "We couldn't match your face to your profile. This has been recorded.",
        });
      } else if (outcome === 'away') {
        // First time is a warning; repeat look-aways count as strikes.
        attentionWarningsRef.current += 1;
        const isStrike = attentionWarningsRef.current >= 2;
        if (isStrike) setCheatingCount(c => c + 1);
        Toast.show({
          type: isStrike ? 'error' : 'info',
          text1: isStrike ? 'Strike: looking away' : 'Stay in view',
          text2: 'Keep your face in the camera and your eyes on the screen.',
        });
      }
    } catch (err) {
      console.warn('Proctor snapshot failed', err);
      snapshotsRef.current.push({ at, reason, outcome: 'error' });
    } finally {
      snapshotBusyRef.current = false;
    }
  };
  const takeSnapshotRef = useRef(takeProctorSnapshot);
  takeSnapshotRef.current = takeProctorSnapshot;

  const scheduleNextSnapshot = () => {
    if (snapshotTimerRef.current) clearTimeout(snapshotTimerRef.current);
    const p = phaseRef.current;
    if (
      p === 'done' ||
      p === 'rejected' ||
      p === 'submitting' ||
      p === 'verifying'
    )
      return;
    // Roughly one check every ~8 minutes (3–8 per test), at random offsets.
    const targetChecks = hasTimeLimit
      ? Math.min(8, Math.max(3, Math.round(durationMinutes / 8)))
      : 0;
    const averageGap = hasTimeLimit
      ? (durationMinutes * 60 * 1000) / (targetChecks + 1)
      : 3 * 60 * 1000;
    const delay = Math.max(
      MIN_SNAPSHOT_GAP_MS,
      averageGap * (0.5 + Math.random()),
    );
    snapshotTimerRef.current = setTimeout(async () => {
      await takeSnapshotRef.current('random');
      scheduleNextSnapshotRef.current();
    }, delay);
  };
  const scheduleNextSnapshotRef = useRef(scheduleNextSnapshot);
  scheduleNextSnapshotRef.current = scheduleNextSnapshot;

  useEffect(
    () => () => {
      if (snapshotTimerRef.current) clearTimeout(snapshotTimerRef.current);
    },
    [],
  );

  const sendSubmission = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return;
    goTo('submitting');
    const graded = await onSubmit(pending.payload);
    if (!graded) {
      goTo('submitFailed');
      return;
    }
    const identityBlocked = pending.flagged || graded.identityBlocked === true;
    gradedAnswersRef.current = graded.answers || [];
    setAnswersRevealed(!!graded.answersRevealed);
    if (identityBlocked) {
      setCancellationReasons(
        Array.isArray(graded.flagReasons) && graded.flagReasons.length > 0
          ? graded.flagReasons
          : verifyMessage
            ? [verifyMessage]
            : ['Identity verification could not be confirmed.'],
      );
      setVideoAttachedForReview(!!graded.proctoringVideoUrl);
    }
    setFinalResult({
      score: identityBlocked ? 0 : graded.score,
      total: graded.total || test.totalMarks,
      correct: identityBlocked ? 0 : graded.correct,
    });
    goTo(identityBlocked ? 'rejected' : 'done');
  }, [onSubmit, test.totalMarks, goTo, verifyMessage]);

  const handleFinalSubmit = async (forced = false) => {
    // A forced submit (time up, too many violations) may interrupt the
    // liveness check; anything else waits for the current submit.
    const interruptingLiveness = forced && phaseRef.current === 'liveness';
    if (submitLockRef.current && !interruptingLiveness) return;
    submitLockRef.current = true;
    if (snapshotTimerRef.current) clearTimeout(snapshotTimerRef.current);
    // Stop and save the proctoring video before the liveness camera takes over
    // the front camera or before finalizing a forced submission.
    await stopProctoringRecording();
    // Interactive liveness check first, so a photo held up to the camera
    // can't pass. Not on a forced submit: nobody is waiting to do it.
    if (!forced && !isWeb && user.schoolAvatarUrl && hasPermission && device) {
      setLivenessAttempt(a => a + 1);
      goTo('liveness');
      return;
    }
    livenessResultRef.current = 'skipped';
    await completeFinalSubmit(forced);
  };

  /** LivenessCamera passed and took the photo. */
  const handleLivenessCaptured = (
    photoPath: string,
    liveness: LivenessResult,
  ) => {
    if (phaseRef.current !== 'liveness') return; // a forced submit took over
    livenessResultRef.current = liveness;
    completeFinalSubmit(false, photoPath);
  };

  /** Liveness check failed or was cancelled: back to the test, no attempt used. */
  const leaveLiveness = (message?: string) => {
    if (phaseRef.current !== 'liveness') return;
    submitLockRef.current = false;
    if (message) {
      setVerifyMessage(message);
      goTo('retryVerify');
    } else {
      goTo('active');
    }
    scheduleNextSnapshotRef.current();
  };

  const completeFinalSubmit = async (forced: boolean, photoPath?: string) => {
    goTo('verifying');
    verifyAttemptsRef.current += 1;

    const identity = await captureIdentity({
      precheck:
        !forced && localFaceRejectionsRef.current < MAX_LOCAL_FACE_REJECTIONS,
      photoPath,
    });
    if (identity.outcome === 'retake') {
      // Nothing reached the server, so this doesn't use up an attempt.
      verifyAttemptsRef.current -= 1;
      localFaceRejectionsRef.current += 1;
      setVerifyMessage(identity.message || null);
      submitLockRef.current = false;
      goTo('retryVerify');
      scheduleNextSnapshotRef.current();
      return;
    }
    const canRetry = !forced && verifyAttemptsRef.current < MAX_VERIFY_ATTEMPTS;
    if (identity.outcome === 'mismatch' && canRetry) {
      setVerifyMessage(identity.message || null);
      submitLockRef.current = false;
      goTo('retryVerify');
      scheduleNextSnapshotRef.current();
      return;
    }
    const flagged = identity.outcome === 'mismatch';
    if (flagged) setVerifyMessage(identity.message || null);

    const hasProctoringIssue =
      flagged ||
      identity.outcome !== 'verified' ||
      cheatingCount > 0 ||
      interruptionsRef.current.length > 0 ||
      snapshotsRef.current.some(s => s.outcome !== 'ok');

    let proctoringVideoUrl: string | null = null;
    if (hasProctoringIssue && recordedVideoRef.current) {
      const uploadRes = await uploadAssessmentProctoringVideo({
        testId: String(test.id || (test as any)._id || ''),
        courseId: course?.courseId,
        file: recordedVideoRef.current,
      });
      if (uploadRes.success && uploadRes.videoUrl) {
        proctoringVideoUrl = uploadRes.videoUrl;
      }
    }

    const submittedAt = new Date();
    submittedAtRef.current = submittedAt;
    pendingRef.current = {
      flagged,
      payload: {
        testId: test.id || (test as any)._id,
        studentId: user.uid,
        studentName: `${user.firstname} ${user.lastname}`,
        matricNumber: user.matricNumber || 'N/A',
        answers: collectAnswers(),
        status: 'submitted',
        submittedAt,
        proctoringData: {
          deviceId: submissionMetadata?.deviceId || 'Unknown Device',
          entrySelfieUrl: identity.label,
          // 'passed': blinked etc. on camera before the photo. 'skipped':
          // forced submit. 'unavailable': device couldn't run the check.
          liveness: livenessResultRef.current,
          // Times the student actually left the app (strikes).
          tabSwitchCount: interruptionsRef.current.filter(i => i.counted)
            .length,
          totalStrikes: cheatingCount,
          ipAddress: user.ipAddress?.[0] || '',
          // Every interruption, including brief ones such as an incoming
          // call screen, so the lecturer can judge them.
          interruptions: interruptionsRef.current,
          snapshots: snapshotsRef.current,
          identityMismatches: snapshotsRef.current.filter(
            s => s.outcome === 'mismatch',
          ).length,
          multipleFaceCount: snapshotsRef.current.filter(
            s => s.outcome === 'multipleFaces',
          ).length,
          lookAwayCount: snapshotsRef.current.filter(s => s.outcome === 'away')
            .length,
          proctoringVideoUrl,
        },
        startTime:
          safeParseDate((submissionMetadata as any)?.startTime) ?? undefined,
      } as Partial<TestSubmission>,
    };
    await sendSubmission();
  };
  // Effects call the latest handler through a ref so they don't re-fire
  // every time answers change.
  const finalSubmitRef = useRef(handleFinalSubmit);
  finalSubmitRef.current = handleFinalSubmit;

  const handleSubmitPress = () => {
    const unanswered = totalQuestions - answeredCount;
    Alert.alert(
      'Submit assessment?',
      unanswered > 0
        ? `You still have ${unanswered} unanswered question${
            unanswered === 1 ? '' : 's'
          }. You can't change your answers after submitting.`
        : "You can't change your answers after submitting.",
      [
        { text: 'Keep Working', style: 'cancel' },
        { text: 'Submit', onPress: () => finalSubmitRef.current() },
      ],
    );
  };
  const goHome = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'Home', params: { activeTab: 'classroom' } }],
    });
  };
  const getAdvice = (percent: number) => {
    if (percent >= 80)
      return {
        title: 'Excellent Work!',
        msg: "You've mastered this course!",
      };
    if (percent >= 50)
      return {
        title: 'Good Effort!',
        msg: 'You passed, but a little more practice will help.',
      };
    return {
      title: 'Keep Practicing',
      msg: 'Review the course materials and try again.',
    };
  };
  const downloadStudentResultSheet = async () => {
    try {
      const gradedAnswers = gradedAnswersRef.current;
      await downloadTestReviewPdf({
        testTitle: test.title,
        courseCode: course?.courseCode,
        courseTitle: course?.courseTitle,
        studentName: `${user.firstname} ${user.lastname}`.trim(),
        matricNumber: user.matricNumber,
        score: finalResult.score,
        total: finalResult.total,
        startedAt: submissionMetadata?.startTime,
        endedAt: submittedAtRef.current,
        answers: gradedAnswers,
        answersRevealed,
      });

      Toast.show({
        type: 'success',
        text1: 'Review PDF ready',
        text2:
          Platform.OS === 'web'
            ? 'Choose Save as PDF in the print dialog.'
            : 'Use the share sheet to save your review.',
      });
    } catch (err) {
      console.error('File compilation error:', err);
      Toast.show({
        type: 'error',
        text1: 'Download Failed',
        text2:
          err instanceof Error
            ? err.message
            : 'Could not construct the review PDF.',
      });
    }
  };
  // Leaving the app while the test is live. Judged on return, by how long the
  // student was away and whether the app actually went to the background:
  //  - brief and never backgrounded (incoming call screen, notification
  //    shade): logged, no strike;
  //  - otherwise: a strike, a "welcome back" notice and an identity check;
  //  - away longer than MAX_AWAY_MS: the test submits.
  // The clock keeps running throughout (wall-clock deadline).
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      const previous = appState.current;
      appState.current = nextAppState;
      const live =
        phaseRef.current === 'active' || phaseRef.current === 'retryVerify';
      if (!live) {
        leftAtRef.current = null;
        return;
      }
      if (previous === 'active' && nextAppState !== 'active') {
        leftAtRef.current = Date.now();
        reachedBackgroundRef.current = nextAppState === 'background';
        return;
      }
      if (nextAppState === 'background') reachedBackgroundRef.current = true;
      if (nextAppState !== 'active' || leftAtRef.current === null) return;

      const awayMs = Date.now() - leftAtRef.current;
      leftAtRef.current = null;
      const brief =
        !reachedBackgroundRef.current && awayMs < BRIEF_INTERRUPTION_MS;
      interruptionsRef.current.push({
        at: new Date().toISOString(),
        seconds: Math.round(awayMs / 1000),
        kind: brief ? 'brief' : 'left',
        counted: !brief,
      });
      if (deadlineRef.current) {
        setTimeLeft(
          Math.max(0, Math.round((deadlineRef.current - Date.now()) / 1000)),
        );
      }
      if (brief) return;

      if (awayMs > MAX_AWAY_MS) {
        Toast.show({
          type: 'info',
          text1: 'Test submitted',
          text2: 'You were away from the test for too long.',
        });
        finalSubmitRef.current(true);
        return;
      }
      setCheatingCount(prev => prev + 1);
      setAwayNotice({ seconds: Math.round(awayMs / 1000) });
      // Make sure it's still the same person after being away.
      setTimeout(() => takeSnapshotRef.current('return'), 2000);
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (cheatingCount >= MAX_GRACES && !submitLockRef.current) {
      Toast.show({
        type: 'info',
        text1: 'Test Terminated',
        text2: 'Multiple security violations detected. Submitting now.',
      });
      finalSubmitRef.current(true);
    }
  }, [cheatingCount]);
  useEffect(() => {
    if (!isTestLive || isWeb) return;
    const backSubscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (submitLockRef.current) return true;
        interruptionsRef.current.push({
          at: new Date().toISOString(),
          seconds: 0,
          kind: 'left',
          counted: true,
        });
        setCheatingCount(count => count + 1);
        Toast.show({
          type: 'error',
          text1: 'Navigation blocked',
          text2: 'Stay in the assessment. This attempt was recorded.',
        });
        return true;
      },
    );
    return () => backSubscription.remove();
  }, [isTestLive, isWeb]);
  useEffect(() => {
    if (!isTestLive || isWeb) return;
    const unsubscribe = navigation.addListener(
      'beforeRemove',
      (event: any) => {
        if (submitLockRef.current) return;
        event.preventDefault();
        interruptionsRef.current.push({
          at: new Date().toISOString(),
          seconds: 0,
          kind: 'left',
          counted: true,
        });
        setCheatingCount(count => count + 1);
        Alert.alert(
          'Leave assessment?',
          'Leaving the test screen is recorded as a proctoring violation.',
        );
      },
    );
    return unsubscribe;
  }, [isTestLive, isWeb, navigation]);
  useEffect(() => {
    if (!isTestLive || !isWeb) return;
    const documentObject = (globalThis as any).document;
    if (!documentObject) return;

    const leaveStarted = () => {
      if (submitLockRef.current || leftAtRef.current !== null) return;
      leftAtRef.current = Date.now();
      reachedBackgroundRef.current = true;
    };
    const leaveEnded = () => {
      if (leftAtRef.current === null) return;
      const awayMs = Date.now() - leftAtRef.current;
      leftAtRef.current = null;
      reachedBackgroundRef.current = false;
      interruptionsRef.current.push({
        at: new Date().toISOString(),
        seconds: Math.round(awayMs / 1000),
        kind: awayMs < BRIEF_INTERRUPTION_MS ? 'brief' : 'left',
        counted: awayMs >= BRIEF_INTERRUPTION_MS,
      });
      if (awayMs > MAX_AWAY_MS) {
        Toast.show({
          type: 'info',
          text1: 'Test submitted',
          text2: 'You left the assessment for too long.',
        });
        finalSubmitRef.current(true);
      } else if (awayMs >= BRIEF_INTERRUPTION_MS) {
        setCheatingCount(count => count + 1);
        setAwayNotice({ seconds: Math.round(awayMs / 1000) });
        setTimeout(() => takeSnapshotRef.current('return'), 2000);
      }
    };
    const onVisibilityChange = () => {
      if (documentObject.hidden) leaveStarted();
      else leaveEnded();
    };
    const onWindowBlur = () => leaveStarted();
    const onWindowFocus = () => leaveEnded();

    documentObject.addEventListener('visibilitychange', onVisibilityChange);
    (globalThis as any).window?.addEventListener('blur', onWindowBlur);
    (globalThis as any).window?.addEventListener('focus', onWindowFocus);
    return () => {
      documentObject.removeEventListener('visibilitychange', onVisibilityChange);
      (globalThis as any).window?.removeEventListener('blur', onWindowBlur);
      (globalThis as any).window?.removeEventListener('focus', onWindowFocus);
    };
  }, [isTestLive, isWeb]);
  useEffect(() => {
    if ((!hasTimeLimit && !assessmentDeadline) || !isTestLive) return;
    const tick = () => {
      if (deadlineRef.current) {
        setTimeLeft(
          Math.max(0, Math.round((deadlineRef.current - Date.now()) / 1000)),
        );
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [hasTimeLimit, assessmentDeadline, isTestLive]);
  useEffect(() => {
    if ((hasTimeLimit || assessmentDeadline) && timeLeft === 0 && isTestLive) {
      Toast.show({
        type: 'info',
        text1: "Time's Up",
        text2: 'Your answers are being submitted automatically.',
      });
      finalSubmitRef.current(true);
    }
  }, [timeLeft, isTestLive, hasTimeLimit, assessmentDeadline]);

  const warningCount = Math.max(0, MAX_GRACES - cheatingCount);
  const isUrgent = hasTimeLimit && timeLeft < 300;
  const percent =
    finalResult.total > 0
      ? Math.round((finalResult.score / finalResult.total) * 100)
      : 0;
  const advice = getAdvice(percent);
  const currentOptions: string[] =
    currentQuestion?.options?.length > 0
      ? currentQuestion.options
      : currentQuestion?.type === 'TrueFalse'
        ? ['True', 'False']
        : [];
  const isChoiceQuestion =
    currentQuestion?.type === 'MCQ' || currentQuestion?.type === 'TrueFalse';
  const isLastQuestion = currentIndex === totalQuestions - 1;

  if (totalQuestions === 0) {
    return (
      <EmptyState
        iconName="quiz"
        title="This assessment has no questions yet"
      />
    );
  }

  return (
    <SafeAreaView
      style={[
        CourseActionStyles.container,
        { backgroundColor: colors.backgroundSecondary },
      ]}
      edges={['left', 'right']}
    >
      <Modal visible={phase === 'intro'} animationType="fade" transparent>
        <View style={CourseActionStyles.testModalOverlay}>
          <View
            style={[
              CourseActionStyles.testModalCard,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <ScrollView
              contentContainerStyle={CourseActionStyles.testModalScroll}
              showsVerticalScrollIndicator={false}
            >
              <View style={CourseActionStyles.testModalIconWrap}>
                <MaterialIcons name="quiz" size={34} color="#fff" />
              </View>
              <Text
                style={[
                  CourseActionStyles.testModalTitle,
                  { color: colors.textDarker },
                ]}
              >
                {test.title || 'Assessment'}
              </Text>
              <Text
                style={[
                  CourseActionStyles.testModalSubtitle,
                  { color: colors.text },
                ]}
              >
                Read the rules below before you begin.
              </Text>
              <View style={CourseActionStyles.testSummaryRow}>
                <View style={CourseActionStyles.testSummaryChip}>
                  <Text style={CourseActionStyles.testSummaryValue}>
                    {totalQuestions}
                  </Text>
                  <Text
                    style={[
                      CourseActionStyles.testSummaryLabel,
                      { color: colors.text },
                    ]}
                  >
                    Questions
                  </Text>
                </View>
                <View style={CourseActionStyles.testSummaryChip}>
                  <Text style={CourseActionStyles.testSummaryValue}>
                    {hasTimeLimit ? `${durationMinutes}m` : '—'}
                  </Text>
                  <Text
                    style={[
                      CourseActionStyles.testSummaryLabel,
                      { color: colors.text },
                    ]}
                  >
                    Duration
                  </Text>
                </View>
                <View style={CourseActionStyles.testSummaryChip}>
                  <Text style={CourseActionStyles.testSummaryValue}>
                    {test.totalMarks}
                  </Text>
                  <Text
                    style={[
                      CourseActionStyles.testSummaryLabel,
                      { color: colors.text },
                    ]}
                  >
                    Marks
                  </Text>
                </View>
              </View>

              <View style={CourseActionStyles.testInstructionBox}>
                <View style={CourseActionStyles.testInsBlock}>
                  <View style={CourseActionStyles.testInsBadge}>
                    <MaterialIcons
                      name="verified-user"
                      size={14}
                      color="#fff"
                    />
                  </View>
                  <Text
                    style={[
                      CourseActionStyles.testInsText,
                      { color: colors.text },
                    ]}
                  >
                    <Text style={CourseActionStyles.boldText}>
                      Identity checks & video:{' '}
                    </Text>
                    Your front camera stays on and records video during the
                    test. Photos are matched against your school profile
                    picture. If your test is flagged or cancelled, the recording
                    is attached so your lecturer can review why.
                  </Text>
                </View>
                <View style={CourseActionStyles.testInsBlock}>
                  <View style={CourseActionStyles.testInsBadge}>
                    <MaterialIcons name="wb-sunny" size={14} color="#fff" />
                  </View>
                  <Text
                    style={[
                      CourseActionStyles.testInsText,
                      { color: colors.text },
                    ]}
                  >
                    <Text style={CourseActionStyles.boldText}>
                      Be visible:{' '}
                    </Text>
                    Sit in good lighting and keep your face uncovered and in
                    view of the camera.
                  </Text>
                </View>
                <View style={CourseActionStyles.testInsBlock}>
                  <View style={CourseActionStyles.testInsBadge}>
                    <MaterialIcons
                      name="screen-lock-portrait"
                      size={14}
                      color="#fff"
                    />
                  </View>
                  <Text
                    style={[
                      CourseActionStyles.testInsText,
                      { color: colors.text },
                    ]}
                  >
                    <Text style={CourseActionStyles.boldText}>
                      Stay in the app:{' '}
                    </Text>
                    Leaving or minimizing the app, or repeatedly looking away,
                    counts as a strike. {MAX_GRACES} strikes and your test
                    auto-submits. The timer keeps running while you're away, and
                    being away for over {Math.round(MAX_AWAY_MS / 60000)}{' '}
                    minutes submits your test.
                  </Text>
                </View>
                <View style={CourseActionStyles.testInsBlock}>
                  <View style={CourseActionStyles.testInsBadge}>
                    <MaterialIcons
                      name="phone-disabled"
                      size={14}
                      color="#fff"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[
                        CourseActionStyles.testInsText,
                        { color: colors.text },
                      ]}
                    >
                      <Text style={CourseActionStyles.boldText}>
                        Phone calls:{' '}
                      </Text>
                      Turn on Do Not Disturb first. A call screen that you
                      dismiss quickly is only logged, but answering a call takes
                      you out of the test and counts as a strike. Every
                      interruption is shown to your lecturer.
                    </Text>
                    {Platform.OS === 'android' && (
                      <TouchableOpacity
                        onPress={() =>
                          Linking.sendIntent(
                            'android.settings.ZEN_MODE_SETTINGS',
                          ).catch(() => Linking.openSettings())
                        }
                        style={CourseActionStyles.testDndBtn}
                        accessibilityRole="button"
                      >
                        <MaterialIcons
                          name="do-not-disturb-on"
                          size={15}
                          color={colors.primary}
                        />
                        <Text
                          style={[
                            CourseActionStyles.testLinkText,
                            { color: colors.primary },
                          ]}
                        >
                          Turn on Do Not Disturb
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                <View
                  style={[CourseActionStyles.testInsBlock, { marginBottom: 0 }]}
                >
                  <View style={CourseActionStyles.testInsBadge}>
                    <MaterialIcons name="celebration" size={14} color="#fff" />
                  </View>
                  <Text
                    style={[
                      CourseActionStyles.testInsText,
                      { color: colors.text, fontWeight: '700' },
                    ]}
                  >
                    Good luck, you've got this!
                  </Text>
                </View>
              </View>
              <CustomButton
                title={
                  assessmentWindowMessage
                    ? 'Assessment Unavailable'
                    : 'Verify Identity & Start'
                }
                iconName="play-arrow"
                onPress={startTestWithSecurity}
                disabled={!!assessmentWindowMessage}
                style={CourseActionStyles.testFullWidthBtn}
              />
              {assessmentWindowMessage && (
                <Text
                  style={[
                    CourseActionStyles.testWindowNotice,
                    { color: colors.criticalSeverity },
                  ]}
                >
                  {assessmentWindowMessage}
                </Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {isStarted && currentQuestion && (
        <>
          <View
            style={[
              CourseActionStyles.testHeader,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            {hasTimeLimit && (
              <View
                style={[
                  CourseActionStyles.testTimerChip,
                  isUrgent && CourseActionStyles.testTimerChipUrgent,
                ]}
              >
                <MaterialIcons
                  name="timer"
                  size={16}
                  color={isUrgent ? '#fff' : PRIMARY_COLOR}
                />
                <Text
                  style={[
                    CourseActionStyles.testTimer,
                    { color: isUrgent ? '#fff' : colors.textDarker },
                  ]}
                >
                  {formatClock(timeLeft)}
                </Text>
              </View>
            )}
            <View
              style={[
                CourseActionStyles.testGracePill,
                warningCount <= 1 && CourseActionStyles.testGracePillDanger,
              ]}
            >
              <MaterialIcons
                name="shield"
                size={13}
                color={warningCount <= 1 ? '#E53935' : PRIMARY_COLOR}
              />
              <Text
                style={[
                  CourseActionStyles.testGraceText,
                  { color: warningCount <= 1 ? '#E53935' : PRIMARY_COLOR },
                ]}
              >
                {warningCount} {warningCount === 1 ? 'grace' : 'graces'}
              </Text>
            </View>
            <TouchableOpacity
              style={CourseActionStyles.testCalcBtn}
              onPress={() => setIsCalcVisible(true)}
            >
              <IconOutline name="calculator" size={20} color={PRIMARY_COLOR} />
            </TouchableOpacity>
          </View>

          <View style={CourseActionStyles.testProgressRow}>
            <Text
              style={[CourseActionStyles.testProgress, { color: colors.text }]}
            >
              Question {currentIndex + 1} of {totalQuestions}
            </Text>
            <Text
              style={[
                CourseActionStyles.testAnsweredText,
                { color: colors.primary },
              ]}
            >
              {answeredCount}/{totalQuestions} answered
            </Text>
          </View>
          <View
            style={[
              CourseActionStyles.testProgressTrack,
              { backgroundColor: colors.border },
            ]}
          >
            <View
              style={[
                CourseActionStyles.testProgressFill,
                { width: `${(answeredCount / totalQuestions) * 100}%` },
              ]}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            alwaysBounceHorizontal
            nestedScrollEnabled
            style={{ flexGrow: 0 }}
            contentContainerStyle={CourseActionStyles.testNavigator}
          >
            {activeQuestions.map((q, i) => {
              const answered = !!(answers[q.id] || '').trim();
              const isCurrent = i === currentIndex;
              return (
                <TouchableOpacity
                  key={q.id ?? i}
                  onPress={() => setCurrentIndex(i)}
                  style={[
                    CourseActionStyles.testNavDot,
                    { borderColor: colors.border },
                    answered && CourseActionStyles.testNavDotAnswered,
                    isCurrent && CourseActionStyles.testNavDotCurrent,
                  ]}
                >
                  <Text
                    style={[
                      CourseActionStyles.testNavDotText,
                      {
                        color: answered
                          ? '#fff'
                          : isCurrent
                            ? PRIMARY_COLOR
                            : colors.text,
                      },
                    ]}
                  >
                    {i + 1}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={CourseActionStyles.testBodyScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View
              style={[
                CourseActionStyles.testQuestionCard,
                {
                  backgroundColor: colors.backgroundSecondary,
                  borderColor: colors.border,
                },
              ]}
            >
              <View style={CourseActionStyles.testQMetaRow}>
                <View style={CourseActionStyles.testQBadge}>
                  <Text style={CourseActionStyles.testQBadgeText}>
                    Q{currentIndex + 1}
                  </Text>
                </View>
                <Text
                  style={[
                    CourseActionStyles.testQType,
                    { color: colors.primary },
                  ]}
                >
                  {currentQuestion.type === 'TrueFalse'
                    ? 'TRUE / FALSE'
                    : currentQuestion.type === 'MCQ'
                      ? 'MULTIPLE CHOICE'
                      : 'SHORT ANSWER'}
                </Text>
                <Text
                  style={[
                    CourseActionStyles.testQPoints,
                    { color: colors.text },
                  ]}
                >
                  {pointsPerQuestion}{' '}
                  {pointsPerQuestion === 1 ? 'mark' : 'marks'}
                </Text>
              </View>
              <Text
                style={[
                  CourseActionStyles.testQText,
                  { color: colors.textDarker },
                ]}
              >
                {currentQuestion.questionText}
              </Text>
              {isChoiceQuestion ? (
                <View style={CourseActionStyles.testOptions}>
                  {currentOptions.map((option, index) => {
                    const selected = answers[currentQuestion.id] === option;
                    return (
                      <TouchableOpacity
                        key={`${option}-${index}`}
                        activeOpacity={0.8}
                        style={[
                          CourseActionStyles.testOptionBtn,
                          selected && CourseActionStyles.testOptionSelected,
                        ]}
                        onPress={() => selectAnswer(currentQuestion.id, option)}
                      >
                        <View
                          style={[
                            CourseActionStyles.testOptionLetter,
                            selected &&
                              CourseActionStyles.testOptionLetterSelected,
                          ]}
                        >
                          <Text
                            style={[
                              CourseActionStyles.testOptionLetterText,
                              { color: selected ? '#fff' : colors.text },
                            ]}
                          >
                            {OPTION_LETTERS[index] ?? index + 1}
                          </Text>
                        </View>
                        <Text
                          style={[
                            CourseActionStyles.testOptionText,
                            { color: colors.text },
                            selected &&
                              CourseActionStyles.testOptionTextSelected,
                          ]}
                        >
                          {option}
                        </Text>
                        {selected && (
                          <MaterialIcons
                            name="check-circle"
                            size={20}
                            color={PRIMARY_COLOR}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <TextInput
                  style={[
                    CourseActionStyles.testAnswerInput,
                    { color: colors.text, borderColor: colors.border },
                  ]}
                  value={answers[currentQuestion.id] || ''}
                  onChangeText={val => selectAnswer(currentQuestion.id, val)}
                  onSelectionChange={e => {
                    answerSelectionRef.current = e.nativeEvent.selection;
                  }}
                  placeholder="Type your answer here..."
                  multiline
                  placeholderTextColor={colors.inputTextHolder}
                />
              )}
              {currentQuestion.type === 'ShortAnswer' && (
                <MathSymbolBar
                  style={CourseActionStyles.testSymbolBar}
                  onInsert={symbol => {
                    const { text, selection } = insertAtSelection(
                      answers[currentQuestion.id] || '',
                      answerSelectionRef.current,
                      symbol,
                    );
                    answerSelectionRef.current = selection;
                    selectAnswer(currentQuestion.id, text);
                  }}
                />
              )}
            </View>

            <View style={CourseActionStyles.testNavRow}>
              <TouchableOpacity
                disabled={currentIndex === 0}
                onPress={() => setCurrentIndex(i => Math.max(0, i - 1))}
                style={[
                  CourseActionStyles.testNavSecondary,
                  { borderColor: colors.border },
                  currentIndex === 0 && { opacity: 0.4 },
                ]}
              >
                <MaterialIcons
                  name="chevron-left"
                  size={22}
                  color={colors.text}
                />
                <Text
                  style={[
                    CourseActionStyles.testNavSecondaryText,
                    { color: colors.text },
                  ]}
                >
                  Previous
                </Text>
              </TouchableOpacity>
              {isLastQuestion ? (
                <CustomButton
                  title="Submit"
                  iconName="send"
                  onPress={handleSubmitPress}
                  disabled={!isTestLive}
                  style={CourseActionStyles.testNavBtn}
                />
              ) : (
                <CustomButton
                  title="Next"
                  iconName="chevron-right"
                  onPress={() =>
                    setCurrentIndex(i => Math.min(totalQuestions - 1, i + 1))
                  }
                  style={CourseActionStyles.testNavBtn}
                />
              )}
            </View>
          </ScrollView>
        </>
      )}

      <Modal
        visible={phase === 'liveness'}
        animationType="slide"
        onRequestClose={() => leaveLiveness()}
      >
        <View style={CourseActionStyles.testLivenessContainer}>
          <Text style={CourseActionStyles.testLivenessTitle}>
            Confirm it's you
          </Text>
          <Text style={CourseActionStyles.testLivenessSub}>
            Follow the prompts. Your photo is taken automatically.
          </Text>
          <LivenessCamera
            key={livenessAttempt}
            style={CourseActionStyles.testLivenessCamera}
            isActive={phase === 'liveness'}
            onCaptured={handleLivenessCaptured}
            onFailed={message => leaveLiveness(message)}
          />
          <TouchableOpacity
            style={CourseActionStyles.testLinkBtn}
            onPress={() => leaveLiveness()}
          >
            <Text style={[CourseActionStyles.testLinkText, { color: '#fff' }]}>
              Back to questions
            </Text>
          </TouchableOpacity>
        </View>
      </Modal>

      <Modal
        visible={phase === 'verifying' || phase === 'submitting'}
        transparent
        animationType="fade"
      >
        <View style={CourseActionStyles.testModalOverlay}>
          <View
            style={[
              CourseActionStyles.testStatusCard,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <ActivityIndicator size="large" color={PRIMARY_COLOR} />
            <Text
              style={[
                CourseActionStyles.testStatusTitle,
                { color: colors.textDarker },
              ]}
            >
              {phase === 'verifying'
                ? 'Verifying your identity'
                : 'Submitting your answers'}
            </Text>
            <Text
              style={[
                CourseActionStyles.testStatusText,
                { color: colors.text },
              ]}
            >
              {phase === 'verifying'
                ? 'Hold still and look at the camera.'
                : 'Grading and saving your submission. This can take a few seconds.'}
            </Text>
          </View>
        </View>
      </Modal>

      <Modal
        visible={phase === 'retryVerify'}
        transparent
        animationType="slide"
      >
        <View style={CourseActionStyles.testModalOverlay}>
          <View
            style={[
              CourseActionStyles.testResultCard,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <View style={CourseActionStyles.testWarnIconWrap}>
              <MaterialIcons name="face" size={36} color="#fff" />
            </View>
            <Text
              style={[
                CourseActionStyles.testScoreTitle,
                { color: colors.textDarker, marginTop: 10 },
              ]}
            >
              We couldn't confirm it's you
            </Text>
            <Text
              style={[
                CourseActionStyles.testAdviceText,
                { color: colors.text },
              ]}
            >
              Face the camera directly, in good lighting, with nothing covering
              your face. Your answers are saved.
            </Text>
            {verifyMessage ? (
              <Text
                style={[
                  CourseActionStyles.testStatusText,
                  { color: colors.text, marginBottom: 12 },
                ]}
              >
                “{verifyMessage}”
              </Text>
            ) : null}
            <View style={CourseActionStyles.testAttemptPill}>
              <Text style={CourseActionStyles.testAttemptText}>
                {MAX_VERIFY_ATTEMPTS - verifyAttemptsRef.current} attempt
                {MAX_VERIFY_ATTEMPTS - verifyAttemptsRef.current === 1
                  ? ''
                  : 's'}{' '}
                left
              </Text>
            </View>
            <CustomButton
              title="Try Again"
              iconName="camera-alt"
              onPress={() => finalSubmitRef.current()}
              style={CourseActionStyles.testFullWidthBtn}
            />
            <TouchableOpacity
              style={CourseActionStyles.testLinkBtn}
              onPress={() => goTo('active')}
            >
              <Text
                style={[
                  CourseActionStyles.testLinkText,
                  { color: colors.primary },
                ]}
              >
                Back to questions
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Shown on return after leaving the test (e.g. answering a call). */}
      <Modal
        visible={!!awayNotice && isTestLive}
        transparent
        animationType="fade"
        onRequestClose={() => setAwayNotice(null)}
      >
        <View style={CourseActionStyles.testModalOverlay}>
          <View
            style={[
              CourseActionStyles.testResultCard,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <View style={CourseActionStyles.testWarnIconWrap}>
              <MaterialIcons name="phone-paused" size={34} color="#fff" />
            </View>
            <Text
              style={[
                CourseActionStyles.testScoreTitle,
                { color: colors.textDarker, marginTop: 10 },
              ]}
            >
              Welcome back
            </Text>
            <Text
              style={[
                CourseActionStyles.testAdviceText,
                { color: colors.text },
              ]}
            >
              You left the test for {awayNotice?.seconds ?? 0} seconds. That
              counts as a strike: {warningCount}{' '}
              {warningCount === 1 ? 'strike remains' : 'strikes remain'} before
              the test submits automatically. Your answers are saved and the
              timer kept running.
              {'\n\n'}
              If this was a phone call, your lecturer can see when and for how
              long you were away. A quick identity check will run now.
            </Text>
            <CustomButton
              title="Continue test"
              iconName="play-arrow"
              onPress={() => setAwayNotice(null)}
              style={CourseActionStyles.testFullWidthBtn}
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={phase === 'submitFailed'}
        transparent
        animationType="slide"
      >
        <View style={CourseActionStyles.testModalOverlay}>
          <View
            style={[
              CourseActionStyles.testResultCard,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            <View style={CourseActionStyles.testWarnIconWrap}>
              <MaterialIcons name="cloud-off" size={34} color="#fff" />
            </View>
            <Text
              style={[
                CourseActionStyles.testScoreTitle,
                { color: colors.textDarker, marginTop: 10 },
              ]}
            >
              Submission didn't go through
            </Text>
            <Text
              style={[
                CourseActionStyles.testAdviceText,
                { color: colors.text },
              ]}
            >
              Your answers are safe on this device. Check your connection and
              try again.
            </Text>
            <CustomButton
              title="Retry Submission"
              iconName="refresh"
              onPress={sendSubmission}
              style={CourseActionStyles.testFullWidthBtn}
            />
            <CustomButton
              title="Return to Home"
              iconName="home"
              onPress={() =>
                navigation.navigate('Home', { activeTab: 'classroom' })
              }
              style={CourseActionStyles.testFullWidthBtn}
            />
          </View>
        </View>
      </Modal>

      <Modal visible={isFinal} transparent animationType="slide">
        <View style={CourseActionStyles.testModalOverlay}>
          <View
            style={[
              CourseActionStyles.testResultCard,
              { backgroundColor: colors.backgroundSecondary },
            ]}
          >
            {phase === 'rejected' ? (
              <>
                <View style={CourseActionStyles.testBlockedIconWrap}>
                  <MaterialIcons name="gpp-bad" size={34} color="#fff" />
                </View>
                <Text
                  style={[
                    CourseActionStyles.testScoreTitle,
                    { color: colors.primary, marginTop: 10 },
                  ]}
                >
                  Submission Cancelled
                </Text>
                <Text
                  style={[
                    CourseActionStyles.testAdviceText,
                    { color: colors.text },
                  ]}
                >
                  Your test was cancelled and recorded with a score of 0 for the
                  following reason{cancellationReasons.length === 1 ? '' : 's'}:
                </Text>
                <View style={reportUi.reasonListStudent}>
                  {(cancellationReasons.length > 0
                    ? cancellationReasons
                    : [
                        verifyMessage ||
                          'Your identity could not be verified against your profile picture.',
                      ]
                  ).map((reason, idx) => (
                    <Text
                      key={idx}
                      style={[reportUi.reasonItemText, { color: colors.text }]}
                    >
                      • {reason}
                    </Text>
                  ))}
                </View>
                {videoAttachedForReview && (
                  <Text
                    style={[
                      CourseActionStyles.testAdviceText,
                      { color: colors.text, fontSize: 12 },
                    ]}
                  >
                    A proctoring video recording was attached so your lecturer
                    can review what happened.
                  </Text>
                )}
                <CustomButton
                  title="Back to Home"
                  iconName="home"
                  onPress={goHome}
                  style={CourseActionStyles.testFullWidthBtn}
                />
              </>
            ) : (
              <>
                <View style={CourseActionStyles.testSuccessIconWrap}>
                  <MaterialIcons name="emoji-events" size={34} color="#fff" />
                </View>
                <View style={CourseActionStyles.testScoreCircle}>
                  <Text
                    style={[
                      CourseActionStyles.testScoreBig,
                      { color: colors.primary },
                    ]}
                  >
                    {finalResult.score}
                  </Text>
                  <Text
                    style={[
                      CourseActionStyles.testScoreSmall,
                      { color: colors.primaryTint },
                    ]}
                  >
                    {' '}
                    / {finalResult.total}
                  </Text>
                </View>
                <View style={CourseActionStyles.testResultStats}>
                  <View style={CourseActionStyles.testStatPill}>
                    <MaterialIcons
                      name="percent"
                      size={14}
                      color={PRIMARY_COLOR}
                    />
                    <Text
                      style={[
                        CourseActionStyles.testStatText,
                        { color: colors.text },
                      ]}
                    >
                      {percent}%
                    </Text>
                  </View>
                  <View style={CourseActionStyles.testStatPill}>
                    <MaterialIcons name="check" size={14} color="#4CAF50" />
                    <Text
                      style={[
                        CourseActionStyles.testStatText,
                        { color: colors.text },
                      ]}
                    >
                      {finalResult.correct}/{totalQuestions} correct
                    </Text>
                  </View>
                </View>
                <Text
                  style={[
                    CourseActionStyles.testScoreTitle,
                    { color: colors.textDarker },
                  ]}
                >
                  {advice.title}
                </Text>
                <Text
                  style={[
                    CourseActionStyles.testAdviceText,
                    { color: colors.text },
                  ]}
                >
                  {advice.msg}
                </Text>
                <View style={CourseActionStyles.testResultBtns}>
                  <CustomButton
                    title="Home"
                    iconName="home"
                    onPress={goHome}
                    style={CourseActionStyles.testResultBtn}
                  />
                  <CustomButton
                    title="Review"
                    onPress={downloadStudentResultSheet}
                    iconName="download"
                    style={CourseActionStyles.testResultBtn}
                  />
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
      <FloatingCalculator
        visible={isCalcVisible}
        onClose={() => setIsCalcVisible(false)}
        expression={expression}
        result={result}
        handlePress={handlePress}
        buttons={buttons}
        colors={colors}
      />
      {isWeb && (
        <View style={CourseActionStyles.testMiniCamera} pointerEvents="none">
          <WebAssessmentCamera
            ref={webCameraRef}
            active={isStarted && !isFinal}
          />
        </View>
      )}
      {!isWeb &&
        device != null &&
        hasPermission &&
        isStarted &&
        !isFinal &&
        // The liveness check needs the front camera to itself.
        phase !== 'liveness' && (
          <View style={CourseActionStyles.testMiniCamera} pointerEvents="none">
            <Camera
              style={StyleSheet.absoluteFill}
              device={device}
              isActive={true}
              outputs={proctorOutputs}
            />
            <View style={CourseActionStyles.testCameraLive}>
              <View style={CourseActionStyles.testCameraLiveDot} />
              <Text style={CourseActionStyles.testCameraLiveText}>
                {isRecordingVideo ? 'REC · PROCTORED' : 'PROCTORED'}
              </Text>
            </View>
          </View>
        )}
    </SafeAreaView>
  );
};
// ---------------------------------------------------------------------------
// Lecture schedule helpers (student + lecturer views)
// ---------------------------------------------------------------------------
type LectureListRow =
  | { type: 'HEADER'; title: string; id: string; count: number }
  | (Lecture & { type: 'ITEM' });

/** Day headers followed by that day's lectures, both in time order. */
const groupLecturesByDay = (lectures: Lecture[]): LectureListRow[] => {
  const groups: Record<string, Lecture[]> = {};
  (Array.isArray(lectures) ? lectures : []).forEach(lecture => {
    if (!lecture) return;
    const key = lectureDayKey(lecture);
    (groups[key] = groups[key] || []).push(lecture);
  });
  const startMs = (l: Lecture) =>
    resolveLectureTime(l, 'start')?.getTime() ?? 0;
  return Object.keys(groups)
    .sort()
    .flatMap(key => [
      {
        type: 'HEADER' as const,
        title: key,
        id: `header-${key}`,
        count: groups[key].length,
      },
      ...groups[key]
        .sort((a, b) => startMs(a) - startMs(b))
        .map(item => ({ ...item, type: 'ITEM' as const })),
    ]);
};

/** Today's header, or the next day that has lectures. */
const findTodayOrNextIndex = (
  rows: { type: string; title?: string }[],
  today: string,
) => rows.findIndex(row => row.type === 'HEADER' && (row.title || '') >= today);

/** Rows have variable heights; scroll near the target, then retry. */
const scrollToIndexFallback = (
  ref: React.RefObject<FlatList | null>,
  info: { index: number; averageItemLength: number },
) => {
  ref.current?.scrollToOffset({
    offset: info.averageItemLength * info.index,
    animated: true,
  });
  setTimeout(() => {
    ref.current?.scrollToIndex({ index: info.index, animated: true });
  }, 250);
};

const lectureListContent = { paddingBottom: 110, flexGrow: 1 };

const handleAddLectureToCalendar = async (lecture: Lecture) => {
  try {
    const result = await addLectureToCalendar(lecture);
    Toast.show({
      type: result === 'added' ? 'success' : 'info',
      text1:
        result === 'added'
          ? 'Lecture added to calendar'
          : 'Lecture is already in your calendar',
    });
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: 'Could not add lecture',
      text2:
        error instanceof Error
          ? error.message
          : 'Please check calendar permissions and try again.',
    });
  }
};

export const RenderViewLectureSchedule = ({
  lectures,
  onRequestException,
  onViewExceptions,
}: {
  lectures: Lecture[];
  onPress: (item: Lecture) => void;
  onRequestException?: (lecture: Lecture) => void;
  onViewExceptions?: () => void;
}) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const [ongoingLecture, setOngoingLecture] = useState<Lecture | null>(null);
  const [clock, setClock] = useState(Date.now());
  const user = useAppSelector(state => state.user) || {};
  const flatListRef = useRef<FlatList>(null);
  const today = todayKey();

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  type FlatListItem =
    | { type: 'HEADER'; title: string; id: string; count: number }
    | (Lecture & { type: 'ITEM' });

  const flatListData: FlatListItem[] = useMemo(
    () => groupLecturesByDay(lectures),
    [lectures],
  );

  const jumpToToday = () => {
    const index = findTodayOrNextIndex(flatListData, today);
    if (index === -1) {
      Toast.show({ type: 'info', text1: 'No lectures today or later' });
      return;
    }
    flatListRef.current?.scrollToIndex({ index, animated: true });
  };

  const handleJoinLecture = async () => {
    if (!ongoingLecture) return;
    if (ongoingLecture.lectureType !== 'Physical') {
      navigation.navigate('LiveClassSessions', {
        lectureId: ongoingLecture.id,
        courseId: ongoingLecture.courseId,
      });
      setOngoingLecture(null);
      return;
    }
    const lecture = ongoingLecture;
    setOngoingLecture(null);
    if (user.usertype === 'lecturer') {
      await openLecturerAttendance(navigation, lecture);
    } else {
      openStudentAttendance(navigation, lecture);
    }
  };

  const renderLectureItem = ({ item }: { item: Lecture }) => {
    const withinScheduledTime = isLectureWithinScheduledTime(item, clock);
    const isOngoing = item.status === 'ongoing' && withinScheduledTime;
    const isPhysical = item.lectureType === 'Physical';
    const isFinished =
      item.status === 'completed' || item.status === 'cancelled';
    const canMarkAttendance =
      isPhysical && lectureDayKey(item) === today && !isFinished;
    const start = resolveLectureTime(item, 'start');
    const canAddToCalendar = !!start && start.getTime() > clock && !isFinished;
    const canRequestException =
      user.usertype === 'student' &&
      !!onRequestException &&
      !!start &&
      start.getTime() > clock &&
      !isFinished;
    return (
      <LectureScheduleCard
        lecture={item}
        primaryAction={
          isOngoing && !isPhysical
            ? {
                label: 'Join live class',
                icon: 'login',
                onPress: () => setOngoingLecture(item),
              }
            : canMarkAttendance
              ? {
                  label: 'Mark attendance',
                  icon: 'how-to-reg',
                  highlight: !!(item as any).attendanceOpen,
                  onPress: () => openStudentAttendance(navigation, item),
                }
              : undefined
        }
        secondaryAction={
          canRequestException
            ? {
                label: 'Request exception',
                icon: 'event-busy',
                onPress: () => onRequestException?.(item),
              }
            : undefined
        }
        calendarAction={
          canAddToCalendar ? () => handleAddLectureToCalendar(item) : undefined
        }
        onPress={
          isOngoing && !isPhysical
            ? () => setOngoingLecture(item)
            : !isPhysical
              ? () =>
                  Toast.show({
                    type: 'info',
                    text1: "This class hasn't started yet",
                    text2: "You'll get a reminder before it begins.",
                  })
              : undefined
        }
      />
    );
  };

  const renderFlatListItem = ({ item }: { item: FlatListItem }) => {
    if (item.type === 'HEADER') {
      return <LectureDayHeader dayKey={item.title} count={item.count} />;
    }
    return renderLectureItem({ item });
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
        paddingHorizontal: 15,
      }}
    >
      <FlatList
        ref={flatListRef}
        data={flatListData}
        keyExtractor={item => item.id}
        renderItem={renderFlatListItem}
        onScrollToIndexFailed={info => scrollToIndexFallback(flatListRef, info)}
        contentContainerStyle={lectureListContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <PageHeader
            title="My Lectures Schedule"
            rightElement={
              onViewExceptions ? (
                <TouchableOpacity
                  onPress={onViewExceptions}
                  style={CourseActionStyles.myExceptionsButton}
                  accessibilityRole="button"
                  accessibilityLabel="View my exception requests"
                >
                  <MaterialIcons
                    name="assignment"
                    size={17}
                    color={colors.primary}
                  />
                  <Text
                    style={[
                      CourseActionStyles.myExceptionsButtonText,
                      { color: colors.primary },
                    ]}
                  >
                    My requests
                  </Text>
                </TouchableOpacity>
              ) : undefined
            }
          />
        }
        ListEmptyComponent={
          <EmptyState
            title="No lectures scheduled yet"
            subtitle="All your scheduled lectures will appear here"
            iconName="access-time"
          />
        }
      />

      <TouchableOpacity
        style={[CourseActionStyles.fab, { backgroundColor: colors.btnColor }]}
        onPress={jumpToToday}
      >
        <MaterialIcons
          name="calendar-month"
          size={24}
          color={colors.btnTextColor}
        />
      </TouchableOpacity>
      <OngoingLectureModal
        visible={!!ongoingLecture}
        lecture={ongoingLecture}
        onJoin={handleJoinLecture}
        onDismiss={() => setOngoingLecture(null)}
      />
    </View>
  );
};
export const LecturerLectureScheduleView = ({
  lectures,
  onDeleteLecture,
  onEditLecture,
}: {
  lectures: Lecture[];
  onDeleteLecture: (id: string) => void;
  onEditLecture: (lecture: Lecture) => void;
}) => {
  const { colors } = useTheme();
  const navigation = useNavigation<any>();
  const [ongoingLecture, setOngoingLecture] = useState<Lecture | null>(null);
  const user = useAppSelector(state => state.user) || {};
  const [selectedLecture, setSelectedLecture] = useState<Lecture | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const flatListRef = useRef<FlatList>(null);
  const today = todayKey();

  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const flatListData = useMemo(() => groupLecturesByDay(lectures), [lectures]);

  const jumpToToday = () => {
    const index = findTodayOrNextIndex(flatListData, today);
    if (index === -1) {
      Toast.show({ type: 'info', text1: 'No lectures today or later' });
      return;
    }
    flatListRef.current?.scrollToIndex({ index, animated: true });
  };

  const handleJoinLecture = async () => {
    if (!ongoingLecture) return;
    if (ongoingLecture.lectureType !== 'Physical') {
      navigation.navigate('LiveClassSessions', {
        lectureId: ongoingLecture.id,
        courseId: ongoingLecture.courseId,
      });
      setOngoingLecture(null);
      return;
    }
    const lecture = ongoingLecture;
    setOngoingLecture(null);
    if (user.usertype === 'lecturer') {
      await openLecturerAttendance(navigation, lecture);
    } else {
      openStudentAttendance(navigation, lecture);
    }
  };

  const renderLecturerItem = ({ item }: { item: Lecture }) => {
    const withinScheduledTime = isLectureWithinScheduledTime(item, clock);
    const isOngoing = item.status === 'ongoing' && withinScheduledTime;
    const isFinished =
      item.status === 'completed' || item.status === 'cancelled';
    const isToday = lectureDayKey(item) === today;
    const start = resolveLectureTime(item, 'start');
    const end = resolveLectureTime(item, 'end');
    // A lecture whose end time is behind us can no longer be edited or deleted.
    const hasPassed =
      isFinished ||
      (!isOngoing && !!(end ?? start) && (end ?? start)!.getTime() < clock);
    const canAddToCalendar = !!start && start.getTime() > clock && !isFinished;
    // Late attendance is allowed after a physical class ends.
    const canAct =
      !isFinished ||
      (item.status === 'completed' && item.lectureType === 'Physical');
    const primaryAction = !canAct
      ? undefined
      : item.lectureType === 'Physical'
        ? isToday
          ? {
              label: (item as any).attendanceOpen
                ? 'Continue attendance'
                : 'Take attendance',
              icon: 'how-to-reg',
              highlight: true,
              onPress: () => openLecturerAttendance(navigation, item),
            }
          : undefined
        : withinScheduledTime
          ? {
              label: isOngoing ? 'Rejoin live class' : 'Start live class',
              icon: isOngoing ? 'login' : 'videocam',
              onPress: () =>
                navigation.navigate('LiveClassSessions', {
                  lectureId: item.id,
                  courseId: item.courseId,
                }),
            }
          : undefined;
    return (
      <LectureScheduleCard
        lecture={item}
        onPress={
          isOngoing && item.lectureType === 'Online'
            ? () => setOngoingLecture(item)
            : undefined
        }
        primaryAction={primaryAction}
        calendarAction={
          canAddToCalendar ? () => handleAddLectureToCalendar(item) : undefined
        }
        onEdit={hasPassed ? undefined : () => onEditLecture(item)}
        onDelete={
          hasPassed
            ? undefined
            : () => {
                setSelectedLecture(item);
                setShowDeleteModal(true);
              }
        }
      />
    );
  };

  const renderFlatListItem = ({ item }: { item: any }) => {
    if (item.type === 'HEADER') {
      return <LectureDayHeader dayKey={item.title} count={item.count} />;
    }
    return renderLecturerItem({ item });
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.background,
        paddingHorizontal: 15,
      }}
    >
      <FlatList
        ref={flatListRef}
        data={flatListData}
        keyExtractor={item => item.id}
        renderItem={renderFlatListItem}
        onScrollToIndexFailed={info => scrollToIndexFallback(flatListRef, info)}
        contentContainerStyle={lectureListContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={<PageHeader title="Manage Lectures Schedule" />}
        ListEmptyComponent={
          <EmptyState
            title={'No Lectures scheduled yet'}
            subtitle="All your scheduled lectures will appear here"
            iconName="access-time"
          />
        }
      />
      <TouchableOpacity
        style={[CourseActionStyles.fab, { backgroundColor: colors.btnColor }]}
        onPress={jumpToToday}
      >
        <MaterialIcons
          name="calendar-month"
          size={24}
          color={colors.btnTextColor}
        />
      </TouchableOpacity>
      <ActionModal
        visible={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setSelectedLecture(null);
        }}
        onContinue={() => {
          if (!selectedLecture) return;
          onDeleteLecture(selectedLecture.id);
          setSelectedLecture(null);
          setShowDeleteModal(false);
        }}
        title="Delete Lecture?"
        subtitle={`Are you sure you want to delete "${selectedLecture?.topicName}"? This action cannot be undone.`}
        continueText="Delete"
      />
      <OngoingLectureModal
        visible={!!ongoingLecture}
        lecture={ongoingLecture}
        onJoin={handleJoinLecture}
        onDismiss={() => setOngoingLecture(null)}
      />
    </View>
  );
};
export const AssessmentReportScreen = ({ route }: any) => {
  const { colors, isDarkMode } = useTheme();
  const testId: string | undefined =
    route?.params?.testId || route?.params?.assessmentId;
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [activeVideo, setActiveVideo] = useState<{
    url: string;
    studentName: string;
  } | null>(null);

  const loadReport = useCallback(
    async (refresh = false) => {
      if (!testId) {
        setError('Missing assessment identifier.');
        setLoading(false);
        return;
      }
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const response = await getAssessmentAnalysisUrl(testId, undefined, {
        refresh,
      });

      if (response.success && response.data) {
        setPdfUrl(response.data.downloadUrl || null);
        setReportData(response.data.assessmentAnalytics || null);
      } else {
        setError(response.error || 'Could not retrieve report metrics.');
      }
      setLoading(false);
      setRefreshing(false);
    },
    [testId],
  );

  useEffect(() => {
    loadReport(false);
  }, [loadReport]);

  const handleDownloadPDF = async () => {
    if (!pdfUrl) {
      Toast.show({
        type: 'info',
        text1: 'Hold on',
        text2: 'The report download link is not ready yet.',
      });
      return;
    }
    setDownloading(true);
    try {
      const safeTitle = String(reportData?.test?.title || 'Assessment')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 50);
      const dateStr = new Date().toISOString().split('T')[0];
      await downloadFile(
        pdfUrl,
        `Analysis_${safeTitle}_${dateStr}.pdf`,
        'application/pdf',
      );
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <View
        style={[
          reportUi.center,
          { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        <ActivityIndicator size="large" color={PRIMARY_COLOR} />
        <Text style={[reportUi.mutedText, { color: colors.text }]}>
          Loading assessment report…
        </Text>
      </View>
    );
  }

  if (error || !reportData) {
    return (
      <View
        style={[
          CourseActionStyles.container,
          { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        <PageHeader title="Assessment Report" showBackButton />
        <EmptyState
          iconName="assessment"
          title="Could not load report"
          subtitle={error || 'No report analytics are available yet.'}
          buttonText="Try again"
          onPress={() => loadReport(false)}
        />
      </View>
    );
  }

  const submissions: any[] = Array.isArray(reportData.submissions)
    ? reportData.submissions
    : [];
  const absentees: any[] = Array.isArray(reportData.absentees)
    ? reportData.absentees
    : [];
  const flaggedSubmissions: any[] = Array.isArray(reportData.flaggedSubmissions)
    ? reportData.flaggedSubmissions
    : submissions.filter(s => s.isFlagged || s.isCancelled);
  const analytics = reportData.analytics || {};
  const passed = analytics.passedCount || 0;
  const failed = analytics.failedCount || 0;
  const passRate = analytics.passRate ?? 0;
  const cancelledCount =
    analytics.cancelledCount ??
    flaggedSubmissions.filter(s => s.isCancelled || s.status === 'cancelled')
      .length;
  const totalMarks = Number(reportData.test?.totalMarks) || 0;

  const pieData = [
    {
      name: 'Passed',
      population: passed,
      color: colors.success || '#27ae60',
      legendFontColor: colors.text || '#7F7F7F',
      legendFontSize: 13,
    },
    {
      name: 'Failed',
      population: failed,
      color: colors.primary || '#e74c3c',
      legendFontColor: colors.text || '#7F7F7F',
      legendFontSize: 13,
    },
  ];

  return (
    <View
      style={[
        CourseActionStyles.container,
        { backgroundColor: colors.backgroundSecondary },
      ]}
    >
      <ScrollView contentContainerStyle={reportUi.scrollContent}>
        <PageHeader
          title={reportData.test?.title || 'Assessment Report'}
          showBackButton
          rightElement={
            <View style={reportUi.headerActions}>
              <TouchableOpacity
                onPress={() => loadReport(true)}
                disabled={refreshing}
                style={[reportUi.iconBtn, { borderColor: colors.border }]}
                accessibilityLabel="Refresh report"
              >
                {refreshing ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <MaterialIcons
                    name="refresh"
                    size={20}
                    color={colors.primary}
                  />
                )}
              </TouchableOpacity>
            </View>
          }
        />

        <CustomButton
          title={downloading ? 'Downloading PDF…' : 'Download PDF Report'}
          onPress={handleDownloadPDF}
          disabled={downloading || !pdfUrl}
          isLoading={downloading}
          iconName="file-download"
          style={reportUi.downloadBtn}
        />

        <View style={reportUi.kpiGrid}>
          <View
            style={[
              reportUi.kpiCard,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[reportUi.kpiLabel, { color: colors.text }]}>
              Pass Rate
            </Text>
            <Text style={[reportUi.kpiValue, { color: colors.success }]}>
              {passRate}%
            </Text>
          </View>
          <View
            style={[
              reportUi.kpiCard,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[reportUi.kpiLabel, { color: colors.text }]}>
              Submitted
            </Text>
            <Text style={[reportUi.kpiValue, { color: colors.textDarker }]}>
              {submissions.length}
            </Text>
          </View>
          <View
            style={[
              reportUi.kpiCard,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[reportUi.kpiLabel, { color: colors.text }]}>
              Missed
            </Text>
            <Text
              style={[reportUi.kpiValue, { color: colors.criticalSeverity }]}
            >
              {absentees.length}
            </Text>
          </View>
          <View
            style={[
              reportUi.kpiCard,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[reportUi.kpiLabel, { color: colors.text }]}>
              Cancelled / Flagged
            </Text>
            <Text style={[reportUi.kpiValue, { color: '#d35400' }]}>
              {cancelledCount} / {flaggedSubmissions.length}
            </Text>
          </View>
        </View>

        {submissions.length > 0 && (
          <>
            <Text
              style={[reportUi.sectionTitle, { color: colors.textDarker }]}
            >
              Performance Overview
            </Text>
            <PieChart
              data={pieData}
              width={Math.min(width - 32, 420)}
              height={190}
              chartConfig={getChartConfig(colors, isDarkMode)}
              accessor={'population'}
              backgroundColor={'transparent'}
              paddingLeft={'15'}
              center={[10, 0]}
              absolute
            />
          </>
        )}

        <Text style={[reportUi.sectionTitle, { color: colors.textDarker }]}>
          Top Performers
        </Text>
        {analytics.topPerformers?.length ? (
          analytics.topPerformers.map((s: any, i: number) => (
            <View
              key={s.id || s.studentId || i}
              style={[
                reportUi.rowCard,
                { backgroundColor: colors.background },
              ]}
            >
              <View style={reportUi.rowLeft}>
                <View
                  style={[
                    CourseActionStyles.topPerformersdiv,
                    { backgroundColor: colors.btnColor },
                  ]}
                >
                  <Text style={CourseActionStyles.topPerformersdivText}>
                    {i + 1}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[reportUi.rowTitle, { color: colors.textDarker }]}
                  >
                    {s.studentName || 'Unknown student'}
                  </Text>
                  <Text style={[reportUi.rowSub, { color: colors.text }]}>
                    {s.matricNumber || 'N/A'}
                  </Text>
                </View>
              </View>
              <Text style={[reportUi.scoreBadge, { color: colors.textDarker }]}>
                {s.score}/{totalMarks}
              </Text>
            </View>
          ))
        ) : (
          <Text style={[reportUi.emptyText, { color: colors.text }]}>
            No top performers available.
          </Text>
        )}

        <Text style={[reportUi.sectionTitle, { color: colors.textDarker }]}>
          Cancelled & Flagged Submissions ({flaggedSubmissions.length})
        </Text>
        {flaggedSubmissions.length ? (
          flaggedSubmissions.map((sub: any, i: number) => {
            const isCancelled = !!sub.isCancelled || sub.status === 'cancelled';
            const proctoring = sub.proctoringData || {};
            const reasons: string[] =
              Array.isArray(sub.flagReasons) && sub.flagReasons.length > 0
                ? sub.flagReasons
                : [
                    sub.cancellationReason ||
                      'Flagged during automated proctoring.',
                  ];
            const videoUrl: string | null =
              sub.proctoringVideoUrl || proctoring.proctoringVideoUrl || null;
            const interruptions: any[] = Array.isArray(proctoring.interruptions)
              ? proctoring.interruptions
              : [];

            return (
              <View
                key={sub.id || sub.studentId || i}
                style={[
                  reportUi.flagCard,
                  {
                    backgroundColor: colors.background,
                    borderColor: isCancelled ? '#c0392b' : '#d35400',
                  },
                ]}
              >
                <View style={reportUi.flagHeader}>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[reportUi.rowTitle, { color: colors.textDarker }]}
                    >
                      {sub.studentName || sub.studentId || 'Unknown student'}
                    </Text>
                    <Text style={[reportUi.rowSub, { color: colors.text }]}>
                      {sub.matricNumber || 'N/A'} · Score: {sub.score ?? 0}/
                      {totalMarks}
                    </Text>
                  </View>
                  <View
                    style={[
                      reportUi.statusPill,
                      {
                        backgroundColor: isCancelled
                          ? '#c0392b22'
                          : '#d3540022',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        reportUi.statusPillText,
                        { color: isCancelled ? '#c0392b' : '#d35400' },
                      ]}
                    >
                      {isCancelled ? 'CANCELLED' : 'FLAGGED'}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[reportUi.reasonHeading, { color: colors.textDarker }]}
                >
                  Why it was {isCancelled ? 'cancelled' : 'flagged'}:
                </Text>
                {reasons.map((reason, rIdx) => (
                  <Text
                    key={rIdx}
                    style={[reportUi.reasonItemText, { color: colors.text }]}
                  >
                    • {reason}
                  </Text>
                ))}

                <View style={reportUi.metricWrap}>
                  <Text style={[reportUi.metricChip, { color: colors.text }]}>
                    Strikes: {proctoring.totalStrikes || 0}
                  </Text>
                  <Text style={[reportUi.metricChip, { color: colors.text }]}>
                    Left app: {proctoring.tabSwitchCount || 0}
                  </Text>
                  <Text style={[reportUi.metricChip, { color: colors.text }]}>
                    Look-aways: {proctoring.lookAwayCount || 0}
                  </Text>
                  <Text style={[reportUi.metricChip, { color: colors.text }]}>
                    Extra faces: {proctoring.multipleFaceCount || 0}
                  </Text>
                  <Text style={[reportUi.metricChip, { color: colors.text }]}>
                    Mismatches: {proctoring.identityMismatches || 0}
                  </Text>
                  {interruptions.length > 0 && (
                    <Text style={[reportUi.metricChip, { color: colors.text }]}>
                      Interruptions: {interruptions.length}
                    </Text>
                  )}
                </View>

                {videoUrl ? (
                  <TouchableOpacity
                    style={[
                      reportUi.videoBtn,
                      { backgroundColor: colors.primary },
                    ]}
                    onPress={() =>
                      setActiveVideo({
                        url: videoUrl,
                        studentName: sub.studentName || 'Student',
                      })
                    }
                  >
                    <MaterialIcons name="videocam" size={18} color="#fff" />
                    <Text style={reportUi.videoBtnText}>
                      Watch Proctoring Video
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <Text style={[reportUi.noVideoText, { color: colors.text }]}>
                    No proctoring video attached for this submission.
                  </Text>
                )}
              </View>
            );
          })
        ) : (
          <Text style={[reportUi.emptyText, { color: colors.text }]}>
            No submissions were cancelled or flagged.
          </Text>
        )}

        <Text style={[reportUi.sectionTitle, { color: colors.textDarker }]}>
          Students Who Missed ({absentees.length})
        </Text>
        {absentees.length ? (
          absentees.map((student: any, i: number) => (
            <View
              key={student.uid || student.matricNumber || i}
              style={[
                reportUi.rowCard,
                { backgroundColor: colors.background },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[reportUi.rowTitle, { color: colors.textDarker }]}>
                  {student.studentName || 'Unknown student'}
                </Text>
                <Text style={[reportUi.rowSub, { color: colors.text }]}>
                  {student.matricNumber || 'N/A'}
                </Text>
              </View>
              <Text
                style={[
                  reportUi.statusPillText,
                  { color: colors.criticalSeverity },
                ]}
              >
                MISSED
              </Text>
            </View>
          ))
        ) : (
          <Text style={[reportUi.emptyText, { color: colors.text }]}>
            Everyone enrolled submitted this test.
          </Text>
        )}

        <Text style={[reportUi.sectionTitle, { color: colors.textDarker }]}>
          All Submissions ({submissions.length})
        </Text>
        {submissions.length ? (
          submissions.map((sub: any, i: number) => {
            const isCancelled = !!sub.isCancelled || sub.status === 'cancelled';
            const isFlagged = !!sub.isFlagged;
            const passedItem = !isCancelled && Number(sub.score) >= totalMarks / 2;
            const badgeText = isCancelled
              ? 'CANCELLED'
              : isFlagged
                ? 'FLAGGED'
                : passedItem
                  ? 'PASSED'
                  : 'FAILED';
            const badgeColor = isCancelled
              ? '#c0392b'
              : isFlagged
                ? '#d35400'
                : passedItem
                  ? colors.success
                  : colors.criticalSeverity;
            return (
              <View
                key={sub.id || sub.studentId || i}
                style={[
                  reportUi.rowCard,
                  { backgroundColor: colors.background },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[reportUi.rowTitle, { color: colors.textDarker }]}
                  >
                    {sub.studentName || 'Unknown student'}
                  </Text>
                  <Text style={[reportUi.rowSub, { color: colors.text }]}>
                    {sub.matricNumber || 'N/A'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text
                    style={[reportUi.scoreBadge, { color: colors.textDarker }]}
                  >
                    {sub.score ?? 0}/{totalMarks}
                  </Text>
                  <Text style={[reportUi.statusPillText, { color: badgeColor }]}>
                    {badgeText}
                  </Text>
                </View>
              </View>
            );
          })
        ) : (
          <Text style={[reportUi.emptyText, { color: colors.text }]}>
            No submissions recorded yet.
          </Text>
        )}
      </ScrollView>

      <Modal
        visible={!!activeVideo}
        transparent={false}
        animationType="slide"
        onRequestClose={() => setActiveVideo(null)}
      >
        <SafeAreaView style={reportUi.videoModal}>
          <View style={reportUi.videoModalHeader}>
            <TouchableOpacity
              onPress={() => setActiveVideo(null)}
              hitSlop={10}
              accessibilityLabel="Close video"
            >
              <MaterialIcons name="close" size={24} color="#fff" />
            </TouchableOpacity>
            <Text style={reportUi.videoModalTitle} numberOfLines={1}>
              {activeVideo?.studentName} — Proctoring Video
            </Text>
            {activeVideo?.url ? (
              <TouchableOpacity
                onPress={() =>
                  downloadFile(
                    activeVideo.url,
                    `proctoring_${activeVideo.studentName.replace(/\s+/g, '_')}.mp4`,
                    'video/mp4',
                  )
                }
                hitSlop={10}
                accessibilityLabel="Download proctoring video"
              >
                <MaterialIcons name="file-download" size={22} color="#fff" />
              </TouchableOpacity>
            ) : (
              <View style={{ width: 22 }} />
            )}
          </View>
          {activeVideo?.url &&
            (Platform.OS === 'web' ? (
              React.createElement('video', {
                src: activeVideo.url,
                controls: true,
                autoPlay: true,
                style: { width: '100%', flex: 1, backgroundColor: '#000' },
              })
            ) : (
              <Video
                source={{ uri: activeVideo.url }}
                style={{ flex: 1, backgroundColor: '#000' }}
                controls
                resizeMode="contain"
              />
            ))}
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const reportUi = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  mutedText: { fontSize: 13, fontWeight: '600' },
  scrollContent: { paddingBottom: 40, paddingHorizontal: 14 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadBtn: { marginTop: 8, marginBottom: 14, borderRadius: 14, height: 48 },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: {
    width: '48%',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  kpiLabel: { fontSize: 12, opacity: 0.75, marginBottom: 4 },
  kpiValue: { fontSize: 20, fontWeight: '800' },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 18,
    marginBottom: 10,
  },
  rowCard: {
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
  rowTitle: { fontSize: 14, fontWeight: '700' },
  rowSub: { fontSize: 12, opacity: 0.75, marginTop: 2 },
  scoreBadge: { fontSize: 14, fontWeight: '800' },
  flagCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  flagHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4 },
  reasonHeading: { fontSize: 12.5, fontWeight: '700', marginTop: 10 },
  reasonItemText: { fontSize: 12.5, lineHeight: 18, marginTop: 3 },
  reasonListStudent: {
    width: '100%',
    marginTop: 6,
    marginBottom: 12,
    paddingHorizontal: 6,
  },
  metricWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  metricChip: {
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(128,128,128,0.12)',
  },
  videoBtn: {
    marginTop: 12,
    height: 40,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  videoBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  noVideoText: { fontSize: 11.5, opacity: 0.7, marginTop: 10 },
  emptyText: { fontSize: 13, opacity: 0.75, marginBottom: 6 },
  videoModal: { flex: 1, backgroundColor: '#000' },
  videoModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  videoModalTitle: {
    flex: 1,
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
});
// Nigerian 5-point scale bands on a percentage.
const gradeFor = (pct: number) =>
  pct >= 70
    ? 'A'
    : pct >= 60
      ? 'B'
      : pct >= 50
        ? 'C'
        : pct >= 45
          ? 'D'
          : pct >= 40
            ? 'E'
            : 'F';

/**
 * Lecturer gradebook: combines attendance % (present + approved exceptions
 * over lectures held) and test % (marks over all published tests' marks)
 * with lecturer-set weights, scaled to any total (e.g. 30 for CA).
 */
export const GradeAccelerator = ({ courseId }: { courseId: string }) => {
  const { colors } = useTheme();
  const [data, setData] = useState<any[]>([]);
  const [summary, setSummary] = useState<{
    studentCount: number;
    lecturesHeld: number;
    testsCount: number;
    totalTestMarks: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [attendanceWeight, setAttendanceWeight] = useState('40');
  const [testWeight, setTestWeight] = useState('60');
  const [scaleTo, setScaleTo] = useState('100');
  const [downloading, setDownloading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const hasAttendance = (summary?.lecturesHeld ?? 0) > 0;
  const hasTests = (summary?.totalTestMarks ?? 0) > 0;
  const attW = hasAttendance ? Math.max(0, Number(attendanceWeight) || 0) : 0;
  const testW = hasTests ? Math.max(0, Number(testWeight) || 0) : 0;
  const weightTotal = attW + testW;
  const weightsValid = weightTotal > 0 && Math.abs(weightTotal - 100) < 0.01;
  const scale = Math.max(1, Number(scaleTo) || 100);

  const rows = useMemo(() => {
    const computed = data.map(s => {
      const attendance = attendanceOverview(s, summary?.lecturesHeld ?? 0);
      // Normalise so a missing component doesn't cap the final score.
      const pct = weightTotal
        ? (attendance.percentage * attW + (s.testPct ?? 0) * testW) /
          weightTotal
        : 0;
      return {
        ...s,
        attendancePct: attendance.percentage,
        excusedCount: attendance.excusedCount,
        finalPct: Math.round(pct * 10) / 10,
        finalScaled: Math.round((pct / 100) * scale * 100) / 100,
        grade: gradeFor(pct),
      };
    });
    return computed.sort((a, b) => b.finalPct - a.finalPct);
  }, [data, summary?.lecturesHeld, attW, testW, weightTotal, scale]);

  const classAverage = rows.length
    ? Math.round(
        (rows.reduce((sum, r) => sum + r.finalPct, 0) / rows.length) * 10,
      ) / 10
    : 0;
  const passCount = rows.filter(r => r.finalPct >= 40).length;
  const gradeCounts = rows.reduce((acc: Record<string, number>, r) => {
    acc[r.grade] = (acc[r.grade] || 0) + 1;
    return acc;
  }, {});

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    const result: any = await fetchCourseGradebook(courseId);
    if (result.success) {
      setData(Array.isArray(result.data) ? result.data : []);
      setSummary(result.summary);
    } else {
      setLoadError(result.message || 'Could not load the gradebook.');
    }
    setLoading(false);
  }, [courseId]);
  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDownload = async () => {
    if (!weightsValid) {
      Toast.show({ type: 'error', text1: 'Weights must add up to 100%' });
      return;
    }
    setDownloading(true);
    const esc = (v: any) =>
      String(v ?? '').replace(
        /[&<>"]/g,
        c =>
          (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }) as any)[
            c
          ],
      );
    const tableRows = rows
      .map(
        (s, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${esc(s.studentName)}</td>
          <td>${esc(s.matricNumber)}</td>
          ${hasAttendance ? `<td>${s.attendancePct ?? 0}%</td>` : ''}
          ${hasTests ? `<td>${s.testPct ?? 0}%</td>` : ''}
          <td><strong>${s.finalScaled}</strong> / ${scale}</td>
          <td><strong>${s.grade}</strong></td>
        </tr>`,
      )
      .join('');
    const htmlContent = `
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; padding: 16px; color: #222; }
          h1 { margin-bottom: 4px; }
          p { margin: 4px 0; color: #555; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
          th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          th { background-color: #f4f4f4; }
        </style>
      </head>
      <body>
        <h1>Gradebook Report</h1>
        <p>Weights: ${hasAttendance ? `Attendance ${attW}%` : ''}${hasAttendance && hasTests ? ' · ' : ''}${hasTests ? `Tests ${testW}%` : ''} · Scaled to ${scale}</p>
        <p>Lectures held: ${summary?.lecturesHeld ?? 0} · Tests: ${summary?.testsCount ?? 0} (${summary?.totalTestMarks ?? 0} marks)</p>
        <p>Class average: ${classAverage}% · Passed (40%+): ${passCount}/${rows.length}</p>
        <table>
          <tr>
            <th>#</th><th>Name</th><th>Matric No</th>
            ${hasAttendance ? '<th>Attendance</th>' : ''}
            ${hasTests ? '<th>Tests</th>' : ''}
            <th>Score</th><th>Grade</th>
          </tr>
          ${tableRows}
        </table>
      </body>
    </html>`;
    try {
      const file = await (RNHTMLtoPDF as any).convert({
        html: htmlContent,
        fileName: `Gradebook_${courseId}`,
        directory: 'Documents',
      });
      if (file?.filePath) {
        await Share.share({
          url: `file://${file.filePath}`,
          title: 'Gradebook report',
        });
      }
    } catch (error) {
      console.error('Export Error:', error);
      Toast.show({ type: 'error', text1: 'Could not create the PDF' });
    } finally {
      setDownloading(false);
    }
  };

  const weightInput = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    hint: string,
  ) => (
    <View style={gradeUi.weightBox}>
      <Text style={[gradeUi.weightLabel, { color: colors.text }]}>{label}</Text>
      <View
        style={[
          gradeUi.weightField,
          { borderColor: colors.border, backgroundColor: colors.background },
        ]}
      >
        <TextInput
          value={value}
          onChangeText={v => onChange(v.replace(/[^0-9.]/g, ''))}
          keyboardType="numeric"
          style={[gradeUi.weightInput, { color: colors.textDarker }]}
          maxLength={5}
        />
        <Text style={[gradeUi.weightSuffix, { color: colors.text }]}>
          {hint}
        </Text>
      </View>
    </View>
  );

  const header = (
    <View>
      <View
        style={[gradeUi.card, { backgroundColor: colors.backgroundSecondary }]}
      >
        <Text style={[gradeUi.cardTitle, { color: colors.textDarker }]}>
          Weighting
        </Text>
        <View style={gradeUi.weightRow}>
          {hasAttendance &&
            weightInput(
              'Attendance',
              attendanceWeight,
              setAttendanceWeight,
              '%',
            )}
          {hasTests && weightInput('Tests', testWeight, setTestWeight, '%')}
          {weightInput('Score out of', scaleTo, setScaleTo, 'pts')}
        </View>
        {!weightsValid && (hasAttendance || hasTests) && (
          <Text style={[gradeUi.warning, { color: colors.primary }]}>
            Weights add up to {weightTotal}%. Make them total 100%.
          </Text>
        )}
        <Text style={[gradeUi.meta, { color: colors.text }]}>
          {summary?.lecturesHeld ?? 0} lectures held ·{' '}
          {summary?.testsCount ?? 0} published{' '}
          {summary?.testsCount === 1 ? 'test' : 'tests'} (
          {summary?.totalTestMarks ?? 0} marks)
        </Text>
      </View>

      {rows.length > 0 && (
        <View style={gradeUi.statRow}>
          {[
            { label: 'Class average', value: `${classAverage}%` },
            { label: 'Passed (40%+)', value: `${passCount}/${rows.length}` },
            { label: 'A grades', value: String(gradeCounts.A || 0) },
          ].map(stat => (
            <View
              key={stat.label}
              style={[
                gradeUi.statTile,
                { backgroundColor: colors.backgroundSecondary },
              ]}
            >
              <Text style={[gradeUi.statValue, { color: colors.textDarker }]}>
                {stat.value}
              </Text>
              <Text style={[gradeUi.statLabel, { color: colors.text }]}>
                {stat.label}
              </Text>
            </View>
          ))}
        </View>
      )}

      {(hasAttendance || hasTests) && rows.length > 0 && (
        <CustomButton
          title={downloading ? 'Preparing PDF…' : 'Download report'}
          onPress={handleDownload}
          disabled={downloading || !weightsValid}
          isLoading={downloading}
          iconName="file-download"
          style={gradeUi.downloadBtn}
        />
      )}
    </View>
  );

  return (
    <View
      style={[
        CourseActionStyles.container,
        { backgroundColor: colors.background },
      ]}
    >
      <PageHeader title="Grade Accelerator" />
      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.primary}
          style={{ marginTop: 40 }}
        />
      ) : loadError ? (
        <EmptyState
          iconName="cloud-off"
          title="Couldn't load grades"
          subtitle={loadError}
          buttonText="Try again"
          buttonIcon="refresh"
          onPress={loadData}
        />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={item => item._id}
          ListHeaderComponent={header}
          contentContainerStyle={gradeUi.list}
          refreshing={loading}
          onRefresh={loadData}
          ListEmptyComponent={
            <EmptyState
              iconName="assessment"
              title="No students yet"
              subtitle="Grades appear once students enroll, attend lectures and take tests."
              buttonText="Refresh"
              onPress={loadData}
            />
          }
          renderItem={({ item, index }) => {
            const expanded = expandedId === item._id;
            const gradeColor =
              item.finalPct >= 50
                ? colors.success
                : item.finalPct >= 40
                  ? colors.pendingDelivery
                  : colors.primary;
            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setExpandedId(expanded ? null : item._id)}
                style={[
                  gradeUi.rowCard,
                  { backgroundColor: colors.backgroundSecondary },
                ]}
              >
                <View style={gradeUi.rowTop}>
                  <Text style={[gradeUi.rank, { color: colors.text }]}>
                    {index + 1}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={[gradeUi.name, { color: colors.textDarker }]}
                      numberOfLines={1}
                    >
                      {item.studentName}
                    </Text>
                    <Text style={[gradeUi.matric, { color: colors.text }]}>
                      {item.matricNumber}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[gradeUi.score, { color: colors.textDarker }]}>
                      {item.finalScaled}
                      <Text style={[gradeUi.scoreOf, { color: colors.text }]}>
                        {' '}
                        / {scale}
                      </Text>
                    </Text>
                  </View>
                  <View
                    style={[
                      gradeUi.gradePill,
                      { backgroundColor: gradeColor + '1F' },
                    ]}
                  >
                    <Text style={[gradeUi.gradeText, { color: gradeColor }]}>
                      {item.grade}
                    </Text>
                  </View>
                </View>
                {expanded && (
                  <View
                    style={[
                      gradeUi.breakdown,
                      { borderTopColor: colors.border + '66' },
                    ]}
                  >
                    {hasAttendance && (
                      <Text
                        style={[gradeUi.breakdownText, { color: colors.text }]}
                      >
                        Attendance: {item.attendancePct ?? 0}% (
                        {item.presentCount} present
                        {item.excusedCount
                          ? `, ${item.excusedCount} excused`
                          : ''}{' '}
                        of {summary?.lecturesHeld ?? 0})
                      </Text>
                    )}
                    {hasTests && (
                      <Text
                        style={[gradeUi.breakdownText, { color: colors.text }]}
                      >
                        Tests: {item.testPct ?? 0}% ({item.testScore} of{' '}
                        {summary?.totalTestMarks} marks, {item.testsTaken}/
                        {summary?.testsCount} taken)
                      </Text>
                    )}
                    {item.flaggedTests > 0 && (
                      <Text
                        style={[
                          gradeUi.breakdownText,
                          { color: colors.primary },
                        ]}
                      >
                        {item.flaggedTests} flagged test{' '}
                        {item.flaggedTests === 1 ? 'submission' : 'submissions'}{' '}
                        to review
                      </Text>
                    )}
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
};
const gradeUi = StyleSheet.create({
  list: { paddingHorizontal: 15, paddingBottom: 40 },
  card: { borderRadius: 18, padding: 14, marginBottom: 12 },
  cardTitle: { fontSize: 15, fontWeight: '800', marginBottom: 10 },
  weightRow: { flexDirection: 'row', gap: 10 },
  weightBox: { flex: 1 },
  weightLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    opacity: 0.8,
  },
  weightField: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 44,
  },
  weightInput: { flex: 1, fontSize: 16, fontWeight: '800', padding: 0 },
  weightSuffix: { fontSize: 12, fontWeight: '700', opacity: 0.7 },
  warning: { fontSize: 12.5, fontWeight: '700', marginTop: 10 },
  meta: { fontSize: 12, marginTop: 10, opacity: 0.75 },
  statRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  statTile: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 11, marginTop: 2, opacity: 0.75 },
  downloadBtn: { marginBottom: 14, height: 46, borderRadius: 23 },
  rowCard: { borderRadius: 16, padding: 12, marginBottom: 8 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rank: {
    width: 22,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    opacity: 0.6,
  },
  name: { fontSize: 14.5, fontWeight: '700' },
  matric: { fontSize: 12, marginTop: 2, opacity: 0.7 },
  score: { fontSize: 16, fontWeight: '800' },
  scoreOf: { fontSize: 11.5, fontWeight: '600' },
  gradePill: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradeText: { fontSize: 15, fontWeight: '900' },
  breakdown: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  breakdownText: { fontSize: 12.5, lineHeight: 18 },
});
export const CourseActionStyles = StyleSheet.create({
  safeArea: { flex: 1 },
  body: { flex: 1 },
  listPadding: { paddingHorizontal: 20, paddingBottom: 30 },
  sectionSubtitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 1,
    marginTop: 20,
    marginBottom: 15,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    marginBottom: 10,
    borderBottomWidth: 0.8,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 0.8,
    borderColor: 'rgba(0,0,0,0.04)',
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  numberCircle: {
    minWidth: 38,
    height: 26,
    paddingHorizontal: 8,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    backgroundColor: `${PRIMARY_COLOR}14`,
  },
  numberText: { fontSize: 12, fontWeight: '700' },
  topicText: { fontSize: 14, flex: 1 },
  topicText2: {
    fontSize: 16,
    fontWeight: '600',
    color: PRIMARY_COLOR,
    marginBottom: 4,
  },
  rowButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  downloadCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  assignmentCard: {
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
  },
  accordionContent: {
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 12,
    textTransform: 'uppercase',
  },
  detailValue: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 3,
  },
  accordionActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 16,
  },
  downloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  downloadButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  deleteButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  attachmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  attachmentName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  assignmentName: { fontSize: 14, fontWeight: '700' },
  dueDate: {
    fontSize: 14,
    marginTop: 5,
    fontWeight: '500',
  },

  statusTag: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  addButton: {
    paddingHorizontal: 8,
    height: 40,
    width: 'auto',
  },
  addBtnText: { fontSize: 14, fontWeight: 'bold' },
  addBtnText3: {
    marginLeft: 4,
    fontSize: 14,
  },
  addBtnText2: {
    marginLeft: 4,
    fontWeight: '700',
    fontSize: 14,
  },
  addContentBtn: {
    paddingHorizontal: 8,
    height: 40,
    width: 'auto',
  },
  addContentText: {
    fontWeight: '700',
    marginLeft: 8,
    fontSize: 14,
  },
  iconBtn: { padding: 8 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlayEnd: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  webPickerTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 18,
  },
  webPickerDoneButton: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  webPickerDoneText: {
    fontSize: 15,
    fontWeight: '700',
  },
  centeredView: {
    width: '90%',
  },
  editModalContent: {
    borderRadius: 20,
    padding: 24,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalText: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 15,
    fontSize: 14,
    marginBottom: 15,
  },
  modalActions: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
  },
  cancelBtn: {
    height: 50,
    paddingHorizontal: 15,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    paddingHorizontal: 15,
    width: 'auto',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  deleteModalContent: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center', // Center everything for a delete prompt
  },
  warningIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#fff1f1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
  },
  deleteConfirmBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: PRIMARY_COLOR, // Bold red for danger
  },
  /* ===== Test Build Styles ===== */
  testBuildHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: PRIMARY_COLOR_TINT,
  },
  cancelPress: {
    position: 'absolute',
    left: 12,
    padding: 8,
    zIndex: 1,
  },
  buildTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  testBuildScroll: {
    flex: 1,
  },
  testBuildContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  testBuildFormGroup: {
    marginBottom: 18,
  },
  testBuildTitleInput: {
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderWidth: 1,
    borderColor: PRIMARY_COLOR_TINT,
    borderRadius: 15,
    fontSize: 16,
  },
  testBuildDeadlineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
    marginBottom: 16,
  },
  testBuildMetricBox: {
    flex: 1,
    minWidth: 0,
    padding: 12,
    borderWidth: 1,
    borderColor: PRIMARY_COLOR_TINT,
    borderRadius: 14,
  },
  testBuildMetricInput: {
    width: '100%',
    minHeight: 40,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: PRIMARY_COLOR_TINT,
    borderRadius: 10,
    fontSize: 14,
  },
  testBuildDeadlineBox: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: PRIMARY_COLOR_TINT,
    borderRadius: 14,
  },
  testBuildDeadlineInner: {
    flex: 1,
    minWidth: 0,
  },
  testBuildDeadlineLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  testBuildDeadlineInput: {
    minWidth: 0,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: PRIMARY_COLOR_TINT,
    borderRadius: 8,
    fontSize: 14,
  },
  testBuildDeadlineValue: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  testBuildSectionLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  testBuildActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingTop: 8,
  },
  testBuildAddQuestionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 50,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    backgroundColor: 'transparent',
  },
  testBuildAddQuestionText: {
    fontSize: 14,
    fontWeight: '700',
    color: PRIMARY_COLOR,
  },
  testBuildPublishBtn: {
    height: 50,
    width: 'auto',
    flexShrink: 0,
    paddingHorizontal: 18,
    borderRadius: 25,
    backgroundColor: PRIMARY_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  completedTopicText: {
    color: PRIMARY_COLOR,
  },
  overdueCard: {
    borderColor: '#ffccd2',
    backgroundColor: '#fffdfd',
  },
  sheetGrabber: {
    width: 44,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 14,
    backgroundColor: PRIMARY_COLOR_TINT,
  },
  assignmentModalContent: {
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 25,
    paddingTop: 14,
    width: '100%',
    position: 'absolute',
    bottom: 0,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 16,
  },
  dateSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
  },
  dateText: {
    marginRight: 5,
    fontSize: 14,
    fontWeight: '500',
  },
  dateText2: {
    fontSize: 11,
  },
  filePickerBtn: {
    padding: 15,
    borderWidth: 1,
    borderRadius: 12,
    marginBottom: 25,
    alignItems: 'center',
  },
  filePickerText: {
    marginTop: 4,
    fontSize: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 20,
  },
  methodBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  methodText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  searchBarWrapper: {
    padding: 10,
  },
  searchBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    paddingHorizontal: 10,
    height: 50,
    borderWidth: 0.8,
  },
  searchIcon: {
    marginRight: 7,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  manageCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
    borderBottomWidth: 0.8,
  },
  studentName: {
    fontSize: 14,
    fontWeight: '700',
  },
  reasonBody: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 15,
  },
  actionRow2: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  approveBtn: {
    width: 'auto',
    paddingHorizontal: 15,
  },
  rejectBtn: {
    width: 'auto',
    paddingHorizontal: 15,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  finalStatusText: {
    fontSize: 14,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  matricText: {
    fontSize: 12,
    fontWeight: '500',
  },
  categoryLabel: {
    marginBottom: 10,
    fontSize: 12,
    fontWeight: 'bold',
  },
  finalStatusContainer: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerWrapper: {
    marginBottom: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  tierInfoCard: {
    flex: 1,
  },
  usageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 5,
  },
  tierLabel: {
    fontSize: 18,
    fontWeight: '800',
  },
  usageText: {
    fontSize: 14,
    marginLeft: 10,
  },
  resetText: {
    fontSize: 12,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 12,
  },
  addBtn2: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 12,
    borderWidth: 1,
  },
  exceptionCard: {
    padding: 16,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 0.8,
    borderColor: 'rgba(0,0,0,0.04)',
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  courseIdText: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  reasonText: {
    fontSize: 13,
    marginVertical: 4,
    lineHeight: 18,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    marginLeft: 10,
    backgroundColor: '#FDEBDF',
  },
  statusLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  exceptionModalContent: {
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 24,
    paddingTop: 14,
    width: '100%',
    position: 'absolute',
    bottom: 0,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 16,
  },
  selectedExceptionLecture: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: 1,
    borderRadius: 14,
    marginBottom: 20,
  },
  selectedExceptionIcon: {
    marginRight: 2,
  },
  selectedExceptionDetails: {
    flex: 1,
  },
  selectedExceptionTopic: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  selectedExceptionDate: {
    fontSize: 12,
  },
  myExceptionsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  myExceptionsButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 14,
    marginBottom: 20,
    textAlign: 'center',
    lineHeight: 20,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  catBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 0.8,
  },
  catBtnActive: {
    backgroundColor: PRIMARY_COLOR,
    borderColor: PRIMARY_COLOR,
  },
  catBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  textArea: {
    borderRadius: 12,
    padding: 12,
    height: 100,
    textAlignVertical: 'top',
    borderWidth: 0.8,
    marginBottom: 15,
  },
  costWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    marginBottom: 20,
    borderLeftWidth: 1,
  },
  costText: {
    fontSize: 12,
    marginLeft: 8,
    fontWeight: '600',
    lineHeight: 18,
  },
  pickerContainer: {
    marginBottom: 20,
    overflow: 'hidden',
    justifyContent: 'center',
    padding: 3,
    borderWidth: 0.8,
    borderRadius: 10,
  },
  emptyLectureMessage: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: -12,
    marginBottom: 20,
  },
  pickerContainer2: {
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 15,
    maxHeight: '70%',
  },
  dateTimeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  repeatCounter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  repeatValue: {
    fontSize: 14,
    marginHorizontal: 10,
  },
  dateTimeBox: {
    alignItems: 'center',
    padding: 15,
    borderRadius: 14,
    borderWidth: 1,
  },
  microLabel: {
    fontSize: 12,
    marginVertical: 6,
  },
  labelTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  dateTimeText: {
    fontSize: 12,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 15,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    justifyContent: 'space-between',
    marginBottom: 15,
    borderWidth: 0.8,
    borderRadius: 15,
    paddingRight: 5,
  },
  textInput: {
    padding: 10,
    flex: 1,
    fontSize: 14,
  },
  textInput2: {
    padding: 10,
    width: '100%',
    fontSize: 14,
    height: 70,
  },
  textInputText: {
    fontSize: 14,
  },
  typeToggleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  typeOption: {
    padding: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  typeOptionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  pickerTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 20,
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderBottomWidth: 0.8,
    borderBottomColor: PRIMARY_COLOR_TINT,
  },
  pickerItemText: {
    fontSize: 14,
    flex: 1,
  },
  submitButton: {
    marginVertical: 20,
  },
  submitText: {
    fontSize: 14,
    fontWeight: '800',
  },
  alertOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBox: {
    borderRadius: 25,
    padding: 30,
    alignItems: 'center',
    width: '80%',
  },
  alertTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginVertical: 15,
  },
  rowDiv: { flexDirection: 'row', marginTop: 15, gap: 10 },
  classLink: {
    padding: 10,
    borderWidth: 1,
    borderRadius: 10,
    width: '100%',
  },
  alertText: {
    fontSize: 14,
    marginBottom: 20,
  },
  alertButton: {
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertButtonText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  emptyText: {
    textAlign: 'center',
    color: '#2222',
    marginVertical: 20,
  },
  labelMain: {
    fontSize: 18,
    fontWeight: '700',
    alignSelf: 'center',
    paddingVertical: 20,
  },
  successOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  successBox: {
    borderRadius: 25,
    padding: 30,
    alignItems: 'center',
    elevation: 20,
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginVertical: 15,
  },
  successText: {
    fontSize: 14,
    marginBottom: 15,
  },
  linkSubtitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  linkText: {
    flex: 1,
    fontSize: 14,
    marginRight: 10,
  },
  doneButton: {
    paddingHorizontal: 15,
  },
  doneButtonText: {
    fontSize: 14,
  },
  container: { flex: 1, paddingHorizontal: 15 },
  formHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  draftText: { color: '#2D5A5A', fontWeight: 'bold' },
  questionCard: {
    marginBottom: 15,
    padding: 15,
    borderWidth: 1,
    borderColor: PRIMARY_COLOR_TINT,
    borderRadius: 14,
  },
  qNumber: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  qInput: {
    minHeight: 76,
    padding: 12,
    borderWidth: 1,
    borderColor: PRIMARY_COLOR_TINT,
    borderRadius: 10,
    fontSize: 14,
    marginBottom: 15,
    textAlignVertical: 'top',
  },
  optionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: PRIMARY_COLOR_TINT,
    marginRight: 10,
  },
  radioActive: { backgroundColor: PRIMARY_COLOR },
  optInput: {
    flex: 1,
    borderWidth: 0.8,
    borderColor: PRIMARY_COLOR_TINT,
    padding: 10,
    fontSize: 14,
  },
  publishBtn: {
    backgroundColor: '#2D5A5A',
    padding: 18,
    borderRadius: 15,
    marginTop: 25,
    alignItems: 'center',
  },
  publishBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  createCard: {
    paddingHorizontal: 8,
    height: 40,
    width: 'auto',
  },
  createCardText: {
    marginLeft: 5,
    fontSize: 14,
    fontWeight: 'bold',
  },
  pastTestCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 0.8,
    borderColor: 'rgba(0,0,0,0.04)',
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  testTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  testMeta: { fontSize: 12, color: PRIMARY_COLOR_TINT, fontWeight: '500' },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    marginBottom: 15,
  },
  settingItem: {
    flex: 1,
  },
  microLabel2: {
    fontSize: 14,
    marginBottom: 8,
  },
  settingInput: {
    fontSize: 14,
    fontWeight: '700',
    borderWidth: 0.8,
    borderColor: PRIMARY_COLOR_TINT,
  },
  publishHeaderBtn: {
    paddingHorizontal: 15,
    marginTop: 20,
  },
  publishHeaderText: {
    fontSize: 14,
    fontWeight: '600',
  },
  // Style for the "disabled" state if the form is incomplete or loading
  disabledBtn: {
    opacity: 0.7,
  },
  disabledBtnText: {
    color: '#999',
  },
  modalBody: {
    padding: 16,
  },
  settingsCard: {
    marginBottom: 15,
  },
  qHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  pointsInput: {
    borderRadius: 4,
    padding: 10,
    width: 40,
    textAlign: 'center',
    borderColor: PRIMARY_COLOR_TINT,
    borderWidth: 0.8,
  },
  pointsLabel: {
    fontSize: 14,
    marginLeft: 4,
    fontWeight: '600',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  testSideBySide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addOptionBtn: {
    marginTop: 15,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addOptionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  shortAnswerPreview: {
    marginBottom: 15,
  },
  previewLabel: {
    fontSize: 14,
    marginBottom: 8,
    fontWeight: '700',
  },
  correctAnswerInput: {
    borderWidth: 0.8,
    borderColor: PRIMARY_COLOR_TINT,
    padding: 10,
    fontSize: 14,
  },
  typeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  typeBtn: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 13,
    borderWidth: 0.8,
    borderColor: PRIMARY_COLOR_TINT,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  typeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  activeTypeText: {
    color: '#fff', // Highlight the text of the active one
  },
  datePickerTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 4,
  },
  cameraMiniPreview: {
    width: 80,
    height: 110,
    backgroundColor: '#000',
    borderRadius: 8,
    overflow: 'hidden',
  },
  camLabel: {
    color: 'red',
    fontSize: 10,
    position: 'absolute',
    bottom: 5,
    left: 5,
    fontWeight: 'bold',
  },
  resultCard: {
    width: '95%',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
  },
  scoreCircle: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: 20,
  },
  scoreBig: { fontSize: 40, fontWeight: 'bold' },
  scoreSmall: { fontSize: 20, fontWeight: 'bold' },
  adviceText: {
    marginBottom: 20,
    fontSize: 14,
    fontWeight: '700',
    width: '100%',
  },
  submitBtn: {
    paddingHorizontal: 15,
    width: 'auto',
  },
  submitBtnText: { fontSize: 14, fontWeight: 'bold' },
  //
  modalContainer: {
    width: '90%',
    borderRadius: 20,
    padding: 20,
    elevation: 5,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  scrollContent: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  centerIcon: {
    marginBottom: 15,
  },
  instructionBox: {
    width: '100%',
    marginBottom: 20,
  },
  insText: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 10,
  },
  startBtn: {
    paddingHorizontal: 15,
  },
  startBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  startBtnText2: {
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  boldText: {
    fontWeight: 'bold',
  },
  //
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
  },
  timer: {
    fontSize: 14,
    fontWeight: '700',
    flexDirection: 'row',
    alignItems: 'center',
  },
  timerUrgent: {
    color: PRIMARY_COLOR,
  },
  progress: {
    fontSize: 14,
    fontWeight: '600',
  },
  qText: {
    fontSize: 14,
    fontWeight: '700',
  },
  optionsContainer: {
    gap: 12,
  },
  optionButton: {
    borderWidth: 0.8,
    width: '100%',
    borderRadius: 8,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedOption: {
    borderColor: PRIMARY_COLOR,
    backgroundColor: PRIMARY_COLOR,
    borderWidth: 2,
  },
  optionText: {
    fontSize: 14,
  },
  selectedOptionText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  scoreTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 9,
    width: '100%',
  },
  fullCamera: {
    flex: 1,
    width: '100%',
  },
  miniCamera: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    width: 100,
    height: 130,
    borderRadius: 15,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: PRIMARY_COLOR_TINT,
    zIndex: 999,
  },
  centered: {
    flex: 1,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredSecondary: {
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
  },
  emptyDivContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyDivContainerText: {
    color: PRIMARY_COLOR_TINT,
    marginTop: 10,
    textAlign: 'center',
    fontSize: 16,
  },
  lectureCard: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
    borderLeftWidth: 2,
  },
  lectureCard2: {
    borderRadius: 12,
    padding: 15,
    marginBottom: 20,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
    borderLeftWidth: 2,
    flexDirection: 'row',
  },
  lectureTimeColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 15,
  },
  timeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  timeTextSmall: {
    fontSize: 11,
    color: '#999',
  },
  lectureInfoColumn: {
    flex: 1,
  },
  locationText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  sectionHeader: {
    paddingVertical: 10,
    paddingHorizontal: 15,
  },
  sectionHeaderText: {
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  fab: {
    position: 'absolute',
    bottom: 40,
    right: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 13,
    zIndex: 100,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOpacity: 0.3,
  },
  fabText: {
    marginRight: 3,
    fontSize: 14,
  },
  ongoingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 15,
    alignSelf: 'flex-end',
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  ongoingText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  //Start
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#2C3E50',
    flex: 1,
    marginRight: 10,
  },
  downloadBtn: {
    paddingHorizontal: 8,
    height: 40,
  },
  downloadText: {
    marginLeft: 5,
    fontSize: 14,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  card: {
    width: (width - 48) / 2,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 5,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 14,
    marginBottom: 10,
  },
  cardValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  sectionTitle2: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 16,
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  sectionText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#2222',
  },
  scoreText: {
    fontSize: 14,
    fontWeight: '700',
  },
  //
  miniCalculator: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    width: 160,
    padding: 10,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: PRIMARY_COLOR,
    zIndex: 900,
    elevation: 5,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  },
  miniCalculatorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
    alignItems: 'center',
  },
  miniCalculatorHeaderText: {
    fontSize: 14,
    fontWeight: '700',
  },
  miniCalcDisplay: {
    borderRadius: 5,
    padding: 5,
    marginBottom: 8,
    alignItems: 'flex-end',
  },
  miniCalcDisplayExpressionText: {
    fontSize: 10,
  },
  miniCalcDisplayResultsText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  miniBtnText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  miniButton: {
    flex: 1,
    height: 30,
    margin: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
  },
  downloadTestBtn: {
    paddingHorizontal: 16,
    width: 'auto',
  },
  downloadBtnText: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 4,
  },
  sideBySideCenteredRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sideBySideCenteredRowSB: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  cheatCount: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  testHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 18,
    marginTop: 6,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(245,75,2,0.16)',
    elevation: 3,
  },
  testTimerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(245,75,2,0.10)',
  },
  testTimerChipUrgent: { backgroundColor: PRIMARY_COLOR },
  testTimer: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontVariant: ['tabular-nums'],
  },
  testGracePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(245,75,2,0.08)',
  },
  testGracePillDanger: { backgroundColor: 'rgba(229,57,53,0.14)' },
  testGraceText: { fontSize: 12, fontWeight: '800' },
  testCalcBtn: {
    marginLeft: 'auto',
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(245,75,2,0.10)',
  },
  testProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  testProgress: { fontSize: 13, fontWeight: '700' },
  testAnsweredText: { fontSize: 12, fontWeight: '800' },
  testProgressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 12,
  },
  testProgressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: PRIMARY_COLOR,
  },
  testNavigator: { gap: 8, paddingBottom: 14, paddingRight: 8, paddingTop: 2 },
  testNavDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testNavDotAnswered: {
    backgroundColor: PRIMARY_COLOR,
    borderColor: PRIMARY_COLOR,
  },
  testNavDotCurrent: { borderColor: PRIMARY_COLOR, borderWidth: 2.5 },
  testNavDotText: { fontSize: 13, fontWeight: '800' },
  testBodyScroll: { paddingBottom: 180 },
  testQuestionCard: {
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    elevation: 3,
  },
  testQMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  testQBadge: {
    backgroundColor: PRIMARY_COLOR,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  testQBadgeText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  testQType: { flex: 1, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  testQPoints: { fontSize: 11, fontWeight: '700', opacity: 0.7 },
  testQText: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 25,
    marginBottom: 18,
  },
  testOptions: { gap: 12 },
  testOptionBtn: {
    borderWidth: 1.5,
    width: '100%',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 14,
    gap: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: 'rgba(120,120,120,0.28)',
  },
  testOptionSelected: {
    borderColor: PRIMARY_COLOR,
    backgroundColor: 'rgba(245,75,2,0.10)',
    borderWidth: 2,
  },
  testOptionLetter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(120,120,120,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  testOptionLetterSelected: {
    backgroundColor: PRIMARY_COLOR,
    borderColor: PRIMARY_COLOR,
  },
  testOptionLetterText: { fontSize: 13, fontWeight: '800' },
  testOptionText: { fontSize: 15, lineHeight: 22, flex: 1 },
  testOptionTextSelected: { fontWeight: '700' },
  testAnswerInput: {
    minHeight: 130,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 14,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  testSymbolBar: {
    marginTop: 10,
    borderRadius: 14,
    borderTopWidth: 0,
  },
  testNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  testNavSecondary: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  testNavSecondaryText: { fontSize: 15, fontWeight: '700' },
  testNavBtn: {
    paddingHorizontal: 15,
    width: 'auto',
    flex: 1,
    borderRadius: 14,
  },
  testModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10,6,3,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  testModalCard: {
    width: '92%',
    maxHeight: '88%',
    borderRadius: 24,
    padding: 24,
    elevation: 10,
  },
  testModalScroll: { alignItems: 'center', paddingBottom: 6 },
  testModalIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: PRIMARY_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    elevation: 5,
  },
  testModalTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 12,
    textAlign: 'center',
  },
  testModalSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
    opacity: 0.8,
  },
  testSummaryRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginBottom: 16,
  },
  testSummaryChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(245,75,2,0.08)',
  },
  testSummaryValue: { fontSize: 17, fontWeight: '800', color: PRIMARY_COLOR },
  testSummaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 2,
    opacity: 0.75,
  },
  testInstructionBox: {
    width: '100%',
    marginBottom: 18,
    borderRadius: 16,
    padding: 14,
    backgroundColor: 'rgba(245,75,2,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(245,75,2,0.16)',
  },
  testInsBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
    width: '100%',
  },
  testInsBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: PRIMARY_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 1,
  },
  testInsText: { flex: 1, fontSize: 14, lineHeight: 22 },
  testStartBtn: { paddingHorizontal: 15, borderRadius: 14 },
  testFullWidthBtn: { width: '100%', paddingHorizontal: 15, borderRadius: 14 },
  testStatusCard: {
    width: '82%',
    borderRadius: 24,
    paddingVertical: 30,
    paddingHorizontal: 22,
    alignItems: 'center',
    elevation: 10,
    gap: 10,
  },
  testWindowNotice: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 10,
  },
  testStatusTitle: {
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 6,
  },
  testStatusText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    opacity: 0.8,
  },
  testResultCard: {
    width: '95%',
    borderRadius: 24,
    padding: 26,
    alignItems: 'center',
    elevation: 8,
  },
  testSuccessIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#4CAF50',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    elevation: 4,
  },
  testBlockedIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: PRIMARY_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    elevation: 4,
  },
  testWarnIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F9A825',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    elevation: 4,
  },
  testAttemptPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: 'rgba(245,75,2,0.10)',
    marginBottom: 16,
  },
  testAttemptText: { fontSize: 12, fontWeight: '800', color: PRIMARY_COLOR },
  testLinkBtn: { paddingVertical: 12, marginTop: 4 },
  testDndBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 8,
    paddingVertical: 4,
  },
  testLinkText: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  testScoreCircle: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginVertical: 16,
    paddingHorizontal: 26,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(245,75,2,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(245,75,2,0.2)',
  },
  testScoreBig: { fontSize: 44, fontWeight: '800' },
  testScoreSmall: { fontSize: 20, fontWeight: '700', opacity: 0.75 },
  testResultStats: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  testStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(120,120,120,0.12)',
  },
  testStatText: { fontSize: 12, fontWeight: '800' },
  testScoreTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
    width: '100%',
    textAlign: 'center',
  },
  testAdviceText: {
    marginBottom: 20,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '500',
    width: '100%',
    textAlign: 'center',
  },
  testResultBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 10,
  },
  testResultBtn: {
    flex: 1,
    width: 'auto',
    paddingHorizontal: 10,
    borderRadius: 14,
  },
  testLivenessContainer: {
    flex: 1,
    backgroundColor: '#000',
    paddingTop: 40,
    paddingHorizontal: 16,
    paddingBottom: 16,
    alignItems: 'center',
  },
  testLivenessTitle: { color: '#fff', fontSize: 20, fontWeight: '800' },
  testLivenessSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 14,
    textAlign: 'center',
  },
  testLivenessCamera: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    borderRadius: 24,
  },
  testMiniCamera: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    width: 104,
    height: 138,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#fff',
    zIndex: 999,
    elevation: 8,
    backgroundColor: '#000',
  },
  testCameraLive: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  testCameraLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E53935',
  },
  testCameraLiveText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  btnContainer: {
    flexDirection: 'row',
  },
  editModalPicker: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  topPerformersdiv: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },
  topPerformersdivText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  emptyTopPerformersdivText: {
    textAlign: 'center',
    marginVertical: 20,
    fontSize: 14,
  },
  classActionBtns: {
    width: 'auto',
    paddingHorizontal: 15,
  },
  classActionBtnText: { fontSize: 14, fontWeight: 'bold', marginRight: 4 },
  text: { fontSize: 14, fontWeight: 'bold', marginRight: 15 },
  mainIcon: { marginVertical: 20, alignSelf: 'center' },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  primaryButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
    marginLeft: 6,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 10,
    marginBottom: 16,
  },
  listContent: {
    gap: 10,
  },
  materialCard: {
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
    marginHorizontal: 12,
  },
  materialTitle: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 12,
    color: '#888',
    marginRight: 6,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteIconButton: {
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  modalContent: {
    width: '90%',
    maxWidth: 380,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
  modalHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  modalSubText: {
    fontSize: 13,
    marginBottom: 16,
  },
  titleInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 14,
    marginBottom: 14,
    borderColor: PRIMARY_COLOR_TINT,
  },
  filePreviewBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.03)',
    padding: 10,
    borderRadius: 8,
    marginBottom: 20,
  },
  filePreviewText: {
    fontSize: 13,
    marginLeft: 6,
    flex: 1,
  },
  modalButtonRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBtn: {
    height: 50,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 15,
  },
  deleteIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  /* ===== Upgraded Modal Styles ===== */
  upgradedModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  upgradedModalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingTop: 16,
    width: '100%',
    position: 'absolute',
    bottom: 0,
    maxHeight: '92%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 24,
  },
  upgradedSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.06)',
  },
  upgradedSheetTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  upgradedSheetSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  upgradedLabel: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
  },
  upgradedInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 14,
    marginBottom: 16,
  },
  upgradedInputFocused: {
    borderColor: PRIMARY_COLOR,
    borderWidth: 1.5,
  },
  upgradedSectionCard: {
    borderRadius: 16,
    padding: 18,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.04)',
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  upgradedSectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 14,
  },
  upgradedPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 54,
    borderRadius: 14,
    backgroundColor: PRIMARY_COLOR,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  upgradedPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  upgradedSecondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 54,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: PRIMARY_COLOR,
    overflow: 'hidden',
  },
  upgradedSecondaryBtnText: {
    color: PRIMARY_COLOR,
    fontSize: 15,
    fontWeight: '800',
  },
  upgradedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  upgradedChipActive: {
    backgroundColor: PRIMARY_COLOR,
    borderColor: PRIMARY_COLOR,
  },
  upgradedChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  upgradedChipTextActive: {
    color: '#FFFFFF',
  },
  upgradedMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  upgradedMetaText: {
    fontSize: 11,
    fontWeight: '600',
  },
  upgradedDivider: {
    height: 1,
    backgroundColor: 'rgba(0,0,0,0.06)',
    marginVertical: 16,
  },
  upgradedActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  upgradedWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: PRIMARY_COLOR,
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  upgradedWarningIcon: {
    marginRight: 10,
  },
  upgradedWarningText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
  },
  /* ===== Upgraded List Item Styles ===== */
  upgradedItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 0.8,
    borderColor: 'rgba(0,0,0,0.04)',
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  upgradedItemMain: {
    flex: 1,
  },
  upgradedItemTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  upgradedItemSubtitle: {
    fontSize: 12,
    marginTop: 4,
  },
  upgradedItemBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#FDEBDF',
  },
  upgradedItemBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: PRIMARY_COLOR,
    textTransform: 'uppercase',
  },
  /* ===== Upgraded Form Grid ===== */
  upgradedFormGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  upgradedFormGridItem: {
    flex: 1,
  },
});
