// Runs one GraphQL request. Transport-free on purpose: the Node server calls it from http.mjs and the
// web app's in-browser demo calls the very same function, so both see identical behavior and errors.
import { GraphQLError, Kind, execute, getOperationAST, parse, specifiedRules, validate } from "graphql";
import { ClientError } from "../rules.mjs";
import { fieldResolver } from "./resolvers.mjs";
import { schema } from "./schema.mjs";

export const LIMITS = {
  tokens: 2000, // the parser stops after this many tokens, before any validation work
  depth: 8, // deepest selection, counted through fragments
  aliases: 15, // stops "alias batching" (asking for the same expensive field many times)
  rootFields: 12, // top-level fields in one operation
};

const CODES = {
  400: "BAD_USER_INPUT",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  413: "PAYLOAD_TOO_LARGE",
  429: "RATE_LIMITED",
};

/** Depth of a selection set, following fragment spreads. Cycles are reported by graphql-js itself. */
function depthOf(selectionSet, context, seen = new Set()) {
  if (!selectionSet) return 0;
  let deepest = 0;
  for (const selection of selectionSet.selections) {
    if (selection.kind === Kind.FIELD) {
      deepest = Math.max(deepest, selection.selectionSet ? 1 + depthOf(selection.selectionSet, context, seen) : 1);
    } else if (selection.kind === Kind.INLINE_FRAGMENT) {
      deepest = Math.max(deepest, depthOf(selection.selectionSet, context, seen));
    } else if (selection.kind === Kind.FRAGMENT_SPREAD && !seen.has(selection.name.value)) {
      const fragment = context.getFragment(selection.name.value);
      const next = new Set(seen).add(selection.name.value);
      if (fragment) deepest = Math.max(deepest, depthOf(fragment.selectionSet, context, next));
    }
  }
  return deepest;
}

function limitRule(context) {
  return {
    OperationDefinition(node) {
      const depth = depthOf(node.selectionSet, context);
      if (depth > LIMITS.depth)
        context.reportError(
          new GraphQLError(`Query is ${depth} levels deep. The limit is ${LIMITS.depth}.`, { nodes: [node] }),
        );
      if (node.selectionSet.selections.length > LIMITS.rootFields)
        context.reportError(
          new GraphQLError(`Ask for at most ${LIMITS.rootFields} top-level fields at once.`, { nodes: [node] }),
        );
    },
    Document(node) {
      let aliases = 0;
      const count = (set) =>
        set?.selections.forEach((s) => {
          if (s.alias) aliases++;
          count(s.selectionSet);
        });
      node.definitions.forEach((d) => count(d.selectionSet));
      if (aliases > LIMITS.aliases)
        context.reportError(new GraphQLError(`Use at most ${LIMITS.aliases} aliases in one request.`));
    },
  };
}

const rules = [...specifiedRules, limitRule];

/** Turns any error into the JSON shape clients get, hiding internals of unexpected failures. */
export function formatError(error) {
  const original = error.originalError;
  const json = { message: error.message };
  if (error.locations?.length) json.locations = error.locations;
  if (error.path) json.path = error.path;
  if (original instanceof ClientError) {
    json.extensions = { code: CODES[original.status] ?? "BAD_REQUEST", status: original.status };
  } else if (original) {
    console.error(original);
    json.message = "Server error.";
    json.extensions = { code: "INTERNAL_SERVER_ERROR" };
  } else {
    json.extensions = { code: error.extensions?.code ?? "GRAPHQL_VALIDATION_FAILED" };
  }
  return json;
}

/**
 * request: { query, variables, operationName }
 * context: see resolvers.mjs
 * options.method: "GET" refuses mutations, as the GraphQL over HTTP spec asks.
 * Returns { status, body } where body is { data?, errors? }.
 */
export async function runGraphQL(request, context, options = {}) {
  const { query, variables, operationName } = request ?? {};
  const fail = (status, message, code) => ({ status, body: { errors: [{ message, extensions: { code } }] } });

  if (typeof query !== "string" || !query.trim()) return fail(400, "Send a query string.", "BAD_REQUEST");
  if (variables != null && (typeof variables !== "object" || Array.isArray(variables)))
    return fail(400, "variables must be a JSON object.", "BAD_REQUEST");
  if (operationName != null && typeof operationName !== "string")
    return fail(400, "operationName must be a string.", "BAD_REQUEST");

  let document;
  try {
    document = parse(query, { maxTokens: LIMITS.tokens });
  } catch (error) {
    return { status: 400, body: { errors: [{ ...formatError(error), extensions: { code: "GRAPHQL_PARSE_FAILED" } }] } };
  }

  const invalid = validate(schema, document, rules);
  if (invalid.length) return { status: 400, body: { errors: invalid.map(formatError) } };

  const operation = getOperationAST(document, operationName);
  if (!operation) return fail(400, "Could not tell which operation to run. Pass operationName.", "BAD_REQUEST");
  if (options.method === "GET" && operation.operation !== "query")
    return fail(405, "Send mutations with POST.", "METHOD_NOT_ALLOWED");

  const result = await execute({
    schema,
    document,
    contextValue: context,
    variableValues: variables ?? undefined,
    operationName: operationName ?? undefined,
    fieldResolver,
  });
  const body = {};
  if (result.errors?.length) body.errors = result.errors.map(formatError);
  if ("data" in result) body.data = result.data;
  // Bad variables never reach a resolver and come back with no data: that is the client's fault.
  return { status: body.data === undefined ? 400 : 200, body };
}
