// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, within, cleanup } from "@testing-library/react";
import App from "../../src/app/App";
import { MODULES, isModulePublished } from "../../src/data/modules";

if (!("ResizeObserver" in globalThis)) {
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

beforeEach(() => {
  cleanup();
});

describe("Пересмотр дизайна: главная, шапка, список модулей", () => {
  it("на главной есть основное действие, ссылка на прогресс и три шага модуля", async () => {
    window.location.hash = "#/";
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Освойте системный анализ по шагам" });
    expect(screen.getByRole("link", { name: "Перейти к модулям" }).getAttribute("href")).toBe("#/modules");
    expect(screen.getByRole("link", { name: "Мой прогресс" }).getAttribute("href")).toBe("#/progress");
    const steps = screen.getByRole("list", { name: "Как устроен модуль" });
    expect(within(steps).getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Теория",
      "Кейсы",
      "Тренажёры",
    ]);
  });

  it("в шапке логотип ведёт на главную, а текущий раздел отмечен", async () => {
    window.location.hash = "#/progress";
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Прогресс" });
    expect(screen.getByRole("link", { name: "BA → System Analyst, на главную" }).getAttribute("href")).toBe("#/");
    const nav = screen.getByRole("navigation", { name: "Основная навигация" });
    expect(within(nav).getByRole("link", { name: "Прогресс" }).getAttribute("aria-current")).toBe("page");
    expect(within(nav).getByRole("link", { name: "Главная" }).getAttribute("aria-current")).toBeNull();
  });

  it("список модулей показывает счётчик доступных и приглушает модули в разработке", async () => {
    window.location.hash = "#/modules";
    render(<App />);
    const list = await screen.findByRole("list");
    const published = MODULES.filter((m) => isModulePublished(m)).length;
    expect(screen.getByText(`Доступно ${published} из ${MODULES.length}`)).toBeTruthy();
    const drafts = within(list).getAllByRole("link").filter((a) => a.classList.contains("module-card--draft"));
    expect(drafts).toHaveLength(MODULES.length - published);
  });
});
