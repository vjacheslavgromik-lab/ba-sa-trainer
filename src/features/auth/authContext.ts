import { createContext, useContext } from "react";
import type { AuthBackend } from "./types";

export interface AuthSession {
  email: string;
  isAdmin: boolean;
  backend: AuthBackend;
}

/** null — вход не настроен: приложение открыто, пунктов «Доступ» и «Выйти» нет. */
export const AuthContext = createContext<AuthSession | null>(null);

export const useAuth = () => useContext(AuthContext);
