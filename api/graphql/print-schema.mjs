// Writes the schema as SDL to api/graphql/schema.graphql. Run with `npm run schema`.
import { writeFile } from "node:fs/promises";
import { printSchema } from "graphql";
import { schema } from "./schema.mjs";

await writeFile(new URL("./schema.graphql", import.meta.url), printSchema(schema) + "\n");
console.log("Wrote api/graphql/schema.graphql");
