// Where a notification leads. Shared by the Notifications list and push taps
// (FCM delivers the same actionType/payload fields, flattened to strings).

import { Alert } from 'react-native';
import { openLecturerAttendance } from './lectureAttendance';
import { resolveLectureTime } from './lectureTime';

export interface NotificationLike {
  actionType?: string;
  payload?: Record<string, any>;
  relatedEntity?: { entityId?: string | null; entityType?: string | null };
  [key: string]: any;
}

// Course notifications carry the course in different places depending on
// which controller sent them.
const resolveCourse = (item: NotificationLike) => {
  const payload = item.payload || {};
  if (payload.course?.courseId) return payload.course;
  const courseId =
    payload.courseId ||
    (item.relatedEntity?.entityType === 'course'
      ? item.relatedEntity.entityId
      : undefined);
  return courseId ? { courseId } : null;
};

/** The same grouping key the backend uses (utils/notificationGrouping.js). */
export const notificationGroupKey = (item: NotificationLike) => {
  const payload = item.payload || {};
  const entityId =
    payload.postId ||
    payload.followerId ||
    payload.viewerUid ||
    item.notificationId ||
    item.id;
  return `${item.actionType || 'unknown'}_${entityId}`;
};

export interface LectureReminderInfo {
  lectureId: string;
  courseId: string;
  lectureType: 'Online' | 'Physical';
  topicName: string;
  courseCode?: string;
  location?: string;
  message: string;
  isLecturer: boolean;
  start: Date | null;
  end: Date | null;
  /** Shape openLecturerAttendance expects. */
  lecture: any;
}

const parseInstant = (value: any) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** What a lecture notification is about, or null if it can't be acted on. */
export const getLectureReminderInfo = (
  item: NotificationLike,
  user: { uid?: string; usertype?: string },
): LectureReminderInfo | null => {
  if (
    !['LECTURE_REMINDER', 'LECTURE_SCHEDULED', 'LIVE_CLASS_STARTED'].includes(
      item.actionType || '',
    )
  ) {
    return null;
  }
  const payload = item.payload || {};
  const lectureId = payload.lectureId;
  const courseId = payload.courseId;
  if (!lectureId || !courseId) return null;

  const normalizedType = String(payload.lectureType || '').toLowerCase();
  if (normalizedType === 'recorded') return null;
  const lectureType =
    normalizedType === 'online' ||
    (!normalizedType && item.actionType === 'LIVE_CLASS_STARTED')
      ? 'Online'
      : 'Physical';
  const topicName = payload.topicName || 'Lecture';
  const lectureData = {
    date: payload.date || payload.startTime || payload.startAt,
    startAt: payload.startAt,
    endAt: payload.endAt,
    startTime: payload.startTime,
    endTime: payload.endTime,
  };
  return {
    lectureId,
    courseId,
    lectureType,
    topicName,
    courseCode: payload.courseCode,
    location: payload.location,
    message:
      item.message ||
      `Your ${lectureType.toLowerCase()} lecture "${topicName}" is starting soon.`,
    isLecturer:
      user.usertype === 'lecturer' ||
      payload.isLecturer === true ||
      payload.isLecturer === 'true',
    start:
      parseInstant(payload.startAt) ||
      parseInstant(payload.startTime) ||
      resolveLectureTime(lectureData, 'start'),
    end:
      parseInstant(payload.endAt) ||
      parseInstant(payload.endTime) ||
      resolveLectureTime(lectureData, 'end'),
    lecture: {
      id: lectureId,
      courseId,
      topicName,
      lectureType,
      location: payload.location || '',
      startTime:
        payload.startTime || payload.startAt || new Date().toISOString(),
      endTime:
        payload.endTime ||
        payload.endAt ||
        payload.startTime ||
        payload.startAt ||
        new Date().toISOString(),
      date:
        payload.date ||
        payload.startAt ||
        payload.startTime ||
        new Date().toISOString(),
      status: 'scheduled' as const,
      isTaught: false,
    },
  };
};

/**
 * Reminder for a lecture. Pass `onShow` to present it in your own modal
 * (LectureReminderModal); otherwise a plain Alert is used. Either way an
 * online class can't be joined before its start time.
 */
