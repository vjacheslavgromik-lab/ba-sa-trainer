import { lazy, Suspense } from "react";
import { HashRouter, Link, Navigate, NavLink, Route, Routes } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BookIcon, BriefcaseIcon, WrenchIcon, LogoMark } from "../shared/ui/icons";
import ModulesPage from "../features/modules/ModulesPage";
import ModulePage from "../features/modules/ModulePage";
import TheoryView from "../features/modules/TheoryView";
import CasesView from "../features/modules/CasesView";
import TrainersView from "../features/modules/TrainersView";
import ProgressPage from "../features/progress/ProgressPage";
import InterviewPage from "../features/interview/InterviewPage";
import SignInForm from "../features/auth/SignInForm";
import { useAuth } from "../features/auth/authContext";
import PwaStatus from "../pwa/PwaStatus";

const AdminPage = lazy(() => import("../features/admin/AdminPage"));

const STEPS = [
  { icon: <BookIcon />, title: "Теория", text: "Короткие главы со ссылками на книги и стандарты." },
  { icon: <BriefcaseIcon />, title: "Кейсы", text: "Сначала вопросы по теории, при 75% верных открывается практика." },
  { icon: <WrenchIcon />, title: "Тренажёры", text: "SQL, ER-диаграммы, OpenAPI и Postman с автопроверкой." },
];

function Home() {
  return (
    <section aria-labelledby="home-title">
      <div className="hero">
        <p className="eyebrow">Курс для бизнес-аналитиков</p>
        <h1 id="home-title">Освойте системный анализ по шагам</h1>
        <p className="lead">Выберите модуль в любом порядке. Прогресс сохраняется в этом браузере.</p>
        <div className="hero__actions">
          <Button asChild className="h-11 px-5 text-base">
            <Link to="/modules">Перейти к модулям</Link>
          </Button>
          <Button asChild variant="secondary" className="h-11 px-5 text-base">
            <Link to="/interview">Подготовка к собеседованию</Link>
          </Button>
          <Button asChild variant="secondary" className="h-11 px-5 text-base">
            <Link to="/progress">Мой прогресс</Link>
          </Button>
        </div>
      </div>
      <ol className="steps" aria-label="Как устроен модуль">
        {STEPS.map((s) => (
          <li key={s.title}>
            <span className="steps__icon">{s.icon}</span>
            <h2>{s.title}</h2>
            <p>{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function App() {
  const auth = useAuth();
  return (
    <HashRouter>
      <a className="skip-link" href="#main">Перейти к содержимому</a>
      <header className="app-header">
        <Link to="/" className="app-header__brand" aria-label="BA → System Analyst, на главную">
          <LogoMark className="app-header__logo" />
          <span className="app-header__brand-full">BA → System Analyst</span>
          <span className="app-header__brand-short">BA → SA</span>
        </Link>
        <nav aria-label="Основная навигация">
          <NavLink to="/" end>Главная</NavLink>
          <NavLink to="/modules">Модули</NavLink>
          <NavLink to="/interview">Собеседование</NavLink>
          <NavLink to="/progress">Прогресс</NavLink>
          {auth?.isAdmin && <NavLink to="/admin">Доступ</NavLink>}
          {auth?.email && (
            <button type="button" className="app-header__exit" title={auth.email} onClick={() => void auth.backend.signOut()}>
              Выйти
            </button>
          )}
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/modules" element={<ModulesPage />} />
          <Route path="/modules/:id" element={<ModulePage />}>
            <Route index element={<Navigate to="theory" replace />} />
            <Route path="theory" element={<TheoryView />} />
            <Route path="cases" element={<CasesView />} />
            <Route path="trainers" element={<TrainersView />} />
          </Route>
          <Route path="/interview" element={<Navigate to="/interview/junior" replace />} />
          <Route path="/interview/:level" element={<InterviewPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          {auth?.isAdmin && (
            <Route
              path="/admin"
              element={
                <Suspense fallback={<p role="status">Загрузка…</p>}>
                  <AdminPage backend={auth.backend} loginRequired={auth.loginRequired} />
                </Suspense>
              }
            />
          )}
          {/* Вход отключён для всех: администратор входит здесь, чтобы открыть раздел «Доступ». */}
          {auth && !auth.email && (
            <Route
              path="/admin"
              element={
                <section className="panel auth-card" aria-labelledby="admin-login-title">
                  <h1 id="admin-login-title">Вход администратора</h1>
                  <SignInForm backend={auth.backend} />
                </section>
              }
            />
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <PwaStatus />
    </HashRouter>
  );
}
