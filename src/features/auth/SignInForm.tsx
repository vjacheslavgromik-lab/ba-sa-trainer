import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isEmail, normalizeEmail } from "./email";
import { AuthError, type AuthBackend } from "./types";

const SIGN_IN_ERRORS: Record<string, string> = {
  denied: "Вход по этому email не открыт. Проверьте адрес или попросите администратора добавить его.",
  offline: "Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.",
};

export default function SignInForm({ backend }: { backend: AuthBackend }) {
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
  );
}
