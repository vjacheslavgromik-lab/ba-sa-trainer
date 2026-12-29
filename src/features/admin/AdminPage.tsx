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
export default function AdminPage({ backend }: { backend: AuthBackend }) {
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
    if (await run(() => backend.addEmail(email), `${email} добавлен, вход открыт.`)) setValue("");
  }

  return (
    <section aria-labelledby="admin-title">
      <h1 id="admin-title">Доступ</h1>
      <p className="lead">Войти в тренажёр могут только адреса из этого списка.</p>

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
              <Badge tone={item.role === "admin" ? "info" : item.enabled ? "success" : "error"}>
                {item.role === "admin" ? "Администратор" : item.enabled ? "Вход открыт" : "Вход отключён"}
              </Badge>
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
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        aria-label={`${item.enabled ? "Отключить вход" : "Включить вход"} для ${item.email}`}
                        onClick={() =>
                          void run(
                            () => backend.setEnabled(item.email, !item.enabled),
                            item.enabled ? `Вход для ${item.email} отключён.` : `Вход для ${item.email} включён.`,
                          )
                        }
                      >
                        {item.enabled ? "Отключить вход" : "Включить вход"}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={busy}
                        aria-label={`Удалить ${item.email}`}
                        onClick={() => setConfirming(item.email)}
                      >
                        Удалить
                      </Button>
                    </>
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