export const showLectureReminderPrompt = (
  navigation: any,
  item: NotificationLike,
  user: { uid?: string; usertype?: string },
  onShow?: (info: LectureReminderInfo) => void,
) => {
  const info = getLectureReminderInfo(item, user);
  if (!info) return false;
  const isUpcoming = !!info.start && Date.now() < info.start.getTime();
  if (item.actionType === 'LECTURE_SCHEDULED' && !isUpcoming) return false;
  if (
    item.actionType === 'LIVE_CLASS_STARTED' &&
    info.lectureType === 'Online' &&
    !isUpcoming
  ) {
    return false;
  }
  // An old reminder (tapped late, or replayed on launch) must not offer to
  // join or take attendance for a class that is already over.
  const endMs = (info.end ?? info.start)?.getTime();
  const fallbackEnd = info.end ? 0 : 3 * 60 * 60 * 1000;
  if (endMs !== undefined && Date.now() > endMs + fallbackEnd) {
    Alert.alert('Lecture has ended', `"${info.topicName}" is already over.`, [
      { text: 'OK' },
    ]);
    return true;
  }
  if (onShow) {
    onShow(info);
    return true;
  }
  const { lectureId, courseId, lecture, message: reminderMessage } = info;

  if (info.lectureType === 'Online') {
    if (info.start && Date.now() < info.start.getTime()) {
      Alert.alert(
        'Class has not started yet',
        `${reminderMessage}\n\nPlease wait. You can join once the class starts.`,
        [{ text: 'OK' }],
      );
      return true;
    }
    Alert.alert('Online lecture reminder', reminderMessage, [
      { text: 'Later', style: 'cancel' },
      {
        text: 'Join lecture',
        onPress: () =>
          navigation.navigate('LiveClassSessions', { lectureId, courseId }),
      },
    ]);
    return true;
  }

  if (info.isLecturer) {
    Alert.alert(
      'Physical lecture starting soon',
      `${reminderMessage}\n\nWould you like to take attendance online?`,
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'Start attendance',
          onPress: () => {
            void openLecturerAttendance(navigation, lecture);
          },
        },
      ],
    );
    return true;
  }

  Alert.alert('Physical lecture reminder', reminderMessage, [{ text: 'OK' }]);
  return true;
};

export const showAssessmentReminderPrompt = (
  navigation: any,
  item: NotificationLike,
  user: { uid?: string; usertype?: string },
) => {
  if (item.actionType !== 'ASSESSMENT_REMINDER') return false;

  const payload = item.payload || {};
  const assessmentId =
    payload.assessmentId ||
    (item.relatedEntity?.entityType === 'assessment'
      ? item.relatedEntity.entityId
      : null);
  const course = resolveCourse(item);
  if (!assessmentId || !course) return false;

  Alert.alert(
    item.title || 'Assessment reminder',
    item.message || 'An assessment is coming up.',
    [
      { text: 'Later', style: 'cancel' },
      {
        text: 'Open assessment',
        onPress: () =>
          navigation.navigate('CourseSubPage', {
            title: 'Assessments',
            course,
            userRole: user.usertype,
            assessmentId,
          }),
      },
    ],
  );
  return true;
};

