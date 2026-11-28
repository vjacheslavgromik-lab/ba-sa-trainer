import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

const root = process.cwd();
const out = mkdtempSync(join(tmpdir(), "ba-sa-pwa-"));

/** Размер PNG из заголовка IHDR. */
function pngSize(path: string): [number, number] {
  const b = readFileSync(path);
  expect(b.subarray(1, 4).toString("ascii"), path).toBe("PNG");
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listFiles(join(dir, e.name)) : [join(dir, e.name)]));
}

beforeAll(() => {
  // Сборка идёт в отдельном процессе как боевая: без переменной VITEST (в тестах плагин PWA выключен) и с NODE_ENV=production.
  const env = { ...process.env, NODE_ENV: "production" };
  delete env.VITEST;
  execFileSync("npx", ["vite", "build", "--outDir", out, "--emptyOutDir"], { cwd: root, env, stdio: "pipe" });
}, 120_000);

afterAll(() => rmSync(out, { recursive: true, force: true }));

describe("значки приложения", () => {
  it("PNG-значки нужных размеров: 192, 512, maskable 512 и значок для iOS 180", () => {
    expect(pngSize(join(root, "public/icons/icon-192.png"))).toEqual([192, 192]);
    expect(pngSize(join(root, "public/icons/icon-512.png"))).toEqual([512, 512]);
    expect(pngSize(join(root, "public/icons/icon-maskable-512.png"))).toEqual([512, 512]);
    expect(pngSize(join(root, "public/icons/apple-touch-icon.png"))).toEqual([180, 180]);
  });
});

describe("сборка с офлайн-режимом", () => {
  it("создаются сервис-воркер, манифест и страница с подключённым манифестом", () => {
    for (const f of ["sw.js", "manifest.webmanifest", "index.html"]) expect(existsSync(join(out, f)), f).toBe(true);
    const html = readFileSync(join(out, "index.html"), "utf8");
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('lang="ru"');
    expect(html).toContain('name="theme-color"');
    expect(html).toContain("apple-touch-icon");
  });

  it("манифест: русское название, относительные адреса запуска и области, режим standalone, три значка", () => {
    const m = JSON.parse(readFileSync(join(out, "manifest.webmanifest"), "utf8"));
    expect(m.name).toContain("System Analyst");
    expect(m.lang).toBe("ru");
    expect(m.start_url).toBe("./");
    expect(m.scope).toBe("./");
    expect(m.display).toBe("standalone");
    expect(m.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes} ${i.purpose}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
    for (const i of m.icons as { src: string }[]) expect(existsSync(join(out, i.src)), i.src).toBe(true);
  });

  it("в предзагрузку попадает всё приложение: каждый скрипт, стиль, картинка и движок SQL из сборки", () => {
    const sw = readFileSync(join(out, "sw.js"), "utf8");
    const files = listFiles(out)
      .map((f) => relative(out, f))
      .filter((f) => /\.(js|css|html|svg|png|wasm)$/.test(f) && f !== "sw.js" && !f.startsWith("workbox-"));
    expect(files.length).toBeGreaterThan(150);
    // Точный список предзагрузки: записи вида url:"путь" в сервис-воркере.
    const precached = new Set([...sw.matchAll(/"?url"?:\s*"([^"]+)"/g)].map((m) => m[1]));
    expect(files.filter((f) => !precached.has(f))).toEqual([]);
    expect(precached.size).toBeGreaterThanOrEqual(files.length);
    for (const must of ["index.html", "icons/icon-192.png", "favicon.svg", "theory-images/m4/er-anatomy.svg"]) expect(sw, must).toContain(must);
    expect(files.some((f) => f.endsWith(".wasm"))).toBe(true);
  });

  it("ни один предзагружаемый файл не превышает установленный предел 3 МБ", () => {
    for (const f of listFiles(out)) {
      if (/\.(js|css|html|svg|png|wasm)$/.test(f)) expect(statSync(f).size, f).toBeLessThanOrEqual(3 * 1024 * 1024);
    }
  });

  it("обновление по запросу: сервис-воркер ждёт сообщения SKIP_WAITING, а не обновляется сам", () => {
    const sw = readFileSync(join(out, "sw.js"), "utf8");
    expect(sw).toContain("SKIP_WAITING");
    expect(sw).not.toMatch(/self\.skipWaiting\(\)\s*[,;]\s*self\.addEventListener\("activate"/);
  });
});
