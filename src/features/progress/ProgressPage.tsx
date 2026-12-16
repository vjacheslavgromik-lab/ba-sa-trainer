import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { downloadText } from "../../shared/downloadText";
import { AlertIcon } from "../../shared/ui/icons";
import {
  loadProgress,
  parseProgress,
  saveProgress,
  serializeProgress,
  summarizeProgress,
  type Progress,
} from "./progress";

const MAX_FILE_BYTES = 1024 * 1024;

type Status = { kind: "ok" | "error"; text: string } | null;

function SummaryLine({ progress }: { progress: Progress }) {
  const s = summarizeProgress(progress);
  return (
    <>
      кейсов с данными — {s.cases}, проверок теории — {s.theoryAnswered}, отправленных практик — {s.practiceSent}
    </>
  );
}

function StatTiles({ progress }: { progress: Progress }) {
  const s = summarizeProgress(progress);
  const items = [
    { value: s.cases, label: "кейсов с данными" },
    { value: s.theoryAnswered, label: "проверок теории" },
    { value: s.practiceSent, label: "отправленных практик" },
  ];
  return (
    <ul className="stat-grid" aria-hidden="true">
      {items.map((i) => (
        <li key={i.label} className="stat">
          <span className="stat__value">{i.value}</span>
          <span className="stat__label">{i.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Экран «Прогресс»: предупреждение о хранении, экспорт и импорт (US-7.2–7.4). */
export default function ProgressPage() {
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [pending, setPending] = useState<Progress | null>(null);
  const [status, setStatus] = useState<Status>(null);

  function exportFile() {
    const day = new Date().toISOString().slice(0, 10);
    downloadText(`ba-sa-progress-${day}.json`, serializeProgress(progress));
    setStatus({ kind: "ok", text: "Файл прогресса скачан." });
  }

  async function chooseFile(file: File | undefined) {
    setPending(null);
    setStatus(null);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setStatus({ kind: "error", text: "Файл слишком большой для файла прогресса. Данные не изменены." });
      return;
    }
    const result = parseProgress(await file.text());
    if (!result.ok) {
      setStatus({ kind: "error", text: `${result.error} Данные не изменены.` });
      return;
    }
    setPending(result.progress);
  }

  function confirmImport() {
    if (!pending) return;
    saveProgress(pending);
    setProgress(pending);
    setPending(null);
    setStatus({ kind: "ok", text: "Прогресс восстановлен из файла." });
  }

  return (
    <section aria-labelledby="progress-title">
      <h1 id="progress-title">Прогресс</h1>
      <p className="feedback notice" role="note">
        <AlertIcon size={18} />
        <span>
          Прогресс хранится только в этом браузере. Очистка данных браузера, другой браузер или другой компьютер — и он
          пропадёт. Сохраните файл прогресса заранее.
        </span>
      </p>

      <p className="sr-only">
        Сейчас в браузере: <SummaryLine progress={progress} />.
      </p>
      <StatTiles progress={progress} />

      <div className="panel-grid">
        <div className="panel">
          <h2>Сохранить в файл</h2>
          <p>Скачайте файл JSON, чтобы перенести прогресс в другой браузер или не потерять его.</p>
          <Button type="button" onClick={exportFile}>
            Экспорт прогресса
          </Button>
        </div>

        <div className="panel">
          <h2>Восстановить из файла</h2>
          <p>Перед заменой покажем, что в файле, и попросим подтверждение.</p>
          <Label htmlFor="progress-import" className="mb-2 block font-medium">Импорт прогресса (файл JSON)</Label>
          <input
            id="progress-import"
            className="file-input"
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              void chooseFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {pending && (
        <div className="stage" role="group" aria-label="Предпросмотр импорта">
          <h2>Предпросмотр импорта</h2>
          <p>
            В файле: <SummaryLine progress={pending} />.
          </p>
          <p className="feedback feedback--bad">
            Текущий прогресс в браузере будет заменён: сейчас — <SummaryLine progress={progress} />.
          </p>
          <div className="flex gap-2">
            <Button type="button" onClick={confirmImport}>
              Подтвердить импорт
            </Button>
            <Button type="button" variant="secondary" onClick={() => setPending(null)}>
              Отмена
            </Button>
          </div>
        </div>
      )}

      <div role="status" aria-live="polite">
        {status && <p className={status.kind === "ok" ? "feedback feedback--ok" : "feedback feedback--bad"}>{status.text}</p>}
      </div>
    </section>
  );
}
