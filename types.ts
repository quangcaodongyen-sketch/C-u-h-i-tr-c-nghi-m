
export enum Grade {
  GRADE_6 = '6',
  GRADE_7 = '7',
  GRADE_8 = '8',
  GRADE_9 = '9'
}

export enum ExamType {
  TEST_15P = '15p',
  MIDTERM_1 = 'midterm_1',
  MIDTERM_2 = 'midterm_2',
  FINAL_1 = 'final_1',
  FINAL_2 = 'final_2'
}

export interface ExamRequest {
  grade: Grade;
  examType: ExamType;
  units: string;
  duration: number;
  versions: number;
  includeSpeaking: boolean;
}

export interface ExamContent {
  paper: string;
  answerKey: string;
  listeningScript: string;
  matrix: string;
  specification: string;
  rubric: string;
  request?: ExamRequest; // Added to persist user choices for headers
}

export interface ShuffleConfig {
  shuffleQuestions: boolean;
  shuffleAnswers: boolean;
  lockListening: boolean;
  numVersions: number;
  qStart: number;
  qEnd: number;
  aStart: number;
  aEnd: number;
}
