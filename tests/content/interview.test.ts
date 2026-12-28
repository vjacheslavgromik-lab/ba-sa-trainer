import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { validateInterview, parseFrontmatter } from "../../src/content/validate";
import { MODULES } from "../../src/data/modules";

// Вопросы к собеседованию (S15): три уровня, у каждого вопроса ответ, разбор, уточняющие вопросы
// и ссылки на существующие главы теории.

const root = process.cwd();
const theoryRoot = join(root, "content", "modules");
const chapters = new Map<string, Set<string>>();
for (const m of readdirSync(theoryRoot)) {
  let files: string[] = [];
  try {
    files = readdirSync(join(theoryRoot, m, "theory"));
  } catch {
    continue;
  }
  chapters.set(m, new Set(files.map((f) => parseFrontmatter(readFileSync(join(theoryRoot, m, "theory", f), "utf8")).title?.replace(/^"|"$/g, "") ?? "")));
}

const load = (lv: string) => JSON.parse(readFileSync(join(root, "content", "interview", `${lv}.json`), "utf8"));
const levels = ["junior", "middle", "senior"].map((lv) => ({ lv, data: load(lv) }));
const all = levels.flatMap(({ data }) => data.topics.flatMap((t: { questions: unknown[] }) => t.questions)) as {
  id: string;
  question: string;
  answer: string;
  details: string;
  followUps: { q: string; a: string }[];
  refs: { module: string; chapter: string }[];
}[];
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe("Вопросы к собеседованию", () => {
  it("три уровня проходят валидацию, ссылки ведут на существующие главы", () => {
    for (const { lv, data } of levels) {
      expect(data.level).toBe(lv);
      expect(validateInterview(`${lv}.json`, data, chapters), lv).toEqual([]);
    }
  });

  it("на каждом уровне не меньше 40 вопросов, идентификаторы уникальны во всём наборе", () => {
    for (const { lv, data } of levels) {
      const n = data.topics.reduce((s: number, t: { questions: unknown[] }) => s + t.questions.length, 0);
      expect(n, lv).toBeGreaterThanOrEqual(40);
    }
    const ids = all.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("у каждого вопроса развёрнутый разбор (не меньше 250 слов) и два-три уточняющих вопроса", () => {
    for (const q of all) {
      expect(words(q.details), q.id).toBeGreaterThanOrEqual(250);
      expect(q.followUps.length, q.id).toBeGreaterThanOrEqual(2);
      expect(q.followUps.length, q.id).toBeLessThanOrEqual(3);
      expect(words(q.answer), q.id).toBeGreaterThanOrEqual(40);
    }
  });

  it("в тексте нет внешних ссылок и заголовков верхнего уровня, которые сломали бы страницу", () => {
    for (const q of all) {
      for (const text of [q.answer, q.details, ...q.followUps.map((f) => f.a)]) {
        expect(text, q.id).not.toMatch(/https?:\/\//);
        expect(text, q.id).not.toMatch(/^#{1,2} /m);
      }
    }
  });

  it("ссылки на курс указывают на модули из списка", () => {
    const ids = new Set(MODULES.map((m) => m.id));
    for (const q of all) for (const r of q.refs) expect(ids.has(r.module), `${q.id} → ${r.module}`).toBe(true);
  });

  it("блоки JSON в ответах и разборах корректны", () => {
    for (const q of all) {
      for (const m of `${q.answer}\n${q.details}`.matchAll(/```json\n([\s\S]*?)```/g)) {
        expect(() => JSON.parse(m[1]), q.id).not.toThrow();
      }
    }
  });

  it("покрыты темы чек-листа: от уровней требований до CAP, Saga и персональных данных", () => {
    const text = all.map((q) => `${q.question} ${q.answer}`).join("\n").toLowerCase();
    for (const phrase of ["scope creep", "user story", "use case", "acceptance criteria", "rest", "primary key", "bpmn", "moscow", "gap", "given", "идемпотент", "kafka", "rabbitmq", "acid", "nosql", "cap", "сага", "circuit breaker", "oauth", "jwt", "gdpr", "152-фз", "трассир", "post /orders"]) {
      expect(text, phrase).toContain(phrase);
    }
  });
});

describe("validateInterview", () => {
  const ch = new Map([["2", new Set(["Требования к ПО: основы, уровни, характеристики"])]]);
  const good = {
    level: "junior",
    title: "Junior",
    description: "Проверка основ.",
    reviewStatus: "draft",
    topics: [
      {
        id: "core",
        title: "Требования",
        questions: [
          {
            id: "J-CORE-01",
            question: "Что такое требование?",
            answer: "Ответ.",
            details: "Разбор.",
            followUps: [{ q: "А ещё?", a: "Да." }],
            refs: [{ module: "2", chapter: "Требования к ПО: основы, уровни, характеристики" }],
          },
        ],
      },
    ],
  };

  it("принимает корректный файл", () => {
    expect(validateInterview("f.json", good, ch)).toEqual([]);
  });

  it("находит ссылку на несуществующую главу, пустой разбор, повтор и чужой префикс идентификатора", () => {
    const bad = structuredClone(good);
    const q = bad.topics[0].questions[0];
    q.refs = [{ module: "2", chapter: "Нет такой главы" }];
    q.details = "";
    bad.topics[0].questions.push({ ...structuredClone(good.topics[0].questions[0]), id: "J-CORE-01" });
    bad.topics[0].questions.push({ ...structuredClone(good.topics[0].questions[0]), id: "M-CORE-02" });
    const paths = validateInterview("f.json", bad, ch).map((e) => e.path);
    expect(paths).toContain("topics.0.questions.0.refs.0");
    expect(paths).toContain("topics.0.questions.0.details");
    expect(paths).toContain("topics.0.questions.1.id");
    expect(paths).toContain("topics.0.questions.2.id");
  });

  it("требует уточняющие вопросы с ответами", () => {
    const bad = structuredClone(good);
    (bad.topics[0].questions[0] as { followUps: unknown[] }).followUps = [{ q: "Вопрос без ответа" }];
    expect(validateInterview("f.json", bad, ch).map((e) => e.path)).toContain("topics.0.questions.0.followUps");
  });
});
