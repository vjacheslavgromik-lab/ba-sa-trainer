import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "../../shared/ui/icons";
import PwaStatus from "../../pwa/PwaStatus";
import { AuthContext } from "./authContext";
import SignInForm from "./SignInForm";
import { type Access, type AuthBackend } from "./types";

function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <main className="auth-screen">
        <section className="panel auth-card" aria-labelledby="auth-title">
          <LogoMark className="app-header__logo" />
          <h1 id="auth-title">{title}</h1>
          {children}
        </section>
      </main>
      <PwaStatus />
    </>
  );
}

function LoginScreen({ backend }: { backend: AuthBackend }) {
  return (
    <Screen title="Вход в тренажёр">
      <p>Введите email, который добавил администратор.</p>
      <SignInForm backend={backend} />
    </Screen>
  );
}

/**
 * Вход включён — показывает приложение только тем, чей email есть в списке; вход отключён — всем.
 * Удаление адреса и переключение входа действуют и на уже открытое приложение.
 */
export default function AuthGate({
  loadBackend,
  children,
}: {
  loadBackend: () => Promise<AuthBackend>;
  children: ReactNode;
}) {
  const [backend, setBackend] = useState<AuthBackend | null>(null);
  const [access, setAccess] = useState<Access | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let stop = () => {};
    loadBackend().then(
      (b) => {
        if (!active) return;
        setBackend(b);
        stop = b.watchAccess(setAccess);
      },
      () => active && setFailed(true),
    );
    return () => {
      active = false;
      stop();
    };
  }, [loadBackend]);

  if (failed || access?.kind === "offline") {
    return (
      <Screen title="Не удалось проверить доступ">
        <p>Нет связи с сервером. Проверьте интернет и обновите страницу.</p>
        <Button type="button" onClick={() => window.location.reload()}>
          Обновить
        </Button>
      </Screen>
    );
  }
  if (!backend || !access) {
    return (
      <main className="auth-screen">
        <p role="status">Проверяем доступ…</p>
      </main>
    );
  }
  if (access.kind === "signedOut") return <LoginScreen backend={backend} />;
  if (access.kind === "revoked") {
    return (
      <Screen title="Доступ закрыт">
        <p>
          Вход для <strong>{access.email}</strong> закрыт: администратор удалил этот адрес из списка. Прогресс в этом браузере сохранён.
        </p>
        <Button type="button" onClick={() => void backend.signOut()}>
          Войти с другим email
        </Button>
      </Screen>
    );
  }
  const session =
    access.kind === "open"
      ? { email: null, isAdmin: false, loginRequired: false, backend }
      : { email: access.email, isAdmin: access.isAdmin, loginRequired: access.loginRequired, backend };
  return <AuthContext.Provider value={session}>{children}</AuthContext.Provider>;
}
