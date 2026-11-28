import { useRegisterSW } from "virtual:pwa-register/react";
import { Button } from "@/components/ui/button";

/**
 * Регистрирует сервис-воркер и сообщает о двух событиях: приложение готово к работе без сети и вышла новая версия.
 * Обновление применяется только по кнопке: прогресс хранится в браузере, но перезагрузка посреди ответа его прервёт.
 */
export default function PwaStatus() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!offlineReady && !needRefresh) return null;

  return (
    <div role="status" aria-live="polite" className="pwa-toast">
      {needRefresh ? (
        <>
          <p>Доступна новая версия приложения.</p>
          <div className="pwa-toast__actions">
            <Button type="button" onClick={() => void updateServiceWorker(true)}>
              Обновить
            </Button>
            <Button type="button" variant="secondary" onClick={() => setNeedRefresh(false)}>
              Позже
            </Button>
          </div>
        </>
      ) : (
        <>
          <p>Приложение готово к работе без сети.</p>
          <div className="pwa-toast__actions">
            <Button type="button" variant="secondary" onClick={() => setOfflineReady(false)}>
              Закрыть
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
