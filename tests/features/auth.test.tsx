// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../../src/app/App";
import Root from "../../src/App";
import AuthGate from "../../src/features/auth/AuthGate";
import { isEmail, normalizeEmail } from "../../src/features/auth/email";
import { AuthError, type Access, type AllowedEmail, type AuthBackend } from "../../src/features/auth/types";

// Тесты не обращаются к настоящему проекту Firebase.
vi.mock("../../src/features/auth/firebaseConfig", () => ({ firebaseConfig: null, USE_EMULATOR: false }));

/** Сервер доступа в памяти: повторяет поведение firestore.rules, нужное интерфейсу. */
function fakeBackend(initial: AllowedEmail[], signedInAs?: string, required = true) {
  let loginRequired = required;
  const emails = new Map(initial.map((e) => [e.email, e]));
  let current = signedInAs;
  let onAccess: (a: Access) => void = () => {};
  let onList: (l: AllowedEmail[]) => void = () => {};
  const emit = () => {
    const me = current ? emails.get(current) : undefined;
    if (me) onAccess({ kind: "granted", email: me.email, isAdmin: me.role === "admin", loginRequired });
    else if (!loginRequired) onAccess({ kind: "open" });
    else onAccess(current ? { kind: "revoked", email: current } : { kind: "signedOut" });
    onList([...emails.values()]);
  };
  const backend: AuthBackend = {
    watchAccess(cb) {
      onAccess = cb;
      emit();
      return () => {};
    },
    async signIn(email) {
      if (!emails.has(email)) throw new AuthError("denied");
      current = email;
      emit();
    },
    async signOut() {
      current = undefined;
      emit();
    },
    watchEmails(cb) {
      onList = cb;
      emit();
      return () => {
        onList = () => {};
      };
    },
    async addEmail(email) {
      if (emails.has(email)) throw new AuthError("exists");
      emails.set(email, { email, role: "user" });
      emit();
    },
    async setLoginRequired(value) {
      loginRequired = value;
      emit();
    },
    async removeEmail(email) {
      emails.delete(email);
      emit();
    },
  };
  return { backend, emails };
}

const ADMIN: AllowedEmail = { email: "admin@example.com", role: "admin" };
const ANNA: AllowedEmail = { email: "anna@example.com", role: "user" };

function renderGate(backend: AuthBackend) {
  const load = () => Promise.resolve(backend);
  render(
    <AuthGate loadBackend={load}>
      <App />
    </AuthGate>,
  );
}

beforeEach(() => {
  window.location.hash = "#/";
});
afterEach(cleanup);

