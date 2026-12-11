# Новые функции через Spec Kit

С декабря 2026 года новые функции ведутся по методике Spec-Driven Development с помощью
[GitHub Spec Kit](https://github.com/github/spec-kit) (Specify CLI 1.5.0, интеграция Claude Code).
Завершённые спринты S1–S14 остаются в `docs/sprint-status.md` и задним числом не переписываются.

## Что лежит в репозитории

| Путь | Что это |
|---|---|
| `.specify/memory/constitution.md` | Конституция проекта: принципы, которые проверяются в каждом плане и PR |
| `.specify/templates/` | Шаблоны спецификации, плана, задач и чек-листа |
| `.specify/scripts/bash/` | Скрипты, которые вызывают команды Spec Kit |
| `.claude/skills/speckit-*` | Команды Spec Kit для Claude Code |
| `specs/<NNN>-<имя>/` | Артефакты конкретной функции (появляются после `/speckit-specify`) |

## Порядок работы над функцией

Команды запускаются в чате Claude Code в корне репозитория, по одной, с проверкой результата
перед следующим шагом. В Claude Code команды Spec Kit пишутся через дефис: `/speckit-plan`
(в документации других агентов встречается `/speckit.plan` — это то же самое).

1. Ветка: `git switch -c s<N>-<кратко>` (Spec Kit сам ветки не создаёт).
2. `/speckit-specify <что и зачем строим>` — спецификация: пользовательские истории, требования,
   критерии приёмки. Без стека и реализации. Результат: `specs/<NNN>-<имя>/spec.md`.
3. `/speckit-clarify` (по желанию) — вопросы по неясным местам, ответы записываются в спецификацию.
4. `/speckit-plan <технические указания>` — план: стек, модель данных, контракты, Constitution Check.
5. `/speckit-checklist` (по желанию) — чек-лист качества требований.
6. `/speckit-tasks` — список задач с зависимостями.
7. `/speckit-analyze` (по желанию) — сверка спецификации, плана и задач между собой и с конституцией.
8. `/speckit-implement` — реализация по задачам, затем `/speckit-converge`, пока не будет `Converged`.
9. Проверки как в CI: `npm run lint`, `npx tsc -b`, `npm run validate:content`, `npx vitest run`,
   `npx vite build`.
10. Строка в `docs/sprint-status.md` со ссылкой на PR и папку `specs/<NNN>-<имя>/`, затем PR.
    Слияние в `main` — только после подтверждения Славы (каждое слияние деплоится на GitHub Pages).

Мелкие правки контента и исправления ошибок можно делать без полного цикла.

## Пример

```text
/speckit-specify Ученик видит на странице «Прогресс» сводку по каждому модулю: сколько кейсов пройдено и какой средний результат проверки теории. Нужно, чтобы видеть, где отстаёшь.
/speckit-plan Без новых зависимостей. Данные берём из текущего прогресса в localStorage, schemaVersion не меняем. Компоненты shadcn/ui.
/speckit-tasks
/speckit-implement
```

## Обновление Spec Kit

```bash
uv tool install specify-cli            # или uv tool upgrade specify-cli
specify init --here --force --integration claude --script sh
```

Перед коммитом посмотрите `git diff`: обновление не должно затирать конституцию и спецификации.
