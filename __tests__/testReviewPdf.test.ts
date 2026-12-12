jest.mock('react-native-html-to-pdf', () => ({
  convert: jest.fn(),
}));
jest.mock('react-native-fs', () => ({
  DownloadDirectoryPath: '/downloads',
  copyFile: jest.fn(),
}));

const { buildTestReviewHtml } = require('../src/utils/testReviewPdf');

describe('buildTestReviewHtml', () => {
  it('renders branded assessment metadata and answer details', () => {
    const html = buildTestReviewHtml({
      testTitle: 'Natural Gas Engineering',
      courseCode: 'PNG 412',
      courseTitle: 'Natural Gas Engineering',
      studentName: 'Ada Student',
      matricNumber: 'PNG/001',
      score: 20,
      total: 40,
      startedAt: '2026-12-12T10:00:00.000Z',
      endedAt: '2026-12-12T10:45:00.000Z',
      answers: [
        {
          questionText: 'What is the main component of natural gas?',
          studentAnswer: 'Methane',
          correctAnswer: 'Methane',
          isCorrect: true,
          pointsEarned: 1,
        },
      ],
      answersRevealed: true,
    });

    expect(html).toContain('iCampus');
    expect(html).toContain('PNG 412');
    expect(html).toContain('20 / 40');
    expect(html).toContain('What is the main component of natural gas?');
    expect(html).toContain('Your answer');
    expect(html).toContain('Correct answer');
    expect(html).toContain('Methane');
  });

  it('escapes user content and hides unreleased answers', () => {
    const html = buildTestReviewHtml({
      testTitle: '<script>alert(1)</script>',
      studentName: 'A & B',
      score: 0,
      total: 1,
      answers: [
        {
          questionText: '<img src=x onerror=alert(1)>',
          studentAnswer: '<b>answer</b>',
          isCorrect: false,
          pointsEarned: 0,
        },
      ],
      answersRevealed: false,
    });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A &amp; B');
    expect(html).toContain('Released after the assessment closes');
  });
});
