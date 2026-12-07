// App tests (src/**/*.test.ts[x]). The API has its own node:test suite (npm run test:api).
const preset = require("jest-expo/jest-preset");

module.exports = {
  preset: "jest-expo",
  // api/rules.mjs is shared with the app, so let Babel handle .mjs files too.
  transform: { ...preset.transform, "\\.mjs$": preset.transform["\\.[jt]sx?$"] },
  moduleFileExtensions: [...new Set([...(preset.moduleFileExtensions ?? ["js", "jsx", "ts", "tsx", "json"]), "mjs"])],
  setupFiles: [...(preset.setupFiles ?? []), "<rootDir>/jest.setup.js"],
  testMatch: ["<rootDir>/src/**/*.test.ts?(x)"],
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.test.{ts,tsx}", "!src/**/*.web.ts", "!src/types.ts", "!src/testStorage.ts", "!src/screens/types.ts"],
  coverageReporters: ["text-summary", "json-summary"],
};
