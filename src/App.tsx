import App from "./app/App";
import AuthGate from "./features/auth/AuthGate";
import { firebaseConfig } from "./features/auth/firebaseConfig";

/** Firebase грузится отдельным файлом и только когда вход настроен. */
async function loadBackend() {
  const { createFirebaseBackend } = await import("./features/auth/firebaseBackend");
  return createFirebaseBackend(firebaseConfig!);
}

export default function Root() {
  if (!firebaseConfig) return <App />;
  return (
    <AuthGate loadBackend={loadBackend}>
      <App />
    </AuthGate>
  );
}
