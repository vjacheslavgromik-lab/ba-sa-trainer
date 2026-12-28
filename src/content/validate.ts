export type CheckType = "sql" | "postman" | "er" | "class" | "openapi" | "manual";
const CHECK_TYPES: CheckType[] = ["sql", "postman", "er", "class", "openapi", "manual"];

export interface ValidationError {
  file: string;
  path: string;
  message: string;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isNonEmptyString = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

export function validateCase(file: string, data: unknown): ValidationError[] {
  const errs: ValidationError[] = [];
  const err = (path: string, message: string) => errs.push({ file, path, message });
  if (!isObj(data)) return [{ file, path: "", message: "кейс должен быть объектом" }];
  if (!isNonEmptyString(data.id)) err("id", "нет идентификатора кейса");
  if (typeof data.module !== "number") err("module", "номер модуля должен быть числом");
  if (!isNonEmptyString(data.title)) err("title", "нет заголовка");
  if (!isNonEmptyString(data.condition)) err("condition", "нет условия задания");
  if (!Array.isArray(data.checklist) || data.checklist.length === 0 || !data.checklist.every(isNonEmptyString))
    err("checklist", "чек-лист должен содержать хотя бы один пункт");
  if (!isNonEmptyString(data.reference)) err("reference", "нет эталонного решения");
  if (!isObj(data.check) || !CHECK_TYPES.includes(data.check.type as CheckType))
    err("check.type", `тип проверки должен быть одним из: ${CHECK_TYPES.join(", ")}`);
  if (isObj(data.check) && data.check.type === "sql") {
    if (!isObj(data.sql)) {
      err("sql", "для проверки типа sql нужен блок sql");
    } else {
      if (!isNonEmptyString(data.sql.setup)) err("sql.setup", "нет скрипта тестовой базы");
      if (!isNonEmptyString(data.sql.referenceQuery)) err("sql.referenceQuery", "нет эталонного запроса");
      if (!Array.isArray(data.sql.schema) || data.sql.schema.length === 0) {
        err("sql.schema", "нет описания таблиц и атрибутов");
      } else {
        data.sql.schema.forEach((e: unknown, i: number) => {
          const ok =
            isObj(e) &&
            isNonEmptyString(e.table) &&
            isNonEmptyString(e.title) &&
            isNonEmptyString(e.description) &&
            Array.isArray(e.attributes) &&
            e.attributes.length > 0 &&
            e.attributes.every((a: unknown) => isObj(a) && isNonEmptyString(a.name) && isNonEmptyString(a.type) && isNonEmptyString(a.note));
          if (!ok) err(`sql.schema.${i}`, "у сущности нужны table, title, description и атрибуты (name, type, note)");
        });
      }
      if (data.sql.ordered !== undefined && typeof data.sql.ordered !== "boolean") err("sql.ordered", "ordered должен быть true или false");
    }
  }
  if (isObj(data.check) && data.check.type === "postman") {
    const rules = isObj(data.postman) && isObj(data.postman.rules) ? data.postman.rules : null;
    if (!rules || !Array.isArray(rules.requests) || rules.requests.length === 0) {
      err("postman.rules.requests", "для проверки типа postman нужен хотя бы один запрос в правилах");
    } else {
      rules.requests.forEach((r: unknown, i: number) => {
        const ok =
          isObj(r) &&
          isNonEmptyString(r.method) &&
          isNonEmptyString(r.path) &&
          r.path.startsWith("/") &&
          (r.statuses === undefined ||
            (Array.isArray(r.statuses) && r.statuses.every((c) => Number.isInteger(c) && c >= 100 && c <= 599))) &&
          (r.bodyFields === undefined || (Array.isArray(r.bodyFields) && r.bodyFields.every(isNonEmptyString)));
        if (!ok) err(`postman.rules.requests.${i}`, "у запроса нужны method, path (с «/»), коды 100–599 и непустые поля тела");
      });
    }
  }
  if (isObj(data.check) && data.check.type === "er") {
    const rules = isObj(data.er) && isObj(data.er.rules) ? data.er.rules : null;
    const ids = new Set<string>();
    if (!rules || !Array.isArray(rules.entities) || rules.entities.length === 0) {
      err("er.rules.entities", "для проверки типа er нужна хотя бы одна сущность в правилах");
    } else {
      rules.entities.forEach((e: unknown, i: number) => {
        const attrsOk = (a: unknown) =>
          a === undefined ||
          (Array.isArray(a) &&
            a.every((x: unknown) => isObj(x) && isNonEmptyString(x.label) && Array.isArray(x.names) && x.names.length > 0 && x.names.every(isNonEmptyString)));
        const ok =
          isObj(e) &&
          isNonEmptyString(e.id) &&
          isNonEmptyString(e.label) &&
          Array.isArray(e.names) &&
          e.names.length > 0 &&
          e.names.every(isNonEmptyString) &&
          attrsOk(e.attributes);
        if (!ok) err(`er.rules.entities.${i}`, "у сущности нужны id, label, names и (необязательно) attributes с label и names");
        else ids.add(e.id as string);
      });
      if (rules.relations !== undefined) {
        if (!Array.isArray(rules.relations)) err("er.rules.relations", "relations должен быть массивом");
        else
          rules.relations.forEach((r: unknown, i: number) => {
            const ok =
              isObj(r) &&
              typeof r.from === "string" &&
              ids.has(r.from) &&
              typeof r.to === "string" &&
              ids.has(r.to) &&
              (r.kind === "one-to-many" || r.kind === "one-to-one") &&
              isNonEmptyString(r.label);
            if (!ok) err(`er.rules.relations.${i}`, "у связи нужны from и to (id сущностей), kind (one-to-many или one-to-one) и label");
          });
      }
    }
  }
  if (data.gate !== undefined && data.gate !== "questions" && data.gate !== "none") err("gate", "gate должен быть questions или none");
  if (data.gate === "none") {
    if (data.questions !== undefined && (!Array.isArray(data.questions) || data.questions.length > 0))
      err("questions", "у кейса без гейта (gate: none) вопросов быть не должно");
  } else if (!Array.isArray(data.questions) || data.questions.length === 0 || !data.questions.every(isNonEmptyString)) {
    err("questions", "нужен хотя бы один вопрос для гейта (ID вопросов)");
  }
  return errs;
}

export function validateQuestion(file: string, data: unknown): ValidationError[] {
  const errs: ValidationError[] = [];
  const err = (path: string, message: string) => errs.push({ file, path, message });
  if (!isObj(data)) return [{ file, path: "", message: "вопрос должен быть объектом" }];
  if (!isNonEmptyString(data.id)) err("id", "нет идентификатора вопроса");
  if (!isNonEmptyString(data.prompt)) err("prompt", "нет текста вопроса");
  if (!Array.isArray(data.options) || data.options.length < 2 || !data.options.every(isNonEmptyString))
    err("options", "нужно не менее двух вариантов ответа");
  if (!Number.isInteger(data.correct)) {
    err("correct", "укажите индекс единственного верного ответа");
  } else if (Array.isArray(data.options) && (data.correct as number) >= data.options.length) {
    err("correct", "индекс верного ответа выходит за пределы вариантов");
  }
  if (!isNonEmptyString(data.theoryRef)) err("theoryRef", "нет ссылки на источник (книга и страницы)");
  return errs;
}

export function validateTheoryFrontmatter(file: string, fm: Record<string, string>): ValidationError[] {
  const errs: ValidationError[] = [];
  const err = (path: string, message: string) => errs.push({ file, path, message });
  for (const key of ["module", "sprint", "title", "source", "reviewStatus"]) {
    if (!fm[key] || !fm[key].trim()) err(key, "нет обязательного поля frontmatter");
  }
  if (fm.reviewStatus && !["draft", "reviewed"].includes(fm.reviewStatus))
    err("reviewStatus", "допустимо: draft или reviewed");
  return errs;
}

export function parseFrontmatter(text: string): Record<string, string> {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return {};
  const out: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

const INTERVIEW_LEVEL_IDS = ["junior", "middle", "senior"];
const INTERVIEW_ID_PREFIX: Record<string, string> = { junior: "J", middle: "M", senior: "S" };

/**
 * Файл вопросов к собеседованию (content/interview/<уровень>.json).
 * chapters — названия глав теории по модулям: ссылка «где в курсе» должна вести на существующую главу.
 */
export function validateInterview(file: string, data: unknown, chapters: Map<string, Set<string>>): ValidationError[] {
  const errs: ValidationError[] = [];
  const err = (path: string, message: string) => errs.push({ file, path, message });
  if (!isObj(data)) return [{ file, path: "", message: "файл вопросов должен быть объектом" }];
  if (!INTERVIEW_LEVEL_IDS.includes(data.level as string)) err("level", `уровень должен быть одним из: ${INTERVIEW_LEVEL_IDS.join(", ")}`);
  if (!isNonEmptyString(data.title)) err("title", "нет названия уровня");
  if (!isNonEmptyString(data.description)) err("description", "нет описания уровня");
  if (data.reviewStatus !== "draft" && data.reviewStatus !== "reviewed") err("reviewStatus", "допустимо: draft или reviewed");
  if (!Array.isArray(data.topics) || data.topics.length === 0) {
    err("topics", "нужна хотя бы одна тема");
    return errs;
  }
  const prefix = INTERVIEW_ID_PREFIX[data.level as string];
  const ids = new Set<string>();
  data.topics.forEach((t: unknown, ti: number) => {
    const tp = `topics.${ti}`;
    if (!isObj(t)) return err(tp, "тема должна быть объектом");
    if (!isNonEmptyString(t.id)) err(`${tp}.id`, "нет идентификатора темы");
    if (!isNonEmptyString(t.title)) err(`${tp}.title`, "нет названия темы");
    if (!Array.isArray(t.questions) || t.questions.length === 0) return err(`${tp}.questions`, "в теме нужен хотя бы один вопрос");
    t.questions.forEach((q: unknown, qi: number) => {
      const qp = `${tp}.questions.${qi}`;
      if (!isObj(q)) return err(qp, "вопрос должен быть объектом");
      if (!isNonEmptyString(q.id)) err(`${qp}.id`, "нет идентификатора вопроса");
      else {
        if (ids.has(q.id)) err(`${qp}.id`, `идентификатор «${q.id}» повторяется`);
        ids.add(q.id);
        if (prefix && !q.id.startsWith(`${prefix}-`)) err(`${qp}.id`, `идентификатор должен начинаться с «${prefix}-»`);
      }
      if (!isNonEmptyString(q.question)) err(`${qp}.question`, "нет текста вопроса");
      if (!isNonEmptyString(q.answer)) err(`${qp}.answer`, "нет ответа");
      if (!isNonEmptyString(q.details)) err(`${qp}.details`, "нет развёрнутого разбора");
      if (
        !Array.isArray(q.followUps) ||
        q.followUps.length === 0 ||
        !q.followUps.every((f: unknown) => isObj(f) && isNonEmptyString(f.q) && isNonEmptyString(f.a))
      )
        err(`${qp}.followUps`, "нужен хотя бы один уточняющий вопрос с ответом (q, a)");
      if (!Array.isArray(q.refs) || q.refs.length === 0) {
        err(`${qp}.refs`, "нужна хотя бы одна ссылка на главу курса");
      } else {
        q.refs.forEach((r: unknown, ri: number) => {
          if (!isObj(r) || !isNonEmptyString(r.module) || !isNonEmptyString(r.chapter))
            return err(`${qp}.refs.${ri}`, "у ссылки нужны module и chapter");
          if (!chapters.get(r.module)?.has(r.chapter))
            err(`${qp}.refs.${ri}`, `в модуле ${r.module} нет главы «${r.chapter}»`);
        });
      }
    });
  });
  return errs;
}
