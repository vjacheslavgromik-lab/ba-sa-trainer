import { NavLink, Outlet, useLocation, useParams } from "react-router-dom";
import { MODULES_WITH_TRAINER, findModule, isModulePublished } from "../../data/modules";
import { getCases, hasTheory } from "../../content/loader";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ModuleNav } from "./ModuleNav";

const TABS = [
  { to: "theory", label: "Теория", key: "theory" },
  { to: "cases", label: "Кейсы", key: "cases" },
  { to: "trainers", label: "Тренажёры", key: "trainers" },
] as const;

export default function ModulePage() {
  const { id } = useParams();
  const module = findModule(id);
  const { pathname } = useLocation();
  if (!module) {
    return (
      <section>
        <h1>Модуль не найден</h1>
        <p>Проверьте ссылку или вернитесь к списку модулей.</p>
        <NavLink to="/modules">К списку модулей</NavLink>
      </section>
    );
  }
  // Раздел без содержимого помечается «В разработке», теория при этом остаётся доступной (US-8.4).
  const available = {
    theory: hasTheory(module.id),
    cases: getCases(module.id).length > 0,
    trainers: MODULES_WITH_TRAINER.includes(module.id),
  };
  const lastSegment = pathname.split("/").pop() ?? "";
  const tab = TABS.some((t) => t.to === lastSegment) ? lastSegment : "theory";
  return (
    <section aria-labelledby="module-title">
      <ModuleNav moduleId={module.id} tab={tab} label="Переход между модулями вверху страницы" variant="top" />
      <header className="module-head">
        <p className="eyebrow">{module.id === "final" ? "Итог курса" : `Модуль ${module.number}`}</p>
        <h1 id="module-title">{module.title}</h1>
        <p className="lead">{module.result}</p>
        <p className="flex flex-wrap gap-2">
          {!isModulePublished(module) && <Badge tone="planned">Модуль в разработке</Badge>}
          {module.slice && <Badge tone="info">Срез</Badge>}
          <Badge tone="planned">Волна {module.wave}</Badge>
        </p>
      </header>
      <nav aria-label="Разделы модуля" className="tabs">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            className={({ isActive }) =>
              cn(
                "-mb-px border-b-2 px-4 no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]",
                isActive
                  ? "border-[var(--accent-primary)] font-semibold text-[var(--accent-primary)]"
                  : "border-transparent text-[var(--text-secondary)]",
              )
            }
          >
            {t.label}
            {!available[t.key] && <span className="tabs__soon">В разработке</span>}
          </NavLink>
        ))}
      </nav>
      <div className="module-body">
        <Outlet />
      </div>
      <ModuleNav moduleId={module.id} tab={tab} label="Переход между модулями внизу страницы" />
    </section>
  );
}
