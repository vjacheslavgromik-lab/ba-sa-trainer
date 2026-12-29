import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogoMark } from "../../shared/ui/icons";
import PwaStatus from "../../pwa/PwaStatus";
import { AuthContext } from "./authContext";
import { isEmail, normalizeEmail } from "./email";
import { AuthError, type Access, type AuthBackend } from "./types";

const SIGN_IN_ERRORS: Record<string, string> = {
  denied: "Вход по этому email не открыт. Проверьте адрес или попросите администратора добавить его.",
  offline: "Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.",
};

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
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const email = normalizeEmail(value);
    if (!isEmail(email)) {
      setError("Введите email полностью, например name@example.com.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await backend.signIn(email);
    } catch (err) {
      const code = err instanceof AuthError ? err.code : "unknown";
      setError(SIGN_IN_ERRORS[code] ?? "Не удалось войти. Попробуйте ещё раз позже.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Вход в тренажёр">
      <p>Введите email, который добавил администратор.</p>
      <form onSubmit={(e) => void submit(e)} noValidate className="auth-form">
        <Label htmlFor="login-email">Email</Label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error !== null}
          aria-describedby={error ? "login-error" : undefined}
        />
        {error && (
          <div id="login-error">
            <Alert kind="error">{error}</Alert>
          </div>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "Входим…" : "Войти"}
        </Button>
      </form>
    </Screen>
  );
}

/** Показывает приложение только тому, чей email есть в списке и включён. Отключение действует и на открытое приложение. */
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
          Вход для <strong>{access.email}</strong> отключён администратором. Прогресс в этом браузере сохранён.
        </p>
        <Button type="button" onClick={() => void backend.signOut()}>
          Войти с другим email
        </Button>
      </Screen>
    );
  }
  return (
    <AuthContext.Provider value={{ email: access.email, isAdmin: access.isAdmin, backend }}>
      {children}
    </AuthContext.Provider>
  );
}
