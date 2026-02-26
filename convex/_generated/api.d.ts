/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as devPanel from "../devPanel.js";
import type * as devSeeders from "../devSeeders.js";
import type * as routeScope from "../routeScope.js";
import type * as todos from "../todos.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  devPanel: typeof devPanel;
  devSeeders: typeof devSeeders;
  routeScope: typeof routeScope;
  todos: typeof todos;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  devPanel: {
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
        null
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
        }>
      >;
      progress: FunctionReference<
        "mutation",
        "internal",
        { processedCount: number; runId: string },
        null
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
        string
      >;
    };
  };
};
