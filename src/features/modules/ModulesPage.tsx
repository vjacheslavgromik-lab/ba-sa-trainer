import { Link } from "react-router-dom";
import { MODULES, PUBLISHED_WAVES, isModulePublished } from "../../data/modules";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function ModulesPage() {
  const publishedCount = MODULES.filter((m) => isModulePublished(m)).length;
  return (
    <section aria-labelledby="modules-title">
      <div className="page-head">
        <h1 id="modules-title">Модули</h1>
        <p className="lead">
          Выбирайте модули в любом порядке. Модули выходят волнами: опубликованы волны {PUBLISHED_WAVES.join(", ")}, остальные
          помечены «В разработке».
        </p>
        <p className="muted">
          Доступно {publishedCount} из {MODULES.length}
        </p>
      </div>
      <ul className="module-grid">
        {MODULES.map((m) => {
          const published = isModulePublished(m);
          return (
            <li key={m.id}>
              <Link className={cn("module-card", !published && "module-card--draft")} to={`/modules/${m.id}`}>
                <span className="module-card__number">{m.id === "final" ? "Итог курса" : `Модуль ${m.number}`}</span>
                <span className="module-card__title">{m.title}</span>
                <span className="module-card__result">{m.result}</span>
                <span className="module-card__meta">
                  {published ? <Badge tone="success">Доступен</Badge> : <Badge tone="planned">В разработке</Badge>}
                  {m.slice && <Badge tone="info">Срез</Badge>}
                  <Badge tone="planned">Волна {m.wave}</Badge>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
