import RNCalendarEvents from 'react-native-calendar-events';
import { Lecture } from '../types/firebase';
import { resolveLectureTime } from './lectureTime';

const writableCalendarId = async () => {
  const calendars = await RNCalendarEvents.findCalendars();
  return (
    calendars.find(
      calendar => calendar.allowsModifications && calendar.isPrimary,
    )?.id || calendars.find(calendar => calendar.allowsModifications)?.id
  );
};

export const addLectureToCalendar = async (
  lecture: Lecture,
): Promise<'added' | 'exists'> => {
  let permission = await RNCalendarEvents.checkPermissions();
  if (permission !== 'authorized') {
    permission = await RNCalendarEvents.requestPermissions();
  }
  if (permission !== 'authorized') {
    throw new Error('Calendar access is needed to add this lecture.');
  }

  const start = resolveLectureTime(lecture, 'start');
  const end = resolveLectureTime(lecture, 'end');
  if (!start || !end || end <= start) {
    throw new Error(
      'This lecture has an invalid schedule and cannot be added.',
    );
  }
  const calendarId = await writableCalendarId();
  if (!calendarId) {
    throw new Error('No writable calendar is available on this device.');
  }

  const searchStart = new Date(start.getTime() - 60 * 60 * 1000);
  const searchEnd = new Date(start.getTime() + 60 * 60 * 1000);
  const existingEvents = await RNCalendarEvents.fetchAllEvents(
    searchStart.toISOString(),
    searchEnd.toISOString(),
    [calendarId],
  );
  const marker = `iCampus lecture:${lecture.id}`;
  const alreadyAdded = existingEvents.some(
    event =>
      event.title === lecture.topicName &&
      new Date(event.startDate).getTime() === start.getTime() &&
      (event.notes === marker || event.description === marker),
  );
  if (alreadyAdded) return 'exists';

  await RNCalendarEvents.saveEvent(lecture.topicName, {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    location:
      lecture.lectureType === 'Physical'
        ? lecture.location || undefined
        : 'Online class on iCampus',
    notes: marker,
    description: marker,
    calendarId,
    alarms: [{ date: -15 }],
  });
  return 'added';
};

export const addAssessmentToCalendar = async ({
  assessmentId,
  title,
  start,
  end,
  courseTitle,
}: {
  assessmentId: string;
  title: string;
  start: Date;
  end: Date;
  courseTitle?: string;
}): Promise<'added' | 'exists'> => {
  let permission = await RNCalendarEvents.checkPermissions();
  if (permission !== 'authorized') {
    permission = await RNCalendarEvents.requestPermissions();
  }
  if (permission !== 'authorized') {
    throw new Error('Calendar access is needed to add this assessment.');
  }
  if (end <= start) {
    throw new Error('This assessment has an invalid deadline.');
  }

  const calendarId = await writableCalendarId();
  if (!calendarId) {
    throw new Error('No writable calendar is available on this device.');
  }

  const marker = `iCampus assessment:${assessmentId}`;
  const existingEvents = await RNCalendarEvents.fetchAllEvents(
    new Date(start.getTime() - 60 * 60 * 1000).toISOString(),
    end.toISOString(),
    [calendarId],
  );
  if (
    existingEvents.some(
      event =>
        event.title === title &&
        new Date(event.startDate).getTime() === start.getTime() &&
        (event.notes === marker || event.description === marker),
    )
  ) {
    return 'exists';
  }

  await RNCalendarEvents.saveEvent(title, {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    calendarId,
    location: courseTitle || 'iCampus',
    notes: marker,
    description: marker,
    alarms: [{ date: -24 * 60 }, { date: -60 }, { date: -15 }],
  });
  return 'added';
};
