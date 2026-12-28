import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Navigate, useParams } from "react-router-dom";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { findModule, moduleLabel } from "../../data/modules";
import {
  INTERVIEW_LEVELS,
  countQuestions,
  isInterviewLevel,
  loadInterviewLevel,
  type InterviewLevel,
  type InterviewQuestion,
  type InterviewLevelId,
} from "../../content/interview";

// Заголовок вопроса — h3, подзаголовки блоков — h4, поэтому заголовки внутри Markdown сдвигаются ниже.
const MD: Components = {
  h1: ({ children }) => <h5>{children}</h5>,
  h2: ({ children }) => <h5>{children}</h5>,
  h3: ({ children }) => <h5>{children}</h5>,
  h4: ({ children }) => <h6>{children}</h6>,
};

function Md({ text }: { text: string }) {
  return (
    <Markdown remarkPlugins={[remarkGfm]} components={MD}>
      {text}
    </Markdown>
  );
}

function goTo(id: string) {
  // Ссылка вида #id сломала бы маршрутизацию по хешу, поэтому прокручиваем программно.
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function QuestionBody({ q }: { q: InterviewQuestion }) {
  return (
    <div className="interview-q__body theory">
      <h4>Короткий ответ</h4>
      <Md text={q.answer} />
      <h4>Разбор для подготовки</h4>
      <Md text={q.details} />
      <h4>Уточняющие вопросы</h4>
      <dl className="interview-followups">
        {q.followUps.map((f, i) => (
          <div key={i}>
            <dt>{f.q}</dt>
            <dd>
              <Md text={f.a} />
            </dd>
          </div>
        ))}
      </dl>
      <h4>Где изучить в курсе</h4>
      <ul>
        {q.refs.map((r) => {
          const m = findModule(r.module);
          return (
            <li key={`${r.module}-${r.chapter}`}>
              <Link to={`/modules/${r.module}/theory`}>{m ? moduleLabel(m) : `Модуль ${r.module}`}</Link>, глава «{r.chapter}»
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function matches(q: InterviewQuestion, query: string): boolean {
  if (!query) return true;
  const needle = query.toLowerCase();
  return q.question.toLowerCase().includes(needle) || q.answer.toLowerCase().includes(needle);
}

function LevelView({ level }: { level: InterviewLevel }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const q = query.trim();
  const topics = useMemo(
    () => level.topics.map((t) => ({ ...t, questions: t.questions.filter((x) => matches(x, q)) })).filter((t) => t.questions.length > 0),
    [level, q],
  );
  const visibleIds = topics.flatMap((t) => t.questions.map((x) => x.id));
  const allOpen = visibleIds.length > 0 && visibleIds.every((id) => open.has(id));
  const toggle = (id: string, isOpen: boolean) =>
    setOpen((prev) => {
      if (prev.has(id) === isOpen) return prev;
      const next = new Set(prev);
      if (isOpen) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <>
      <p className="lead">{level.description}</p>
      <p className="flex flex-wrap gap-2">
        <Badge tone="info">Вопросов: {countQuestions(level)}</Badge>
        {level.reviewStatus === "draft" && <Badge tone="planned">Черновик, ждёт рецензии</Badge>}
      </p>
      <div className="interview-tools">
        <div className="interview-search">
          <Label htmlFor="interview-search">Поиск по вопросам</Label>
          <Input id="interview-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Например, идемпотентность" />
        </div>
        <Button type="button" variant="secondary" onClick={() => setOpen(allOpen ? new Set() : new Set(visibleIds))} disabled={visibleIds.length === 0}>
          {allOpen ? "Свернуть все" : "Раскрыть все"}
        </Button>
      </div>
      {topics.length === 0 ? (
        <p role="status" className="muted">По запросу «{q}» вопросов нет.</p>
      ) : (
        <>
          <nav aria-label="Темы" className="theory-toc">
            <h2>Темы</h2>
            <ol>
              {topics.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => goTo(`topic-${t.id}`)}>
                    {t.title} ({t.questions.length})
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          {topics.map((t) => (
            <section key={t.id} aria-labelledby={`topic-${t.id}`} className="interview-topic">
              <h2 id={`topic-${t.id}`}>{t.title}</h2>
              {t.questions.map((x) => {
                const isOpen = open.has(x.id);
                return (
                  <details key={x.id} className="interview-q" open={isOpen} onToggle={(e) => toggle(x.id, e.currentTarget.open)}>
                    <summary>
                      <h3>{x.question}</h3>
                    </summary>
                    {isOpen && <QuestionBody q={x} />}
                  </details>
                );
              })}
            </section>
          ))}
        </>
      )}
    </>
  );
}

export default function InterviewPage() {
  const { level: levelParam } = useParams();
  const levelId: InterviewLevelId | undefined = isInterviewLevel(levelParam) ? levelParam : undefined;
  const [loaded, setLoaded] = useState<InterviewLevel | null>(null);
  const [failed, setFailed] = useState<InterviewLevelId | null>(null);

  useEffect(() => {
    if (!levelId) return;
    let cancelled = false;
    loadInterviewLevel(levelId).then(
      (data) => {
        if (!cancelled) setLoaded(data);
      },
      () => {
        if (!cancelled) setFailed(levelId);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [levelId]);

  if (!levelId) return <Navigate to="/interview/junior" replace />;

  return (
    <section aria-labelledby="interview-title">
      <header className="page-head">
        <p className="eyebrow">Подготовка к собеседованию</p>
        <h1 id="interview-title">Вопросы к собеседованию BA и SA</h1>
        <p className="muted">
          Вопросы по уровням Junior, Middle и Senior. У каждого вопроса короткий ответ, разбор для подготовки, уточняющие вопросы и ссылки на главы курса.
        </p>
      </header>
      <nav aria-label="Уровни" className="tabs">
        {INTERVIEW_LEVELS.map((l) => (
          <NavLink
            key={l.id}
            to={`/interview/${l.id}`}
            className={({ isActive }) =>
              cn(
                "-mb-px border-b-2 px-4 no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                isActive
                  ? "border-[var(--accent-primary)] font-semibold text-[var(--accent-primary)]"
                  : "border-transparent text-[var(--text-secondary)]",
              )
            }
          >
            {l.title}
          </NavLink>
        ))}
      </nav>
      <div className="module-body">
        {failed === levelId ? (
          <p role="alert" className="feedback feedback--bad">Не удалось загрузить вопросы. Проверьте соединение и обновите страницу.</p>
        ) : !loaded || loaded.level !== levelId ? (
          <p role="status" className="muted">Загрузка вопросов…</p>
        ) : (
          <LevelView key={levelId} level={loaded} />
        )}
      </div>
    </section>
  );
}
