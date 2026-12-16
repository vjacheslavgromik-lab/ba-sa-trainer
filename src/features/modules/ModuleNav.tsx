import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeftIcon, ArrowRightIcon } from "../../shared/ui/icons";
import { moduleLabel, neighbours } from "../../data/modules";

interface Props {
  moduleId: string;
  /** Вкладка, на которой пользователь сейчас: theory, cases или trainers. Её сохраняют при переходе. */
  tab: string;
  /** Подпись области навигации: на странице две такие области, вверху и внизу. */
  label: string;
  /** top — компактная строка ссылок над заголовком, bottom — крупные кнопки в конце страницы. */
  variant?: "top" | "bottom";
}

function toTop() {
  // Хеш-маршрутизатор не прокручивает страницу сам, поэтому возвращаем её к началу вручную.
  document.documentElement.scrollTop = 0;
}

export function ModuleNav({ moduleId, tab, label, variant = "bottom" }: Props) {
  const { prev, next } = neighbours(moduleId);
  if (variant === "top") {
    // Имя ссылки то же, что у нижних кнопок; на узком экране длинное название обрезается многоточием.
    return (
      <nav aria-label={label} className="module-nav module-nav--top">
        {prev ? (
          <Link to={`/modules/${prev.id}/${tab}`} onClick={toTop}>
            <ArrowLeftIcon size={16} /> <span className="module-nav__name">Назад: {moduleLabel(prev)}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={`/modules/${next.id}/${tab}`} onClick={toTop}>
            <span className="module-nav__name">Вперёд: {moduleLabel(next)}</span> <ArrowRightIcon size={16} />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    );
  }
  return (
    <nav aria-label={label} className="module-nav module-nav--bottom">
      {prev ? (
        <Button asChild variant="secondary" className="module-nav__link">
          <Link to={`/modules/${prev.id}/${tab}`} onClick={toTop}>
            <ArrowLeftIcon size={16} /> Назад: {moduleLabel(prev)}
          </Link>
        </Button>
      ) : (
        <span />
      )}
      {next ? (
        <Button asChild variant="secondary" className="module-nav__link">
          <Link to={`/modules/${next.id}/${tab}`} onClick={toTop}>
            Вперёд: {moduleLabel(next)} <ArrowRightIcon size={16} />
          </Link>
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
