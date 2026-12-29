import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isEmail, normalizeEmail } from "../auth/email";
import { AuthError, type AllowedEmail, type AuthBackend } from "../auth/types";

const ERRORS: Record<string, string> = {
  exists: "Этот email уже есть в списке.",
  denied: "Сервер отклонил изменение: нет прав администратора.",
  offline: "Нет связи с сервером. Обновите страницу и проверьте список: изменение могло не сохраниться.",
};

const errorText = (e: unknown) =>
  ERRORS[e instanceof AuthError ? e.code : ""] ?? "Не удалось выполнить действие. Попробуйте ещё раз.";

/** Администрирование: список email, которым открыт вход. Права проверяет сервер (firestore.rules). */
export default function AdminPage({ backend, loginRequired }: { backend: AuthBackend; loginRequired: boolean }) {
  const [list, setList] = useState<AllowedEmail[] | null>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  useEffect(
    () => backend.watchEmails(setList, (e) => setStatus({ kind: "error", text: errorText(e) })),
    [backend],
  );

  async function run(action: () => Promise<void>, done: string): Promise<boolean> {
    setBusy(true);
    setStatus(null);
    try {
      await action();
      setStatus({ kind: "ok", text: done });
      return true;
    } catch (e) {
      setStatus({ kind: "error", text: errorText(e) });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    const email = normalizeEmail(value);
    if (!isEmail(email)) {
      setStatus({ kind: "error", text: "Введите email полностью, например name@example.com." });
      return;
    }
    if (await run(() => backend.addEmail(email), `${email} добавлен в список.`)) setValue("");
  }

  return (
    <section aria-labelledby="admin-title">
      <h1 id="admin-title">Доступ</h1>

      <div className="panel admin-switch">
        <div className="admin-switch__text">
          <h2>{loginRequired ? "Вход по email включён" : "Вход по email отключён"}</h2>
          <p>
            {loginRequired
              ? "Войти в тренажёр могут только адреса из списка."
              : "Тренажёр открыт всем без email. Список сохранён. Если вы выйдете, вернуться сюда можно по адресу #/admin."}
          </p>
        </div>
        <Button
          type="button"
          variant={loginRequired ? "secondary" : "primary"}
          disabled={busy}
          onClick={() =>
            void run(
              () => backend.setLoginRequired(!loginRequired),
              loginRequired ? "Вход отключён: тренажёр открыт всем." : "Вход включён: пускаем только адреса из списка.",
            )
          }
        >
          {loginRequired ? "Отключить вход" : "Включить вход"}
        </Button>
      </div>

      <h2>Допустимые email</h2>

      <form className="admin-add" onSubmit={(e) => void add(e)} noValidate>
        <div className="admin-add__field">
          <Label htmlFor="admin-email">Новый email</Label>
          <Input id="admin-email" type="email" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <Button type="submit" disabled={busy}>
          Добавить
        </Button>
      </form>

      <div className="admin-status" aria-live="polite">
        {status && <Alert kind={status.kind === "error" ? "error" : "questions"}>{status.text}</Alert>}
      </div>

      {!list ? (
        status?.kind !== "error" && <p role="status">Загрузка списка…</p>
      ) : (
        <ul className="admin-list" aria-label="Допустимые email">
          {list.map((item) => (
            <li key={item.email} className="admin-row">
              <span className="admin-row__email">{item.email}</span>
              {item.role === "admin" && <Badge tone="info">Администратор</Badge>}
              {item.role !== "admin" && (
                <span className="admin-row__actions">
                  {confirming === item.email ? (
                    <>
                      <Button
                        type="button"
                        disabled={busy}
                        aria-label={`Подтвердить удаление ${item.email}`}
                        onClick={() => {
                          setConfirming(null);
                          void run(() => backend.removeEmail(item.email), `${item.email} удалён из списка.`);
                        }}
                      >
                        Удалить?
                      </Button>
                      <Button type="button" variant="secondary" onClick={() => setConfirming(null)}>
                        Отмена
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      aria-label={`Удалить ${item.email}`}
                      onClick={() => setConfirming(item.email)}
                    >
                      Удалить
                    </Button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
