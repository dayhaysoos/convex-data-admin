import { mutationGeneric, queryGeneric } from "convex/server";
import { v } from "convex/values";
import type {
  DevPanelComponentApi,
  MakeDevPanelAPIOptions,
  SearchParamsMap,
} from "./config.js";
import { generateRows, hashScope } from "./generator.js";
import { assertDevPanelAccess } from "./guards.js";
import { findEntitiesForPath, findEntityByKeyForPath } from "./matcher.js";

function parseSearch(search: string | undefined): SearchParamsMap {
  if (!search) {
    return {};
  }

  const params = new URLSearchParams(search.startsWith("?") ? search : `?${search}`);
  const output: SearchParamsMap = {};

  for (const [key, value] of params.entries()) {
    const previous = output[key];
    if (typeof previous === "undefined") {
      output[key] = value;
      continue;
    }
    if (Array.isArray(previous)) {
      output[key] = [...previous, value];
      continue;
    }
    output[key] = [previous, value];
  }

  return output;
}

function toChunks<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function makeDevPanelAPI(
  component: DevPanelComponentApi,
  options: MakeDevPanelAPIOptions,
) {
  const capabilities = queryGeneric({
    args: {
      pathname: v.string(),
      search: v.optional(v.string()),
    },
    handler: async (ctx: any, args: any) => {
      const { deploymentName } = await assertDevPanelAccess(ctx, options, "read");
      const matches = findEntitiesForPath(options.entities, args.pathname);

      return {
        pathname: args.pathname,
        deploymentName,
        entities: matches.map((match) => ({
          key: match.entity.key,
          label: match.entity.label ?? match.entity.key,
          deleteMode: match.entity.deleteMode,
          routePattern: match.pattern,
          params: match.params,
          limits: {
            maxPopulate: match.entity.limits?.maxPopulate ?? 10_000,
            chunkSize: match.entity.limits?.chunkSize ?? 100,
            scheduleAbove: match.entity.limits?.scheduleAbove ?? 500,
          },
        })),
      };
    },
  });

  const listRows = queryGeneric({
    args: {
      pathname: v.string(),
      search: v.optional(v.string()),
      entityKey: v.string(),
      limit: v.optional(v.number()),
      cursor: v.optional(v.string()),
    },
    handler: async (ctx: any, args: any) => {
      await assertDevPanelAccess(ctx, options, "read");

      const match = findEntityByKeyForPath(
        options.entities,
        args.pathname,
        args.entityKey,
      );

      if (!match) {
        throw new Error(
          `Entity '${args.entityKey}' is not available for route '${args.pathname}'.`,
        );
      }

      const route = {
        pathname: args.pathname,
        search: parseSearch(args.search),
        params: match.params,
      };
      const scope = match.entity.resolveScope(route);

      return await ctx.runQuery(match.entity.operations.list as any, {
        scope,
        limit: args.limit ?? 50,
        cursor: args.cursor,
      });
    },
  });

  const populate = mutationGeneric({
    args: {
      pathname: v.string(),
      search: v.optional(v.string()),
      entityKey: v.string(),
      count: v.number(),
      seed: v.optional(v.string()),
    },
    handler: async (ctx: any, args: any) => {
      const { actorId } = await assertDevPanelAccess(ctx, options, "write");

      const match = findEntityByKeyForPath(
        options.entities,
        args.pathname,
        args.entityKey,
      );

      if (!match) {
        throw new Error(
          `Entity '${args.entityKey}' is not available for route '${args.pathname}'.`,
        );
      }

      const route = {
        pathname: args.pathname,
        search: parseSearch(args.search),
        params: match.params,
      };
      const scope = match.entity.resolveScope(route);
      const scopeHash = hashScope(scope);

      const maxPopulate = match.entity.limits?.maxPopulate ?? 10_000;
      const chunkSize = match.entity.limits?.chunkSize ?? 100;

      if (args.count < 1) {
        throw new Error("Count must be at least 1.");
      }

      if (args.count > maxPopulate) {
        throw new Error(
          `Count '${args.count}' exceeds maxPopulate '${maxPopulate}' for entity '${args.entityKey}'.`,
        );
      }

      if (!Number.isInteger(chunkSize) || chunkSize < 1) {
        throw new Error(
          `Invalid chunkSize '${chunkSize}' for entity '${args.entityKey}'. chunkSize must be a positive integer.`,
        );
      }

      const runId = await ctx.runMutation(component.runs.start as any, {
        operation: "populate",
        entityKey: args.entityKey,
        pathname: args.pathname,
        actorId,
        requestedCount: args.count,
        scopeHash,
      });

      let inserted = 0;

      try {
        const rows = generateRows(match.entity, route, args.count, args.seed);
        const chunks = toChunks(rows, chunkSize);

        for (const chunk of chunks) {
          await ctx.runMutation(match.entity.operations.createMany as any, {
            scope,
            docs: chunk,
          });
          inserted += chunk.length;
          await ctx.runMutation(component.runs.progress as any, {
            runId,
            processedCount: inserted,
          });
        }

        await ctx.runMutation(component.runs.finish as any, {
          runId,
          status: "success",
          processedCount: inserted,
          maxHistoryRuns: options.maxHistoryRuns ?? 200,
        });

        return {
          runId,
          inserted,
          chunkSize,
        };
      } catch (error) {
        await ctx.runMutation(component.runs.finish as any, {
          runId,
          status: "failed",
          processedCount: inserted,
          errorMessage: error instanceof Error ? error.message : String(error),
          maxHistoryRuns: options.maxHistoryRuns ?? 200,
        });
        throw error;
      }
    },
  });

  const updateRow = mutationGeneric({
    args: {
      pathname: v.string(),
      search: v.optional(v.string()),
      entityKey: v.string(),
      id: v.string(),
      patch: v.any(),
    },
    handler: async (ctx: any, args: any) => {
      const { actorId } = await assertDevPanelAccess(ctx, options, "write");

      const match = findEntityByKeyForPath(
        options.entities,
        args.pathname,
        args.entityKey,
      );

      if (!match) {
        throw new Error(
          `Entity '${args.entityKey}' is not available for route '${args.pathname}'.`,
        );
      }

      const route = {
        pathname: args.pathname,
        search: parseSearch(args.search),
        params: match.params,
      };
      const scope = match.entity.resolveScope(route);
      const runId = await ctx.runMutation(component.runs.start as any, {
        operation: "update",
        entityKey: args.entityKey,
        pathname: args.pathname,
        actorId,
        requestedCount: 1,
        scopeHash: hashScope(scope),
      });

      try {
        const result = await ctx.runMutation(match.entity.operations.updateOne as any, {
          scope,
          id: args.id,
          patch: args.patch,
        });

        await ctx.runMutation(component.runs.finish as any, {
          runId,
          status: "success",
          processedCount: 1,
          maxHistoryRuns: options.maxHistoryRuns ?? 200,
        });

        return {
          runId,
          updated: true,
          result,
        };
      } catch (error) {
        await ctx.runMutation(component.runs.finish as any, {
          runId,
          status: "failed",
          processedCount: 0,
          errorMessage: error instanceof Error ? error.message : String(error),
          maxHistoryRuns: options.maxHistoryRuns ?? 200,
        });
        throw error;
      }
    },
  });

  const deleteScoped = mutationGeneric({
    args: {
      pathname: v.string(),
      search: v.optional(v.string()),
      entityKey: v.string(),
      mode: v.optional(v.union(v.literal("hard"), v.literal("soft"))),
    },
    handler: async (ctx: any, args: any) => {
      const { actorId } = await assertDevPanelAccess(ctx, options, "destructive");

      const match = findEntityByKeyForPath(
        options.entities,
        args.pathname,
        args.entityKey,
      );

      if (!match) {
        throw new Error(
          `Entity '${args.entityKey}' is not available for route '${args.pathname}'.`,
        );
      }

      const route = {
        pathname: args.pathname,
        search: parseSearch(args.search),
        params: match.params,
      };
      const scope = match.entity.resolveScope(route);

      const requestedMode =
        args.mode ?? (match.entity.deleteMode === "both" ? "hard" : match.entity.deleteMode);
      if (
        match.entity.deleteMode !== "both" &&
        requestedMode !== match.entity.deleteMode
      ) {
        throw new Error(
          `Entity '${args.entityKey}' only allows '${match.entity.deleteMode}' delete mode.`,
        );
      }

      const runId = await ctx.runMutation(component.runs.start as any, {
        operation: "delete",
        entityKey: args.entityKey,
        pathname: args.pathname,
        actorId,
        scopeHash: hashScope(scope),
      });

      try {
        const result = await ctx.runMutation(match.entity.operations.deleteScoped as any, {
          scope,
          mode: requestedMode,
        });

        const deleted =
          typeof result?.deleted === "number"
            ? result.deleted
            : typeof result?.count === "number"
              ? result.count
              : 0;

        await ctx.runMutation(component.runs.finish as any, {
          runId,
          status: "success",
          processedCount: deleted,
          maxHistoryRuns: options.maxHistoryRuns ?? 200,
        });

        return {
          runId,
          deleted,
          result,
          mode: requestedMode,
        };
      } catch (error) {
        await ctx.runMutation(component.runs.finish as any, {
          runId,
          status: "failed",
          processedCount: 0,
          errorMessage: error instanceof Error ? error.message : String(error),
          maxHistoryRuns: options.maxHistoryRuns ?? 200,
        });
        throw error;
      }
    },
  });

  const runHistory = queryGeneric({
    args: {
      limit: v.optional(v.number()),
    },
    handler: async (ctx: any, args: any) => {
      await assertDevPanelAccess(ctx, options, "read");
      return await ctx.runQuery(component.runs.list as any, {
        limit: args.limit ?? 20,
      });
    },
  });

  return {
    capabilities,
    listRows,
    populate,
    updateRow,
    deleteScoped,
    runHistory,
  };
}
