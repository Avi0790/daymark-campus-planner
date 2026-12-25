import type { CodegenConfig } from "@graphql-codegen/cli";

// Reads the schema the API prints (npm run schema at the repo root) and every graphql(`...`) call in
// src, and writes typed documents to src/gql. CI regenerates and fails if the result differs.
const config: CodegenConfig = {
  schema: "../api/graphql/schema.graphql",
  documents: ["src/**/*.{ts,tsx}", "!src/gql/**"],
  ignoreNoDocuments: false,
  generates: {
    "./src/gql/": {
      preset: "client",
      config: {
        documentMode: "string",
        useTypeImports: true,
        enumsAsTypes: true,
        scalars: { Date: "string", DateTime: "string" },
        strictScalars: true,
        avoidOptionals: { field: true, inputValue: false },
        skipTypename: true,
      },
      presetConfig: { fragmentMasking: false },
    },
  },
};

export default config;
