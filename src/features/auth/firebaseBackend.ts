import { FirebaseError, initializeApp, type FirebaseOptions } from "firebase/app";
import {
  connectAuthEmulator,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInAnonymously,
  signOut as firebaseSignOut,
} from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { USE_EMULATOR } from "./firebaseConfig";
import { AuthError, type AuthBackend } from "./types";

function toAuthError(e: unknown): AuthError {
  if (e instanceof AuthError) return e;
  if (e instanceof FirebaseError) {
    if (e.code === "permission-denied") return new AuthError("denied");
    if (e.code === "unavailable" || e.code === "auth/network-request-failed") return new AuthError("offline");
  }
  return new AuthError("unknown");
}

/** Запись без сети Firestore откладывает и не завершает; ждать её бесконечно нельзя. */
async function online<T>(action: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    if (!navigator.onLine) throw new AuthError("offline");
    return await Promise.race([
      action(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new AuthError("offline")), 15_000);
      }),
    ]);
  } catch (e) {
    throw toAuthError(e);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Доступ на Firebase. Браузер получает анонимный идентификатор и записывает в sessions/{uid} введённый email;
 * правила принимают запись, только если адрес есть в allowedEmails и включён. По этой же записи правила узнают администратора.
 */
export function createFirebaseBackend(config: FirebaseOptions): AuthBackend {
  const app = initializeApp(config);
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  // Кэш на диске нужен, чтобы вошедший пользователь открывал приложение без сети.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (USE_EMULATOR) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  const sessionRef = (uid: string) => doc(db, "sessions", uid);
  const emailRef = (email: string) => doc(db, "allowedEmails", email);

  /** Email текущей сессии. Без сети берётся из кэша; undefined — сессии нет. */
  async function sessionEmail(uid: string): Promise<string | undefined> {
    const cached = await getDocFromCache(sessionRef(uid)).catch(() => null);
    // Неподтверждённая запись видна в кэше сразу, хотя сервер может её отклонить: ей не верим.
    const snap = cached?.exists() && !cached.metadata.hasPendingWrites ? cached : await getDoc(sessionRef(uid));
    return snap.data()?.email as string | undefined;
  }

  // Вход идёт в два шага (идентификатор, затем сессия): до конца второго наблюдение ждёт, потом перезапускается.
  let signingIn = false;
  let restartWatch: () => void = () => {};

  return {
    watchAccess(onChange) {
      let stopDoc = () => {};
      let run = 0;

      const start = async () => {
        if (signingIn) return;
        const current = ++run;
        stopDoc();
        stopDoc = () => {};
        const user = auth.currentUser;
        if (!user) return onChange({ kind: "signedOut" });
        let email: string | undefined;
        try {
          email = await sessionEmail(user.uid);
        } catch (e) {
          if (current === run) onChange(toAuthError(e).code === "offline" ? { kind: "offline" } : { kind: "signedOut" });
          return;
        }
        if (current !== run) return;
        if (!email) return onChange({ kind: "signedOut" });
        const known = email;
        stopDoc = onSnapshot(
          emailRef(known),
          { includeMetadataChanges: true },
          (snap) => {
            const data = snap.data();
            if (data?.enabled === true) onChange({ kind: "granted", email: known, isAdmin: data.role === "admin" });
            else if (!data && snap.metadata.fromCache) onChange({ kind: "offline" });
            else onChange({ kind: "revoked", email: known });
          },
          () => onChange({ kind: "revoked", email: known }),
        );
      };

      restartWatch = () => void start();
      const stopAuth = onAuthStateChanged(auth, () => void start());
      return () => {
        run++;
        restartWatch = () => {};
        stopAuth();
        stopDoc();
      };
    },

    async signIn(email) {
      signingIn = true;
      try {
        await online(async () => {
          const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
          await setDoc(sessionRef(user.uid), { email, createdAt: serverTimestamp() });
        });
      } finally {
        signingIn = false;
      }
      restartWatch();
    },

    async signOut() {
      const user = auth.currentUser;
      // Запись о сессии удаляем по возможности: без сети выход всё равно должен сработать.
      if (user) await online(() => deleteDoc(sessionRef(user.uid))).catch(() => {});
      await firebaseSignOut(auth);
    },

    watchEmails(onChange, onError) {
      return onSnapshot(
        collection(db, "allowedEmails"),
        (snap) =>
          onChange(
            snap.docs
              .map((d) => ({
                email: d.id,
                enabled: d.data().enabled === true,
                role: d.data().role === "admin" ? ("admin" as const) : ("user" as const),
              }))
              .sort((a, b) => a.email.localeCompare(b.email)),
          ),
        (e) => onError(toAuthError(e)),
      );
    },

    addEmail(email) {
      // Транзакция, чтобы повторное добавление не включило отключённый адрес.
      return online(() =>
        runTransaction(db, async (tx) => {
          if ((await tx.get(emailRef(email))).exists()) throw new AuthError("exists");
          tx.set(emailRef(email), { enabled: true, role: "user", createdAt: serverTimestamp() });
        }),
      );
    },
    setEnabled: (email, enabled) => online(() => updateDoc(emailRef(email), { enabled })),
    removeEmail: (email) => online(() => deleteDoc(emailRef(email))),
  };
}
