import type { FirebaseOptions } from "firebase/app";

/**
 * Настройки проекта Firebase из консоли (Project settings → Your apps → SDK setup and configuration).
 * Это не секрет: доступ к данным ограничивают правила firestore.rules, а не эти значения.
 *
 * Пока здесь null, вход выключен и приложение открыто всем, как раньше. Порядок настройки: docs/auth-setup.md.
 */
const productionConfig: FirebaseOptions | null = null;

/** Режим `vite --mode emulator`: локальный эмулятор вместо настоящего проекта. */
export const USE_EMULATOR = import.meta.env.MODE === "emulator";

export const firebaseConfig: FirebaseOptions | null = USE_EMULATOR
  ? { apiKey: "demo", projectId: "demo-ba-sa-trainer" }
  : productionConfig;
