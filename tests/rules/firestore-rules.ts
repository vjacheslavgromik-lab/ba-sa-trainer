// Правила доступа на эмуляторе Firestore: npm run test:rules (нужна Java 25).
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-ba-sa-rules",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
});
afterAll(() => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const put = (email: string, role: string) => setDoc(doc(db, "allowedEmails", email), { role });
    await put("admin@example.com", "admin");
    await put("anna@example.com", "user");
    // Действующие сессии, в том числе открытая до удаления адреса.
    await setDoc(doc(db, "sessions", "admin"), { email: "admin@example.com" });
    await setDoc(doc(db, "sessions", "anna"), { email: "anna@example.com" });
    await setDoc(doc(db, "sessions", "removed"), { email: "removed@example.com" });
  });
});

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const session = (email: unknown) => ({ email, createdAt: serverTimestamp() });
const entry = (over = {}) => ({ role: "user", createdAt: serverTimestamp(), ...over });

describe("sessions: вход", () => {
  it("принимает адрес из списка", () =>
    assertSucceeds(setDoc(doc(as("new"), "sessions/new"), session("anna@example.com"))));

  it.each(["removed@example.com", "stranger@example.com", "Anna@example.com", "", "a/b", 5, null])("отклоняет %s", (email) =>
    assertFails(setDoc(doc(as("new"), "sessions/new"), session(email))));

  it("не даёт писать и читать чужую сессию, добавлять поля, входить без идентификатора", async () => {
    await assertFails(setDoc(doc(as("new"), "sessions/other"), session("anna@example.com")));
    await assertFails(getDoc(doc(as("new"), "sessions/anna")));
    await assertFails(getDocs(collection(as("anna"), "sessions")));
    await assertFails(setDoc(doc(as("new"), "sessions/new"), { ...session("anna@example.com"), role: "admin" }));
    await assertFails(setDoc(doc(anon(), "sessions/new"), session("anna@example.com")));
  });

  it("не даёт сменить адрес сессии на чужой", () =>
    assertFails(updateDoc(doc(as("anna"), "sessions/anna"), session("removed@example.com"))));

  it("даёт удалить свою сессию", () => assertSucceeds(deleteDoc(doc(as("anna"), "sessions/anna"))));
});

describe("allowedEmails: чтение", () => {
  it("свою запись видит и удалённый пользователь", async () => {
    await assertSucceeds(getDoc(doc(as("anna"), "allowedEmails/anna@example.com")));
    await assertSucceeds(getDoc(doc(as("removed"), "allowedEmails/removed@example.com")));
  });

  it("чужие записи и список закрыты для всех, кроме администратора", async () => {
    for (const uid of ["anna", "removed", "nosession"]) {
      await assertFails(getDoc(doc(as(uid), "allowedEmails/admin@example.com")));
      await assertFails(getDocs(collection(as(uid), "allowedEmails")));
    }
    await assertFails(getDocs(collection(anon(), "allowedEmails")));
    await assertSucceeds(getDocs(collection(as("admin"), "allowedEmails")));
  });
});

describe("allowedEmails: изменение", () => {
  it("администратор добавляет и удаляет", async () => {
    const ref = doc(as("admin"), "allowedEmails/new@example.com");
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(setDoc(ref, entry()));
    await assertSucceeds(deleteDoc(ref));
  });

  it("остальные ничего не меняют", async () => {
    for (const uid of ["anna", "removed", "nosession"]) {
      await assertFails(setDoc(doc(as(uid), "allowedEmails/new@example.com"), entry()));
      await assertFails(deleteDoc(doc(as(uid), "allowedEmails/anna@example.com")));
    }
    await assertFails(setDoc(doc(anon(), "allowedEmails/new@example.com"), entry()));
  });

  it("администратора нельзя назначить или удалить из приложения", async () => {
    const db = as("admin");
    await assertFails(setDoc(doc(db, "allowedEmails/new@example.com"), entry({ role: "admin" })));
    await assertFails(updateDoc(doc(db, "allowedEmails/anna@example.com"), { role: "admin" }));
    await assertFails(deleteDoc(doc(db, "allowedEmails/admin@example.com")));
  });

  it("отклоняет неверные данные", async () => {
    const db = as("admin");
    await assertFails(setDoc(doc(db, "allowedEmails/New@example.com"), entry()));
    await assertFails(setDoc(doc(db, "allowedEmails/not-an-email"), entry()));
    await assertFails(setDoc(doc(db, "allowedEmails/new@example.com"), entry({ note: "x" })));
  });
});

describe("settings/access: общий переключатель", () => {
  it("читают все, в том числе до входа", () => assertSucceeds(getDoc(doc(anon(), "settings/access"))));

  it("меняет только администратор и только логическим значением", async () => {
    await assertSucceeds(setDoc(doc(as("admin"), "settings/access"), { loginRequired: false }));
    await assertSucceeds(setDoc(doc(as("admin"), "settings/access"), { loginRequired: true }));
    await assertFails(setDoc(doc(as("admin"), "settings/access"), { loginRequired: "нет" }));
    await assertFails(setDoc(doc(as("admin"), "settings/access"), { loginRequired: true, note: "x" }));
    await assertFails(deleteDoc(doc(as("admin"), "settings/access")));
    for (const uid of ["anna", "removed", "nosession"]) {
      await assertFails(setDoc(doc(as(uid), "settings/access"), { loginRequired: false }));
    }
    await assertFails(setDoc(doc(anon(), "settings/access"), { loginRequired: false }));
  });
});
