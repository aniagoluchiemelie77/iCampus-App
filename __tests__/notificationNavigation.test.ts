import { Alert } from 'react-native';
import {
  navigateForNotification,
  notificationGroupKey,
} from '../src/utils/notificationNavigation';

jest.mock('../src/utils/lectureAttendance', () => ({
  openLecturerAttendance: jest.fn(),
}));

import { openLecturerAttendance } from '../src/utils/lectureAttendance';

const user = { uid: 'u1', usertype: 'student' };
const nav = () => ({ navigate: jest.fn() });

beforeEach(() => {
  jest.clearAllMocks();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('navigateForNotification', () => {
  it('opens course pages with the course from the payload', () => {
    const navigation = nav();
    navigateForNotification(
      navigation,
      {
        actionType: 'CONTENT_MUTATED',
        payload: { course: { courseId: 'C1', title: 'Thermo' } },
      },
      user,
    );
    expect(navigation.navigate).toHaveBeenCalledWith('CourseSubPage', {
      title: 'Course Contents',
      course: { courseId: 'C1', title: 'Thermo' },
      userRole: 'student',
    });
  });

  it('uses relatedEntity when a material deletion has no course payload', () => {
    const navigation = nav();
    navigateForNotification(
      navigation,
      {
        actionType: 'MATERIAL_DELETED',
        payload: {},
        relatedEntity: { entityId: 'C9', entityType: 'course' },
      },
      user,
    );
    expect(navigation.navigate.mock.calls[0][1].course).toEqual({
      courseId: 'C9',
    });
  });

  it('opens new test notifications in details for calendar access', () => {
    const navigation = nav();
    navigateForNotification(
      navigation,
      {
        actionType: 'TEST_CREATED',
        payload: { course: { courseId: 'C1' } },
        relatedEntity: { entityId: 'A7', entityType: 'assessment' },
      },
      user,
    );
    expect(navigation.navigate).toHaveBeenCalledWith('NotificationDetails', {
      notification: {
        actionType: 'TEST_CREATED',
        payload: { course: { courseId: 'C1' } },
        relatedEntity: { entityId: 'A7', entityType: 'assessment' },
      },
    });
  });

  it('opens newly scheduled lectures in the matching schedule view', () => {
    const navigation = nav();
    navigateForNotification(
      navigation,
      {
        actionType: 'LECTURE_SCHEDULED',
        payload: {
          lectureId: 'L3',
          courseId: 'C1',
          lectureType: 'Physical',
          topicName: 'Lab session',
        },
      },
      user,
    );

    expect(navigation.navigate).toHaveBeenCalledWith('CourseSubPage', {
      title: 'View Lecture Schedule',
      course: { courseId: 'C1' },
      userRole: 'student',
    });
  });

  it('opens lecturer schedule notifications for lecturers', () => {
    const navigation = nav();
    navigateForNotification(
      navigation,
      {
        actionType: 'LECTURE_SCHEDULED',
        payload: { courseId: 'C2', lectureId: 'L8', lectureType: 'Online' },
      },
      { uid: 'lecturer-1', usertype: 'lecturer' },
    );

    expect(navigation.navigate).toHaveBeenCalledWith('CourseSubPage', {
      title: 'View Lecture Schedule',
      course: { courseId: 'C2' },
      userRole: 'lecturer',
    });
  });

  it('does not open a physical lecture as a live class', () => {
    const navigation = nav();
    const showReminder = jest.fn();
    const startTime = new Date(Date.now() + 30 * 60_000).toISOString();
    navigateForNotification(
      navigation,
      {
        actionType: 'LIVE_CLASS_STARTED',
        payload: {
          lectureId: 'L4',
          courseId: 'C1',
          lectureType: 'Physical',
          topicName: 'Seminar',
          startTime,
        },
      },
      user,
      showReminder,
    );

    expect(showReminder).toHaveBeenCalledWith(
      expect.objectContaining({ lectureId: 'L4', lectureType: 'Physical' }),
    );
    expect(navigation.navigate).not.toHaveBeenCalledWith(
      'LiveClassSessions',
      expect.anything(),
    );
  });

  it('falls back to the details screen instead of a broken course page', () => {
    const navigation = nav();
    const item = {
      actionType: 'EXCEPTION_UPDATED',
      payload: { exceptionId: 'E1' },
    };
    navigateForNotification(navigation, item, user);
    expect(navigation.navigate).toHaveBeenCalledWith('NotificationDetails', {
      notification: item,
    });
  });

  it('opens assignment uploads in notification details', () => {
    const navigation = nav();
    navigateForNotification(
      navigation,
      { actionType: 'ASSIGNMENT_CREATED', payload: { courseId: 'C3' } },
      user,
    );
    expect(navigation.navigate).toHaveBeenCalledWith('NotificationDetails', {
      notification: {
        actionType: 'ASSIGNMENT_CREATED',
        payload: { courseId: 'C3' },
      },
    });
  });

  it('opens course material uploads in notification details', () => {
    const navigation = nav();
    const item = {
      actionType: 'MATERIAL_UPLOADED',
      payload: { courseId: 'C3', materialUrl: 'https://example.test/file.pdf' },
    };
    navigateForNotification(navigation, item, user);
    expect(navigation.navigate).toHaveBeenCalledWith('NotificationDetails', {
      notification: item,
    });
  });

  it('falls back when a post notification has no postId', () => {
    const navigation = nav();
    navigateForNotification(
      navigation,
      { actionType: 'POST_LIKED', payload: {} },
      user,
    );
    expect(navigation.navigate.mock.calls[0][0]).toBe('NotificationDetails');
  });

  it('prompts before joining an online lecture reminder', () => {
    const navigation = nav();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    navigateForNotification(
      navigation,
      {
        actionType: 'LECTURE_REMINDER',
        message: 'Your online lecture starts soon.',
        payload: { lectureId: 'L1', courseId: 'C1', lectureType: 'Online' },
      },
      user,
    );

    expect(alert).toHaveBeenCalledWith(
      'Online lecture reminder',
      'Your online lecture starts soon.',
      expect.any(Array),
    );
    const joinLecture = alert.mock.calls[0]?.[2]?.[1]?.onPress;
    expect(joinLecture).toBeDefined();
    joinLecture?.();
    expect(navigation.navigate).toHaveBeenCalledWith('LiveClassSessions', {
      lectureId: 'L1',
      courseId: 'C1',
    });
  });

  it('offers lecturers the attendance manager for a physical lecture reminder', async () => {
    const navigation = nav();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    navigateForNotification(
      navigation,
      {
        actionType: 'LECTURE_REMINDER',
        payload: {
          lectureId: 'L2',
          courseId: 'C1',
          lectureType: 'Physical',
          isLecturer: 'true',
        },
      },
      user,
    );

    expect(alert).toHaveBeenCalledWith(
      'Physical lecture starting soon',
      expect.stringContaining('Would you like to take attendance online?'),
      expect.any(Array),
    );
    const startAttendance = alert.mock.calls[0]?.[2]?.[1]?.onPress;
    expect(startAttendance).toBeDefined();
    await startAttendance?.();
    expect(openLecturerAttendance).toHaveBeenCalledWith(
      navigation,
      expect.objectContaining({ id: 'L2', courseId: 'C1' }),
    );
  });
});

describe('notificationGroupKey', () => {
  it('matches the backend grouping (same action + same post)', () => {
    const a = {
      actionType: 'POST_LIKED',
      notificationId: 'n1',
      payload: { postId: 'P1' },
    };
    const b = {
      actionType: 'POST_LIKED',
      notificationId: 'n2',
      payload: { postId: 'P1' },
    };
    const c = {
      actionType: 'POST_COMMENTED',
      notificationId: 'n3',
      payload: { postId: 'P1' },
    };
    expect(notificationGroupKey(a)).toBe(notificationGroupKey(b));
    expect(notificationGroupKey(a)).not.toBe(notificationGroupKey(c));
  });
});
