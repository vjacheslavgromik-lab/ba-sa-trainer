import { defineConfig } from 'vitest/config'

// Отдельно от основных тестов: нужен запущенный эмулятор Firestore.
export default defineConfig({
  test: { include: ['tests/rules/firestore-rules.ts'], testTimeout: 20_000, hookTimeout: 20_000 },
})
