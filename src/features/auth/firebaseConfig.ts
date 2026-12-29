import type { FirebaseOptions } from "firebase/app";

/**
 * Настройки проекта Firebase из консоли (Project settings → Your apps → SDK setup and configuration).
 * Это не секрет: доступ к данным ограничивают правила firestore.rules, а не эти значения.
 *
 * Если здесь null, вход не подключён и приложение открыто всем. Порядок настройки: docs/auth-setup.md.
 */
const productionConfig: FirebaseOptions | null = {
  apiKey: "AIzaSyD3wyd5KjIwgNj4zQxaBdaG-9JuOAh3tzU",
  authDomain: "ba-sa-trainer.firebaseapp.com",
  projectId: "ba-sa-trainer",
  storageBucket: "ba-sa-trainer.firebasestorage.app",
  messagingSenderId: "849915147460",
  appId: "1:849915147460:web:552a57731a0351e04a0591",
};

/** Режим `vite --mode emulator`: локальный эмулятор вместо настоящего проекта. */
export const USE_EMULATOR = import.meta.env.MODE === "emulator";

export const firebaseConfig: FirebaseOptions | null = USE_EMULATOR
  ? { apiKey: "demo", projectId: "demo-ba-sa-trainer" }
  : productionConfig;
