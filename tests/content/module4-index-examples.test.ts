// Данные, результаты и планы запросов в разделе «Индексы» (модуль 4) проверяются запуском в sql.js.
import { describe, it, expect, beforeAll, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import initSqlJs, { type SqlJsStatic } from "sql.js";
import { getTheoryParts } from "../helpers/theory";
import { SqlSandbox } from "../../src/features/sql/sandbox";

const body = getTheoryParts("4").find((p) => p.title.startsWith("Хранение данных"))!.body;
const section = body.slice(body.indexOf("## Индексы\n"), body.indexOf("## Денормализация"));
const [setup, select, explain, createIndex, dropIndex, createUnique, duplicate, createComposite] =
  [...section.matchAll(/```sql\n([^`]*)```/g)].map((m) => m[1]);

const cells = (line: string) => line.split("|").slice(1, -1).map((c) => c.trim());
/** Таблица Markdown с указанной строкой заголовка. */
function tableWithHead(columns: string[]) {
  const text = section.slice(section.indexOf(`| ${columns.join(" | ")} |\n`));
  return /^(?:\|.*\n)+/.exec(text)![0].trim().split("\n").slice(2).map(cells);
}

let engine: SqlJsStatic;
let sandbox: SqlSandbox;
beforeAll(async () => {
  engine = await initSqlJs({ wasmBinary: readFileSync(join(process.cwd(), "node_modules/sql.js/dist/sql-wasm.wasm")) as never });
});
beforeEach(() => {
  sandbox = new SqlSandbox(engine);
  run(setup);
});
afterEach(() => sandbox.dispose());

function run(sql: string) {
  const r = sandbox.run(sql);
  if (!r.ok) throw new Error(r.message);
  return { columns: r.columns, rows: r.rows.map((row) => row.map(String)) };
}
const plan = (sql: string) => run(sql).rows.map((r) => r[r.length - 1]);

describe("Теория модуля 4: раздел «Индексы»", () => {
  it.each(["product", "order_header"])("содержимое таблицы %s совпадает со скриптом", (name) => {
    const actual = run(`SELECT * FROM ${name}`);
    expect(tableWithHead(actual.columns)).toEqual(actual.rows);
  });

  it("результат запроса совпадает с таблицей и не зависит от индекса", () => {
    const before = run(select);
    expect(tableWithHead(before.columns)).toEqual(before.rows);
    run(createIndex);
    expect(run(select)).toEqual(before);
  });

  it("план меняется с перебора на поиск по индексу и обратно после удаления", () => {
    expect(plan(explain)).toEqual(["SCAN order_header"]);
    run(createIndex);
    const [found] = plan(explain);
    expect(found).toBe("SEARCH order_header USING INDEX order_customer_idx (customer_id=?)");
    expect(section).toContain(`\`${found}\``);
    run(dropIndex);
    expect(plan(explain)).toEqual(["SCAN order_header"]);
  });

  it("уникальный индекс отклоняет повтор артикула с указанной ошибкой и не создаётся при повторах", () => {
    run(createUnique);
    const r = sandbox.run(duplicate);
    expect(r.ok).toBe(false);
    expect(section).toContain(`\`${r.message}\``);
    run("DROP INDEX product_sku_idx");
    run(duplicate);
    expect(sandbox.run(createUnique).ok).toBe(false);
  });

  it("планы для составного индекса совпадают с таблицей", () => {
    run(createComposite);
    const rows = tableWithHead(["Запрос", "Что в плане SQLite", "Почему"]);
    expect(rows.length).toBe(2);
    for (const [query, expected] of rows) {
      expect(plan(`EXPLAIN QUERY PLAN ${query.replaceAll("`", "")}`)).toEqual([expected.replaceAll("`", "")]);
    }
  });

  it("индекс не помогает вычислению над столбцом и поиску по середине текста", () => {
    run("CREATE INDEX p ON product(price); CREATE INDEX t ON product(title)");
    expect(plan("EXPLAIN QUERY PLAN SELECT * FROM product WHERE price * 1.2 > 12000")).toEqual(["SCAN product"]);
    expect(plan("EXPLAIN QUERY PLAN SELECT * FROM product WHERE title LIKE '%палатка%'")).toEqual(["SCAN product"]);
  });
});
