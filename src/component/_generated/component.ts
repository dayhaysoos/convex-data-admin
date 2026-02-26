/* eslint-disable */
/**
 * Generated `ComponentApi` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";

/**
 * A utility for referencing a Convex component's exposed API.
 *
 * Useful when expecting a parameter like `components.myComponent`.
 * Usage:
 * ```ts
 * async function myFunction(ctx: QueryCtx, component: ComponentApi) {
 *   return ctx.runQuery(component.someFile.someQuery, { ...args });
 * }
 * ```
 */
export type ComponentApi<Name extends string | undefined = string | undefined> =
  {
    runs: {
      finish: FunctionReference<
        "mutation",
        "internal",
        {
          errorMessage?: string;
          maxHistoryRuns?: number;
          processedCount: number;
          runId: string;
          status: "success" | "failed";
        },
        null,
        Name
      >;
      list: FunctionReference<
        "query",
        "internal",
        { limit?: number },
        Array<{
          _creationTime: number;
          _id: string;
          actorId: string;
          endedAt?: number;
          entityKey: string;
          errorMessage?: string;
          operation: "populate" | "update" | "delete";
          pathname: string;
          processedCount: number;
          requestedCount?: number;
          scopeHash?: string;
          startedAt: number;
          status: "running" | "success" | "failed";
        }>,
        Name
      >;
      progress: FunctionReference<
        "mutation",
        "internal",
        { processedCount: number; runId: string },
        null,
        Name
      >;
      start: FunctionReference<
        "mutation",
        "internal",
        {
          actorId: string;
          entityKey: string;
          operation: "populate" | "update" | "delete";
          pathname: string;
          requestedCount?: number;
          scopeHash?: string;
        },
        string,
        Name
      >;
    };
  };
