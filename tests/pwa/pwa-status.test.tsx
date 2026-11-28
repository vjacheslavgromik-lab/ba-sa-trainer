// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Подменяем виртуальный модуль плагина: состояниями управляет тест.
const state = { offlineReady: false, needRefresh: false };
const setOfflineReady = vi.fn();
const setNeedRefresh = vi.fn();
const updateServiceWorker = vi.fn();
vi.mock("virtual:pwa-register/react", () => ({
  useRegisterSW: () => ({
    offlineReady: [state.offlineReady, setOfflineReady],
    needRefresh: [state.needRefresh, setNeedRefresh],
    updateServiceWorker,
  }),
}));

import PwaStatus from "../../src/pwa/PwaStatus";

beforeEach(() => {
  cleanup();
  state.offlineReady = false;
  state.needRefresh = false;
  setOfflineReady.mockReset();
  setNeedRefresh.mockReset();
  updateServiceWorker.mockReset();
});

describe("статус офлайн-режима", () => {
  it("по умолчанию ничего не показывает", () => {
    render(<PwaStatus />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("после первой загрузки сообщает, что приложение работает без сети; «Закрыть» скрывает сообщение", async () => {
    state.offlineReady = true;
    render(<PwaStatus />);
    expect(screen.getByRole("status").textContent).toContain("Приложение готово к работе без сети");
    await userEvent.click(screen.getByRole("button", { name: "Закрыть" }));
    expect(setOfflineReady).toHaveBeenCalledWith(false);
  });

  it("при выходе новой версии предлагает обновить; «Обновить» запускает обновление с перезагрузкой", async () => {
    state.needRefresh = true;
    render(<PwaStatus />);
    expect(screen.getByRole("status").textContent).toContain("Доступна новая версия");
    await userEvent.click(screen.getByRole("button", { name: "Обновить" }));
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it("«Позже» скрывает предложение и не обновляет приложение", async () => {
    state.needRefresh = true;
    render(<PwaStatus />);
    await userEvent.click(screen.getByRole("button", { name: "Позже" }));
    expect(setNeedRefresh).toHaveBeenCalledWith(false);
    expect(updateServiceWorker).not.toHaveBeenCalled();
  });

  it("предложение об обновлении важнее сообщения о готовности: показывается только оно", () => {
    state.offlineReady = true;
    state.needRefresh = true;
    render(<PwaStatus />);
    expect(screen.getByRole("status").textContent).toContain("Доступна новая версия");
    expect(screen.queryByText(/готово к работе без сети/)).toBeNull();
  });
});
