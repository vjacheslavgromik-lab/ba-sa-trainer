/** Запись списка допустимых адресов. Роль admin назначается только в консоли Firebase. */
export interface AllowedEmail {
  email: string;
  role: "admin" | "user";
}

/** Состояние доступа текущего браузера. */
export type Access =
  /** Вход по email отключён для всего приложения: пускаем всех. */
  | { kind: "open" }
  | { kind: "signedOut" }
  | { kind: "granted"; email: string; isAdmin: boolean; loginRequired: boolean }
  /** Адрес удалён из списка. */
  | { kind: "revoked"; email: string }
  /** Нет сети, и сохранённых данных о доступе тоже нет. */
  | { kind: "offline" };

export type AuthErrorCode = "denied" | "offline" | "exists" | "unknown";

export class AuthError extends Error {
  code: AuthErrorCode;
  constructor(code: AuthErrorCode) {
    super(code);
    this.name = "AuthError";
    this.code = code;
  }
}

/** Всё, что приложению нужно от сервера доступа. Интерфейс не зависит от Firebase, в тестах его заменяет заглушка. */
export interface AuthBackend {
  /** Следит за доступом: сообщает о входе, выходе, удалении адреса и общем переключателе входа. Возвращает функцию отписки. */
  watchAccess(onChange: (access: Access) => void): () => void;
  /** Вход по email. Бросает AuthError("denied"), если адреса нет в списке. */
  signIn(email: string): Promise<void>;
  signOut(): Promise<void>;

  // Администрирование; сервер отклоняет эти вызовы для всех, кроме администратора.
  watchEmails(onChange: (list: AllowedEmail[]) => void, onError: (e: AuthError) => void): () => void;
  addEmail(email: string): Promise<void>;
  removeEmail(email: string): Promise<void>;
  /** Включает или отключает вход по email для всего приложения. */
  setLoginRequired(required: boolean): Promise<void>;
}
