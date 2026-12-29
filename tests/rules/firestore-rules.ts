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
    const put = (email: string, enabled: boolean, role: string) => setDoc(doc(db, "allowedEmails", email), { enabled, role });
    await put("admin@example.com", true, "admin");
    await put("exadmin@example.com", false, "admin");
    await put("anna@example.com", true, "user");
    await put("off@example.com", false, "user");
    // Действующие сессии, в том числе открытая до отключения адреса.
    await setDoc(doc(db, "sessions", "admin"), { email: "admin@example.com" });
    await setDoc(doc(db, "sessions", "exadmin"), { email: "exadmin@example.com" });
    await setDoc(doc(db, "sessions", "anna"), { email: "anna@example.com" });
    await setDoc(doc(db, "sessions", "off"), { email: "off@example.com" });
  });
});

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();
const session = (email: unknown) => ({ email, createdAt: serverTimestamp() });
const entry = (over = {}) => ({ enabled: true, role: "user", createdAt: serverTimestamp(), ...over });

describe("sessions: вход", () => {
  it("принимает включённый адрес из списка", () =>
    assertSucceeds(setDoc(doc(as("new"), "sessions/new"), session("anna@example.com"))));

  it.each(["off@example.com", "stranger@example.com", "Anna@example.com", "", "a/b", 5, null])("отклоняет %s", (email) =>
    assertFails(setDoc(doc(as("new"), "sessions/new"), session(email))));

  it("не даёт писать и читать чужую сессию, добавлять поля, входить без идентификатора", async () => {
    await assertFails(setDoc(doc(as("new"), "sessions/other"), session("anna@example.com")));
    await assertFails(getDoc(doc(as("new"), "sessions/anna")));
    await assertFails(getDocs(collection(as("anna"), "sessions")));
    await assertFails(setDoc(doc(as("new"), "sessions/new"), { ...session("anna@example.com"), role: "admin" }));
    await assertFails(setDoc(doc(anon(), "sessions/new"), session("anna@example.com")));
  });

  it("не даёт сменить адрес сессии на отключённый", () =>
    assertFails(updateDoc(doc(as("anna"), "sessions/anna"), session("off@example.com"))));

  it("даёт удалить свою сессию", () => assertSucceeds(deleteDoc(doc(as("anna"), "sessions/anna"))));
});

describe("allowedEmails: чтение", () => {
  it("свою запись видит и отключённый пользователь", async () => {
    await assertSucceeds(getDoc(doc(as("anna"), "allowedEmails/anna@example.com")));
    await assertSucceeds(getDoc(doc(as("off"), "allowedEmails/off@example.com")));
  });

  it("чужие записи и список закрыты для всех, кроме администратора", async () => {
    for (const uid of ["anna", "off", "exadmin", "nosession"]) {
      await assertFails(getDoc(doc(as(uid), "allowedEmails/admin@example.com")));
      await assertFails(getDocs(collection(as(uid), "allowedEmails")));
    }
    await assertFails(getDocs(collection(anon(), "allowedEmails")));
    await assertSucceeds(getDocs(collection(as("admin"), "allowedEmails")));
  });
});

describe("allowedEmails: изменение", () => {
  it("администратор добавляет, отключает, включает и удаляет", async () => {
    const ref = doc(as("admin"), "allowedEmails/new@example.com");
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(setDoc(ref, entry()));
    await assertSucceeds(updateDoc(ref, { enabled: false }));
    await assertSucceeds(updateDoc(ref, { enabled: true }));
    await assertSucceeds(deleteDoc(ref));
  });

  it("остальные ничего не меняют", async () => {
    for (const uid of ["anna", "off", "exadmin", "nosession"]) {
      await assertFails(setDoc(doc(as(uid), "allowedEmails/new@example.com"), entry()));
      await assertFails(updateDoc(doc(as(uid), "allowedEmails/off@example.com"), { enabled: true }));
      await assertFails(deleteDoc(doc(as(uid), "allowedEmails/anna@example.com")));
    }
    await assertFails(setDoc(doc(anon(), "allowedEmails/new@example.com"), entry()));
  });

  it("администратора нельзя назначить, отключить или удалить из приложения", async () => {
    const db = as("admin");
    await assertFails(setDoc(doc(db, "allowedEmails/new@example.com"), entry({ role: "admin" })));
    await assertFails(updateDoc(doc(db, "allowedEmails/anna@example.com"), { role: "admin" }));
    await assertFails(updateDoc(doc(db, "allowedEmails/admin@example.com"), { enabled: false }));
    await assertFails(deleteDoc(doc(db, "allowedEmails/admin@example.com")));
  });

  it("отклоняет неверные данные", async () => {
    const db = as("admin");
    await assertFails(setDoc(doc(db, "allowedEmails/New@example.com"), entry()));
    await assertFails(setDoc(doc(db, "allowedEmails/not-an-email"), entry()));
    await assertFails(setDoc(doc(db, "allowedEmails/new@example.com"), entry({ enabled: "да" })));
    await assertFails(setDoc(doc(db, "allowedEmails/new@example.com"), entry({ note: "x" })));
  });
});
