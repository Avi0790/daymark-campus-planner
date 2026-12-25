export interface GraphQLRequest {
  query: string;
  variables?: Record<string, unknown> | null;
  operationName?: string | null;
}
export interface GraphQLErrorJson {
  message: string;
  path?: (string | number)[];
  extensions?: { code?: string; status?: number };
}
export interface GraphQLBody {
  data?: Record<string, unknown> | null;
  errors?: GraphQLErrorJson[];
}
export declare const LIMITS: { tokens: number; depth: number; aliases: number; rootFields: number };
export declare function runGraphQL(
  request: GraphQLRequest,
  context: unknown,
  options?: { method?: "GET" | "POST" },
): Promise<{ status: number; body: GraphQLBody }>;
