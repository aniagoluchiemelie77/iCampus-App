import type { Question } from '../types/firebase';
import { appendFile } from '../utils/formDataFile';
import { secureFetch } from '../utils/secureApi';

// Gemini is called by the backend (POST /v1/secure/ai/extract-assessment-questions)
// so the API key never ships inside the app.

export interface AssessmentSourceFile {
  uri: string;
  name: string;
  mimeType: string;
}

/** Where an extracted question's correct answer came from. */
export type AnswerSource = 'document' | 'ai' | 'none';

export type ExtractedQuestion = Question & { answerSource: AnswerSource };

// Inline requests are capped at ~20MB including the prompt.
const MAX_INLINE_BYTES = 18 * 1024 * 1024;

const tidy = (value: unknown) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';

const normalizeQuestion = (raw: any, index: number): ExtractedQuestion | null => {
  const questionText = tidy(raw?.questionText);
  if (!questionText) return null;

  let type: Question['type'] =
    raw?.type === 'MCQ' || raw?.type === 'TrueFalse' ? raw.type : 'ShortAnswer';
  let options: string[] = Array.isArray(raw?.options)
    ? raw.options.map(tidy).filter(Boolean)
    : [];
  if (type === 'TrueFalse') options = ['True', 'False'];
  if (type === 'MCQ' && options.length < 2) {
    type = 'ShortAnswer';
    options = [];
  }

  let correctAnswer = tidy(raw?.correctAnswer);
  let answerSource: AnswerSource =
    raw?.answerSource === 'document' || raw?.answerSource === 'ai'
      ? raw.answerSource
      : 'none';

  if (type !== 'ShortAnswer' && correctAnswer) {
    // Students' answers are compared to the option text exactly, so snap the
    // answer onto an option, accepting a bare letter ("B") as well.
    const exact = options.find(o => o === correctAnswer);
    const loose = options.find(
      o => o.toLowerCase() === correctAnswer.toLowerCase(),
    );
    const letterIndex = /^[A-Ha-h]$/.test(correctAnswer)
      ? correctAnswer.toUpperCase().charCodeAt(0) - 65
      : -1;
    correctAnswer =
      exact || loose || (letterIndex >= 0 ? options[letterIndex] ?? '' : '');
  }
  if (!correctAnswer) answerSource = 'none';

  return {
    id: `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    questionText,
    options,
    correctAnswer,
    answerSource,
  };
};

/**
 * Reads question papers (PDFs, photos of pages, text files) and returns the
 * questions with a correct answer for each, ready for the lecturer to review.
 */
export const extractAssessmentQuestions = async (
  files: AssessmentSourceFile[],
): Promise<ExtractedQuestion[]> => {
  if (files.length === 0) return [];

  const form = new FormData();
  for (const file of files) {
    await appendFile(form, 'files', { uri: file.uri, name: file.name, type: file.mimeType });
  }

  let response: Response;
  try {
    response = await secureFetch('ai/extract-assessment-questions', { method: 'POST', body: form });
  } catch (error: any) {
    console.error('Assessment extraction error:', error);
    throw new Error('Could not reach the extraction service.');
  }
  let parsed: any = {};
  try {
    parsed = await response.json();
  } catch {
    parsed = {};
  }
  if (response.status === 413) {
    throw new Error(
      parsed.error ||
        `These files are too large together. Use fewer pages or compress the PDF (max ~${Math.round(MAX_INLINE_BYTES / 1024 / 1024)}MB).`,
    );
  }
  if (!response.ok) {
    throw new Error(parsed.error || 'No questions could be read from these files.');
  }
  const rawQuestions = Array.isArray(parsed) ? parsed : parsed?.questions;
  if (!Array.isArray(rawQuestions)) return [];

  return rawQuestions
    .map(normalizeQuestion)
    .filter((q): q is ExtractedQuestion => q !== null);
};
