// Таблицы данных и результатов в теории модуля 3 должны совпадать с учебной базой песочницы.
import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import initSqlJs, { type SqlJsStatic } from "sql.js";
import { getTheoryParts } from "../helpers/theory";
import { DEMO_SETUP } from "../../src/features/sql/sandbox";

let engine: SqlJsStatic;
beforeAll(async () => {
  engine = await initSqlJs({ wasmBinary: readFileSync(join(process.cwd(), "node_modules/sql.js/dist/sql-wasm.wasm")) as never });
});

const parts = getTheoryParts("3");

function exec(sql: string, setup = DEMO_SETUP) {
  const db = new engine.Database();
  try {
    db.exec(setup);
    const results = db.exec(sql);
    const last = results[results.length - 1];
    return { columns: last?.columns ?? [], rows: (last?.values ?? []).map((r) => r.map((v) => (v === null ? "NULL" : String(v)))) };
  } finally {
    db.close();
  }
}

const cells = (line: string) => line.split("|").slice(1, -1).map((c) => c.trim());
function parseTable(md: string) {
  const [head, , ...rows] = md.trim().split("\n");
  return { columns: cells(head), rows: rows.map(cells) };
}

// Запрос и таблица сразу после него (возможно, со строкой «Результат:»).
const examples = parts.flatMap((p) =>
  [...p.body.matchAll(/```sql\n([^`]*)```\n\n(?:Результат:\n\n)?((?:\|.*\n)+)/g)].map((m) => ({ title: p.title, sql: m[1], table: m[2] })),
).filter((e) => !e.table.startsWith("| Оператор"));

describe("Теория модуля 3: данные и результаты примеров", () => {
  it("первая глава описывает учебную базу", () => {
    expect(parts[0].title).toBe("Учебная база: таблицы и данные для примеров");
  });

  it.each(["students", "courses", "enrollments"])("содержимое таблицы %s совпадает с песочницей", (name) => {
    const actual = exec(`SELECT * FROM ${name}`);
    const head = `| ${actual.columns.join(" | ")} |\n|`;
    const chapters = parts.filter((p) => p.body.includes(head));
    expect(chapters.length).toBeGreaterThanOrEqual(name === "enrollments" ? 3 : 4);
    for (const p of chapters) {
      const table = /^(?:\|.*\n)+/.exec(p.body.slice(p.body.indexOf(head)))![0];
      expect(parseTable(table), p.title).toEqual(actual);
    }
  });

  it("команды создания базы из главы дают ту же базу", () => {
    const script = /```sql\n([^`]*)```/.exec(parts[0].body)![1];
    for (const name of ["students", "courses", "enrollments"]) {
      expect(exec(`SELECT * FROM ${name}`, script)).toEqual(exec(`SELECT * FROM ${name}`));
    }
  });

  it("таблиц с результатами — восемнадцать", () => {
    expect(examples.length).toBe(18);
  });

  it.each(examples)("результат запроса совпадает с таблицей: $sql", ({ sql, table }) => {
    const actual = exec(sql);
    const shown = parseTable(table);
    expect(shown.columns).toEqual(actual.columns);
    const ordered = /ORDER BY[^)]*$/.test(sql);
    const norm = (rows: string[][]) => (ordered ? rows : rows.map((r) => r.join("|")).sort());
    expect(norm(shown.rows)).toEqual(norm(actual.rows));
  });
});
