import { createContext, useContext } from "react";
import type { AuthBackend } from "./types";

export interface AuthSession {
  /** null — пользователь не вошёл: вход по email отключён, приложение открыто всем. */
  email: string | null;
  isAdmin: boolean;
  /** Включён ли вход по email для всего приложения. */
  loginRequired: boolean;
  backend: AuthBackend;
}

/** null — Firebase не подключён: приложение открыто, раздела «Доступ» нет. */
export const AuthContext = createContext<AuthSession | null>(null);

export const useAuth = () => useContext(AuthContext);
