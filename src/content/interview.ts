// Вопросы к собеседованию (S15): content/interview/<уровень>.json.
// Файлы большие (разборы к каждому вопросу), поэтому грузятся лениво, по уровню,
// и не входят в основной файл приложения.

export type InterviewLevelId = "junior" | "middle" | "senior";

export interface InterviewRef {
  /** Номер модуля ("0"…"12") или "final". */
  module: string;
  /** Точное название главы теории модуля (из frontmatter). */
  chapter: string;
}

export interface InterviewFollowUp {
  q: string;
  a: string;
}

export interface InterviewQuestion {
  id: string;
  question: string;
  /** Короткий ответ, как его сказал бы сильный кандидат (Markdown). */
  answer: string;
  /** Развёрнутый разбор для подготовки (Markdown). */
  details: string;
  /** Уточняющие вопросы интервьюера с ответами. */
  followUps: InterviewFollowUp[];
  /** Где тема разобрана в курсе. */
  refs: InterviewRef[];
}

export interface InterviewTopic {
  id: string;
  title: string;
  questions: InterviewQuestion[];
}

export interface InterviewLevel {
  level: InterviewLevelId;
  title: string;
  description: string;
  reviewStatus: "draft" | "reviewed";
  topics: InterviewTopic[];
}

export const INTERVIEW_LEVELS: readonly { id: InterviewLevelId; title: string }[] = [
  { id: "junior", title: "Junior" },
  { id: "middle", title: "Middle" },
  { id: "senior", title: "Senior" },
];

export function isInterviewLevel(id: string | undefined): id is InterviewLevelId {
  return INTERVIEW_LEVELS.some((l) => l.id === id);
}

const levelLoaders = import.meta.glob("/content/interview/*.json", { import: "default" }) as Record<
  string,
  () => Promise<InterviewLevel>
>;

/** Вопросы уровня; файл загружается при первом обращении. */
export async function loadInterviewLevel(id: InterviewLevelId): Promise<InterviewLevel> {
  const loader = levelLoaders[`/content/interview/${id}.json`];
  if (!loader) throw new Error(`нет файла вопросов уровня ${id}`);
  return loader();
}

/** Число вопросов уровня. */
export function countQuestions(level: InterviewLevel): number {
  return level.topics.reduce((n, t) => n + t.questions.length, 0);
}
