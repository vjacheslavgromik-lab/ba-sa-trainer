// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../src/app/App";

beforeEach(() => {
  cleanup();
  window.location.hash = "#/";
});

describe("Раздел «Собеседование»", () => {
  it("в основной навигации есть ссылка, /interview открывает уровень Junior", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Основная навигация" });
    await userEvent.click(within(nav).getByRole("link", { name: "Собеседование" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Вопросы к собеседованию BA и SA" })).toBeTruthy();
    expect(window.location.hash).toBe("#/interview/junior");
    expect(await screen.findByRole("heading", { level: 2, name: "Инженерия требований" })).toBeTruthy();
  });

  it("вопрос раскрывается: короткий ответ, разбор, уточняющие вопросы и ссылка на главу курса", async () => {
    window.location.hash = "#/interview/junior";
    render(<App />);
    const first = await screen.findByRole("heading", { level: 3, name: /BA и SA|бизнес-аналитик/i });
    const details = first.closest("details")!;
    expect(within(details).queryByRole("heading", { name: "Разбор для подготовки" })).toBeNull();
    await userEvent.click(first);
    expect(within(details).getByRole("heading", { level: 4, name: "Короткий ответ" })).toBeTruthy();
    expect(within(details).getByRole("heading", { level: 4, name: "Разбор для подготовки" })).toBeTruthy();
    expect(within(details).getByRole("heading", { level: 4, name: "Уточняющие вопросы" })).toBeTruthy();
    const link = within(details).getAllByRole("link")[0];
    expect(link.getAttribute("href")).toMatch(/^#\/modules\/[0-9a-z]+\/theory$/);
  });

  it("переключение уровней и поиск по вопросам", async () => {
    window.location.hash = "#/interview/middle";
    render(<App />);
    const levels = screen.getByRole("navigation", { name: "Уровни" });
    expect(within(levels).getByRole("link", { name: "Middle" }).getAttribute("aria-current")).toBe("page");
    await screen.findByRole("heading", { level: 2, name: /Интеграции/ });
    await userEvent.type(screen.getByLabelText("Поиск по вопросам"), "POST /orders");
    const found = screen.getAllByRole("heading", { level: 3 });
    expect(found.length).toBeGreaterThanOrEqual(1);
    expect(found.some((h) => /заказ/i.test(h.textContent ?? ""))).toBe(true);
    await userEvent.clear(screen.getByLabelText("Поиск по вопросам"));
    await userEvent.type(screen.getByLabelText("Поиск по вопросам"), "zzzнетткогозапроса");
    expect(screen.getByRole("status").textContent).toMatch(/вопросов нет/);
  });

  it("«Раскрыть все» открывает все вопросы уровня, неизвестный уровень ведёт на Junior", async () => {
    window.location.hash = "#/interview/senior";
    render(<App />);
    await screen.findByRole("heading", { level: 2, name: /Безопасность/ });
    await userEvent.click(screen.getByRole("button", { name: "Раскрыть все" }));
    const opened = document.querySelectorAll("details.interview-q[open]");
    expect(opened.length).toBe(document.querySelectorAll("details.interview-q").length);
    expect(screen.getAllByRole("heading", { level: 4, name: "Разбор для подготовки" }).length).toBe(opened.length);
    cleanup();
    window.location.hash = "#/interview/lead";
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "Вопросы к собеседованию BA и SA" });
    expect(window.location.hash).toBe("#/interview/junior");
  });
});
