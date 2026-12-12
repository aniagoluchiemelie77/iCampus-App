import * as RNHTMLtoPDF from 'react-native-html-to-pdf';
import { Platform, Share } from 'react-native';
import RNFS from 'react-native-fs';

type ReviewAnswer = {
  questionText?: string;
  studentAnswer?: string;
  correctAnswer?: string;
  isCorrect?: boolean;
  pointsEarned?: number;
};

type TestReviewPdfOptions = {
  testTitle: string;
  courseCode?: string;
  courseTitle?: string;
  studentName: string;
  matricNumber?: string;
  score: number;
  total: number;
  startedAt?: string | Date | null;
  endedAt?: string | Date | null;
  answers: ReviewAnswer[];
  answersRevealed?: boolean;
};

const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    character =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
      })[character] || character,
  );

const formatDateTime = (value?: string | Date | null) => {
  if (!value) return 'Not recorded';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not recorded'
    : date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
};

export const buildTestReviewHtml = ({
  testTitle,
  courseCode,
  courseTitle,
  studentName,
  matricNumber,
  score,
  total,
  startedAt,
  endedAt,
  answers,
  answersRevealed,
}: TestReviewPdfOptions) => {
  const questions = answers
    .map((answer, index) => {
      const correctAnswer =
        answer.correctAnswer !== undefined
          ? escapeHtml(answer.correctAnswer)
          : answersRevealed
            ? 'Not available'
            : 'Released after the assessment closes';
      const outcome =
        answer.isCorrect === true
          ? 'Correct'
          : answer.isCorrect === false
            ? 'Incorrect'
            : 'Not graded';

      return `
        <section class="question">
          <div class="question-heading">
            <span>Question ${index + 1}</span>
            <span class="${answer.isCorrect === true ? 'correct' : answer.isCorrect === false ? 'incorrect' : ''}">${escapeHtml(outcome)}</span>
          </div>
          <h3>${escapeHtml(answer.questionText || 'Question text unavailable')}</h3>
          <div class="answer-grid">
            <div class="answer">
              <span>Your answer</span>
              <p>${escapeHtml(answer.studentAnswer || '[No answer provided]')}</p>
            </div>
            <div class="answer">
              <span>Correct answer</span>
              <p>${correctAnswer}</p>
            </div>
          </div>
          <div class="points">${escapeHtml(answer.pointsEarned ?? 0)} mark${Number(answer.pointsEarned) === 1 ? '' : 's'} earned</div>
        </section>`;
    })
    .join('');

  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @page { size: A4; margin: 18mm; }
          * { box-sizing: border-box; }
          body { margin: 0; color: #172033; font-family: Arial, Helvetica, sans-serif; font-size: 12px; line-height: 1.45; }
          .brand { display: flex; align-items: center; gap: 12px; border-bottom: 3px solid #f54b01; padding-bottom: 14px; }
          .logo { width: 46px; height: 46px; border-radius: 13px; background: #f54b01; color: #fff; display: grid; place-items: center; font-size: 24px; font-weight: 800; }
          .brand-name { color: #f54b01; font-size: 22px; font-weight: 800; }
          .brand-subtitle { color: #667085; font-size: 11px; }
          h1 { margin: 20px 0 4px; font-size: 24px; }
          .course { margin: 0 0 16px; color: #667085; font-size: 13px; }
          .summary { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; padding: 14px; background: #f7f8fa; border: 1px solid #e4e7ec; border-radius: 10px; }
          .summary-item { padding: 4px 6px; }
          .summary-item strong { display: block; color: #344054; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; }
          .summary-item span { display: block; margin-top: 2px; font-size: 12px; }
          .score { color: #f54b01; font-size: 18px; font-weight: 800; }
          h2 { margin: 22px 0 10px; font-size: 17px; }
          .question { break-inside: avoid; margin-bottom: 12px; border: 1px solid #d0d5dd; border-radius: 9px; padding: 13px; }
          .question-heading { display: flex; justify-content: space-between; color: #344054; font-size: 11px; font-weight: 700; text-transform: uppercase; }
          .correct { color: #027a48; } .incorrect { color: #b42318; }
          h3 { margin: 8px 0 10px; font-size: 13px; line-height: 1.45; }
          .answer-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
          .answer { background: #f9fafb; border-radius: 7px; padding: 9px; }
          .answer span { color: #667085; font-size: 10px; font-weight: 700; text-transform: uppercase; }
          .answer p { margin: 3px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; }
          .points { margin-top: 8px; color: #667085; font-size: 11px; text-align: right; }
          .notice { padding: 10px 12px; background: #fff7ed; border-left: 4px solid #f54b01; color: #7a2e0e; }
          footer { margin-top: 18px; border-top: 1px solid #e4e7ec; padding-top: 8px; color: #98a2b3; text-align: center; font-size: 10px; }
        </style>
      </head>
      <body>
        <header class="brand">
          <div class="logo">iC</div>
          <div>
            <div class="brand-name">iCampus</div>
            <div class="brand-subtitle">Assessment review report</div>
          </div>
        </header>
        <h1>${escapeHtml(testTitle)}</h1>
        <p class="course">${escapeHtml(
          [courseCode, courseTitle].filter(Boolean).join(' · ') ||
            'Course assessment',
        )}</p>
        <section class="summary">
          <div class="summary-item"><strong>Student</strong><span>${escapeHtml(studentName)}</span></div>
          <div class="summary-item"><strong>Matric number</strong><span>${escapeHtml(matricNumber || 'N/A')}</span></div>
          <div class="summary-item"><strong>Total score</strong><span class="score">${escapeHtml(score)} / ${escapeHtml(total)}</span></div>
          <div class="summary-item"><strong>Started</strong><span>${escapeHtml(formatDateTime(startedAt))}</span></div>
          <div class="summary-item"><strong>Submitted</strong><span>${escapeHtml(formatDateTime(endedAt))}</span></div>
          <div class="summary-item"><strong>Questions reviewed</strong><span>${answers.length}</span></div>
        </section>
        <h2>Questions and answers</h2>
        ${
          answersRevealed
            ? ''
            : '<p class="notice">Correct answers are released after the assessment closes. Your submitted answers and marks are shown below.</p>'
        }
        ${questions || '<p>No answers were recorded for this submission.</p>'}
        <footer>Generated by iCampus · This report is a record of your submitted answers.</footer>
      </body>
    </html>`;
};

export const downloadTestReviewPdf = async (
  options: TestReviewPdfOptions,
) => {
  const html = buildTestReviewHtml(options);
  const fileName = `${options.testTitle.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'Assessment'}_Review_${Date.now()}`;

  if (Platform.OS === 'web') {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      throw new Error('Your browser blocked the review PDF window.');
    }
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    return;
  }

  const file = await (RNHTMLtoPDF as any).convert({
    html,
    fileName,
    directory: 'Documents',
  });
  if (!file?.filePath) throw new Error('PDF generation failed.');
  if (Platform.OS === 'android') {
    const destination = `${RNFS.DownloadDirectoryPath}/${fileName}.pdf`;
    await RNFS.copyFile(file.filePath, destination);
    return;
  }
  await Share.share({
    url: `file://${file.filePath}`,
    title: `${options.testTitle} review`,
  });
};
