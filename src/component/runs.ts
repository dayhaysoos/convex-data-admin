import { v } from "convex/values";
import { mutation, query } from "./_generated/server.js";

const runDoc = v.object({
  _id: v.id("runs"),
  _creationTime: v.number(),
  operation: v.union(
    v.literal("populate"),
    v.literal("update"),
    v.literal("delete"),
  ),
  entityKey: v.string(),
  pathname: v.string(),
  actorId: v.string(),
  requestedCount: v.optional(v.number()),
  processedCount: v.number(),
  status: v.union(v.literal("running"), v.literal("success"), v.literal("failed")),
  errorMessage: v.optional(v.string()),
  scopeHash: v.optional(v.string()),
  startedAt: v.number(),
  endedAt: v.optional(v.number()),
});

export const start = mutation({
  args: {
    operation: v.union(
      v.literal("populate"),
      v.literal("update"),
      v.literal("delete"),
    ),
    entityKey: v.string(),
    pathname: v.string(),
    actorId: v.string(),
    requestedCount: v.optional(v.number()),
    scopeHash: v.optional(v.string()),
  },
  returns: v.string(),
  handler: async (ctx: any, args: any) => {
    const runId = await ctx.db.insert("runs", {
      operation: args.operation,
      entityKey: args.entityKey,
      pathname: args.pathname,
      actorId: args.actorId,
      requestedCount: args.requestedCount,
      processedCount: 0,
      status: "running",
      scopeHash: args.scopeHash,
      startedAt: Date.now(),
    });
    return runId;
  },
});

export const progress = mutation({
  args: {
    runId: v.string(),
    processedCount: v.number(),
  },
  returns: v.null(),
  handler: async (ctx: any, args: any) => {
    await ctx.db.patch(args.runId as any, {
      processedCount: args.processedCount,
    });
    return null;
  },
});

export const finish = mutation({
  args: {
    runId: v.string(),
    status: v.union(v.literal("success"), v.literal("failed")),
    processedCount: v.number(),
    errorMessage: v.optional(v.string()),
    maxHistoryRuns: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx: any, args: any) => {
    await ctx.db.patch(args.runId as any, {
      status: args.status,
      processedCount: args.processedCount,
      errorMessage: args.errorMessage,
      endedAt: Date.now(),
    });

    const max = args.maxHistoryRuns ?? 200;
    const docs = await ctx.db
      .query("runs")
      .withIndex("by_startedAt")
      .order("desc")
      .collect();

    for (const doc of docs.slice(max)) {
      await ctx.db.delete(doc._id);
    }

    return null;
  },
});

export const list = query({
  args: {
    limit: v.optional(v.number()),
  },
  returns: v.array(runDoc),
  handler: async (ctx: any, args: any) => {
    const limit = args.limit ?? 20;
    return await ctx.db
      .query("runs")
      .withIndex("by_startedAt")
      .order("desc")
      .take(limit);
  },
});
