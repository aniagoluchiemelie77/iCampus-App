const mockCalendar = {
  checkPermissions: jest.fn(),
  requestPermissions: jest.fn(),
  findCalendars: jest.fn(),
  fetchAllEvents: jest.fn(),
  saveEvent: jest.fn(),
};

jest.mock('react-native-calendar-events', () => ({
  __esModule: true,
  default: mockCalendar,
}));

const {
  addAssessmentToCalendar,
  addLectureToCalendar,
} = require('../src/utils/lectureCalendar');

describe('calendar exports', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCalendar.checkPermissions.mockResolvedValue('authorized');
    mockCalendar.findCalendars.mockResolvedValue([
      {
        id: 'calendar-1',
        allowsModifications: true,
        isPrimary: true,
      },
    ]);
    mockCalendar.fetchAllEvents.mockResolvedValue([]);
    mockCalendar.saveEvent.mockResolvedValue('event-1');
  });

  it('writes assessments to a writable calendar with reminders', async () => {
    await expect(
      addAssessmentToCalendar({
        assessmentId: 'A1',
        title: 'Mid-term',
        start: new Date('2026-12-12T10:00:00Z'),
        end: new Date('2026-12-12T11:30:00Z'),
        courseTitle: 'Thermodynamics',
      }),
    ).resolves.toBe('added');

    expect(mockCalendar.saveEvent).toHaveBeenCalledWith(
      'Mid-term',
      expect.objectContaining({
        calendarId: 'calendar-1',
        alarms: [{ date: -1440 }, { date: -60 }, { date: -15 }],
      }),
    );
  });

  it('writes lectures to the same explicit writable calendar', async () => {
    await expect(
      addLectureToCalendar({
        id: 'L1',
        courseId: 'C1',
        topicName: 'Natural Gas',
        lectureType: 'Physical',
        location: 'Hall 1',
        startTime: new Date('2026-12-12T10:00:00Z'),
        endTime: new Date('2026-12-12T11:00:00Z'),
        date: new Date('2026-12-12T00:00:00Z'),
        status: 'scheduled',
        isTaught: false,
      } as any),
    ).resolves.toBe('added');

    expect(mockCalendar.saveEvent).toHaveBeenCalledWith(
      'Natural Gas',
      expect.objectContaining({ calendarId: 'calendar-1' }),
    );
  });
});