export const navigateForNotification = (
  navigation: any,
  item: NotificationLike,
  user: { uid?: string; usertype?: string },
  onLectureReminder?: (info: LectureReminderInfo) => void,
) => {
  const payload = item.payload || {};
  const course = resolveCourse(item);
  const openCoursePage = (title: string, extra: Record<string, any> = {}) => {
    // Course pages need a course; without one, show the notification itself.
    if (!course) {
      navigation.navigate('NotificationDetails', { notification: item });
      return;
    }
    navigation.navigate('CourseSubPage', {
      title,
      course,
      userRole: user.usertype,
      ...extra,
    });
  };

  switch (item.actionType) {
    case 'POST_UPDATED':
    case 'NEW_POST':
    case 'POST_MENTION':
    case 'POST_LIKED':
    case 'POST_COMMENTED':
    case 'POLL_MILESTONE':
    case 'POST_REPOSTED':
      if (payload.postId) {
        navigation.navigate('PostDetailScreen', { postId: payload.postId });
        return;
      }
      break;

    case 'PRODUCT_DELETION':
    case 'PRODUCT_CREATION':
    case 'PRODUCT_UPDATE':
      navigation.navigate('SalesHub');
      return;

    case 'NEW_PRODUCT':
      if (payload.productId) {
        navigation.navigate('ProductDetails', { productId: payload.productId });
        return;
      }
      break;

    case 'LIVE_CLASS_STARTED':
      if (
        showLectureReminderPrompt(navigation, item, user, onLectureReminder)
      ) {
        return;
      }
      if (payload.lectureId) {
        navigation.navigate('LiveClassSessions', {
          lectureId: payload.lectureId,
          courseId: payload.courseId,
        });
        return;
      }
      break;

    case 'LECTURE_CANCELLED':
    case 'LECTURE_UPDATED':
    case 'LECTURE_POSTPONED':
    case 'LECTURE_VENUE_CHANGE':
    case 'LECTURE_TYPE_CHANGE':
    case 'LECTURE_REMINDER':
      if (
        item.actionType === 'LECTURE_REMINDER' &&
        showLectureReminderPrompt(navigation, item, user, onLectureReminder)
      ) {
        return;
      }
      navigation.navigate('CourseSubPage', {
        title: 'View Lecture Schedule',
        userRole: user.usertype,
      });
      return;

    case 'LECTURE_SCHEDULED':
      navigation.navigate('CourseSubPage', {
        title: 'View Lecture Schedule',
        course: resolveCourse(item) || undefined,
        userRole: user.usertype,
      });
      return;

    case 'ATTENDANCE_OPEN': {
      // Straight to the scanner: the payload has what it needs.
      const lectureId =
        payload.lectureId ||
        (item.relatedEntity?.entityType === 'lecture'
          ? item.relatedEntity.entityId
          : null);
      if (lectureId && user.usertype === 'student') {
        navigation.navigate('StudentAttendanceScanner', {
          lecture: {
            id: lectureId,
            courseId: payload.courseId,
            topicName: payload.topicName || 'Lecture',
            location: payload.location,
            lectureType: 'Physical',
            status: 'ongoing',
          },
        });
        return;
      }
      navigation.navigate('CourseSubPage', {
        title: 'View Lecture Schedule',
        userRole: user.usertype,
      });
      return;
    }

    case 'CONTENT_MUTATED':
    case 'CONTENT_DELETION':
    case 'CONTENT_ADDED':
      openCoursePage('Course Contents');
      return;

    case 'EXCEPTION_UPDATED':
      openCoursePage('Exceptions');
      return;

    case 'TEST_CREATED':
      navigation.navigate('NotificationDetails', { notification: item });
      return;

    case 'ASSESSMENT_REMINDER':
      openCoursePage('Assessments', {
        assessmentId:
          item.relatedEntity?.entityType === 'assessment'
            ? item.relatedEntity.entityId
            : payload.assessmentId,
      });
      return;

    case 'ASSIGNMENT_CREATED':
    case 'MATERIAL_UPLOADED':
      navigation.navigate('NotificationDetails', { notification: item });
      return;

    case 'ASSIGNMENT_REMOVED':
      openCoursePage('Assignments');
      return;

    case 'MATERIAL_DELETED':
      openCoursePage('Course Materials');
      return;

    case 'PROFILE_VIEW':
    case 'PROFILE_UPDATED':
      navigation.navigate('Profile', { identifier: user.uid });
      return;

    case 'NEW_FOLLOWER':
      if (payload.followerId) {
        navigation.navigate('Profile', { identifier: payload.followerId });
        return;
      }
      break;

    case 'SALES_PAYOUT_SUCCESS':
    case 'MARKET_PURCHASE_DEBIT':
    case 'ICASH_PURCHASE':
    case 'ICASH_WITHDRAWAL':
      if (payload.transactionId) {
        navigation.navigate('TransactionDetail', {
          transactionId: payload.transactionId,
        });
        return;
      }
      break;

    case 'ORDER_REVIEW_REQUEST':
      navigation.navigate('CreateReviewScreen', {
        targetId: payload.targetId,
        productType: payload.productType || 'product',
        orderId: payload.orderId,
        productName: payload.productName,
        productImage: payload.productImage,
      });
      return;

    case 'LECTURER_REVIEW_REQUEST':
      navigation.navigate('CreateReviewScreen', {
        targetId: payload.targetId,
        productType: 'lecturer',
      });
      return;
  }
  navigation.navigate('NotificationDetails', { notification: item });
};
