/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `vite --mode demo` (and build:demo) runs the whole API inside the browser: the same GraphQL schema,
// resolvers and service code as api/, over an in-memory store. That is what GitHub Pages hosts.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // GitHub Pages serves the repo under /<repo>/. The workflow sets BASE_PATH.
  base: process.env.BASE_PATH ?? "/",
  define: { __DEMO__: JSON.stringify(mode === "demo" || mode === "test") },
  resolve: {
    // api/*.mjs imports "graphql" from outside this package. Resolve it from web/node_modules so there is
    // exactly one copy of graphql-js (two copies break instanceof checks inside it).
    dedupe: ["graphql"],
  },
  server: { fs: { allow: [".."] } },
  build: { target: "es2023", sourcemap: true },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    restoreMocks: true,
  },
}));