describe("Вход по email (US-16.1)", () => {
  it("без входа показывает только форму", async () => {
    renderGate(fakeBackend([ANNA]).backend);
    expect(await screen.findByRole("heading", { name: "Вход в тренажёр" })).toBeTruthy();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("впускает адрес из списка, не различая регистр и пробелы", async () => {
    const user = userEvent.setup();
    renderGate(fakeBackend([ANNA]).backend);
    await user.type(await screen.findByLabelText("Email"), " Anna@Example.com ");
    await user.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByRole("link", { name: "Модули" })).toBeTruthy();
  });

  it("не впускает адрес не из списка", async () => {
    const user = userEvent.setup();
    renderGate(fakeBackend([ANNA]).backend);
    await user.type(await screen.findByLabelText("Email"), "stranger@example.com");
    await user.click(screen.getByRole("button", { name: "Войти" }));
    expect((await screen.findByRole("alert")).textContent).toContain("не открыт");
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("не отправляет неполный адрес", async () => {
    const user = userEvent.setup();
    const { backend } = fakeBackend([ANNA]);
    const signIn = vi.spyOn(backend, "signIn");
    renderGate(backend);
    await user.type(await screen.findByLabelText("Email"), "anna@");
    await user.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("закрывает открытое приложение, когда адрес удалили", async () => {
    const { backend } = fakeBackend([ANNA], ANNA.email);
    renderGate(backend);
    await screen.findByRole("link", { name: "Модули" });
    await act(() => backend.removeEmail(ANNA.email));
    expect(screen.getByRole("heading", { name: "Доступ закрыт" })).toBeTruthy();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("кнопка «Выйти» возвращает к форме входа", async () => {
    const user = userEvent.setup();
    renderGate(fakeBackend([ANNA], ANNA.email).backend);
    await user.click(await screen.findByRole("button", { name: "Выйти" }));
    expect(await screen.findByRole("heading", { name: "Вход в тренажёр" })).toBeTruthy();
  });

  it("при ошибке загрузки не открывает приложение", async () => {
    const load = () => Promise.reject(new Error("нет сети"));
    render(
      <AuthGate loadBackend={load}>
        <App />
      </AuthGate>,
    );
    expect(await screen.findByRole("heading", { name: "Не удалось проверить доступ" })).toBeTruthy();
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});

describe("Администрирование (US-16.2, US-16.3)", () => {
  it("обычному пользователю раздел недоступен", async () => {
    window.location.hash = "#/admin";
    renderGate(fakeBackend([ADMIN, ANNA], ANNA.email).backend);
    expect(await screen.findByRole("link", { name: "Модули" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Доступ" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Доступ" })).toBeNull();
  });

  it("добавляет и удаляет email", async () => {
    const user = userEvent.setup();
    const { backend, emails } = fakeBackend([ADMIN], ADMIN.email);
    renderGate(backend);
    await user.click(await screen.findByRole("link", { name: "Доступ" }));

    await user.type(await screen.findByLabelText("Новый email"), "New@Example.com");
    await user.click(screen.getByRole("button", { name: "Добавить" }));
    expect(await screen.findByText("new@example.com")).toBeTruthy();

    await user.click(await screen.findByRole("button", { name: "Удалить new@example.com" }));
    expect(emails.has("new@example.com")).toBe(true);
    await user.click(screen.getByRole("button", { name: "Подтвердить удаление new@example.com" }));
    await waitFor(() => expect(emails.has("new@example.com")).toBe(false));
  });

  it("не добавляет адрес повторно и не даёт изменить администратора", async () => {
    window.location.hash = "#/admin";
    const user = userEvent.setup();
    renderGate(fakeBackend([ADMIN, ANNA], ADMIN.email).backend);
    await user.type(await screen.findByLabelText("Новый email"), ANNA.email);
    await user.click(screen.getByRole("button", { name: "Добавить" }));
    expect((await screen.findByRole("alert")).textContent).toContain("уже есть");
    expect(screen.queryByRole("button", { name: /admin@example\.com/ })).toBeNull();
  });
});

describe("Общий переключатель входа (US-16.3)", () => {
  it("вход отключён: приложение открыто всем, как без входа", async () => {
    renderGate(fakeBackend([ADMIN], undefined, false).backend);
    expect(await screen.findByRole("link", { name: "Модули" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Доступ" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Выйти" })).toBeNull();
  });

  it("администратор отключает и снова включает вход", async () => {
    window.location.hash = "#/admin";
    const user = userEvent.setup();
    renderGate(fakeBackend([ADMIN], ADMIN.email).backend);
    await user.click(await screen.findByRole("button", { name: "Отключить вход" }));
    expect(await screen.findByRole("heading", { name: "Вход по email отключён" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Включить вход" }));
    expect(await screen.findByRole("heading", { name: "Вход по email включён" })).toBeTruthy();
  });

  it("включение закрывает приложение тем, кто не вошёл", async () => {
    const { backend } = fakeBackend([ADMIN], undefined, false);
    renderGate(backend);
    await screen.findByRole("link", { name: "Модули" });
    await act(() => backend.setLoginRequired(true));
    expect(screen.getByRole("heading", { name: "Вход в тренажёр" })).toBeTruthy();
  });

  it("при отключённом входе администратор входит через #/admin", async () => {
    window.location.hash = "#/admin";
    const user = userEvent.setup();
    renderGate(fakeBackend([ADMIN], undefined, false).backend);
    await user.type(await screen.findByLabelText("Email"), ADMIN.email);
    await user.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByRole("button", { name: "Включить вход" })).toBeTruthy();
  });
});

describe("Вход не настроен", () => {
  it("без контекста входа в шапке нет «Доступ» и «Выйти»", async () => {
    render(<App />);
    expect(await screen.findByRole("link", { name: "Модули" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Доступ" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Выйти" })).toBeNull();
  });

  it("без настроек Firebase приложение открыто", async () => {
    render(<Root />);
    expect(await screen.findByRole("link", { name: "Модули" })).toBeTruthy();
  });
});

describe("Формат email", () => {
  it("нормализует и проверяет адрес", () => {
    expect(normalizeEmail("  A.B@Ex.COM ")).toBe("a.b@ex.com");
    expect(isEmail("a.b@ex.com")).toBe(true);
    for (const bad of ["", "a", "a@b", "a b@c.ru", "a/b@c.ru", "a@b@c.ru"]) expect(isEmail(bad)).toBe(false);
  });
});
