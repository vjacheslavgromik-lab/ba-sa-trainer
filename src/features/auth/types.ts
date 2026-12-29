/** Запись списка допустимых адресов. Роль admin назначается только в консоли Firebase. */
export interface AllowedEmail {
  email: string;
  enabled: boolean;
  role: "admin" | "user";
}

/** Состояние доступа текущего браузера. */
export type Access =
  | { kind: "signedOut" }
  | { kind: "granted"; email: string; isAdmin: boolean }
  /** Адрес удалён из списка или вход по нему отключён. */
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
  /** Следит за доступом: сообщает о входе, выходе, отключении и удалении адреса. Возвращает функцию отписки. */
  watchAccess(onChange: (access: Access) => void): () => void;
  /** Вход по email. Бросает AuthError("denied"), если адреса нет в списке или он отключён. */
  signIn(email: string): Promise<void>;
  signOut(): Promise<void>;

  // Администрирование; сервер отклоняет эти вызовы для всех, кроме администратора.
  watchEmails(onChange: (list: AllowedEmail[]) => void, onError: (e: AuthError) => void): () => void;
  addEmail(email: string): Promise<void>;
  setEnabled(email: string, enabled: boolean): Promise<void>;
  removeEmail(email: string): Promise<void>;
}
