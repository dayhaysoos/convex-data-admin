import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  runs: defineTable({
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
    status: v.union(
      v.literal("running"),
      v.literal("success"),
      v.literal("failed"),
    ),
    errorMessage: v.optional(v.string()),
    scopeHash: v.optional(v.string()),
    startedAt: v.number(),
    endedAt: v.optional(v.number()),
  }).index("by_startedAt", ["startedAt"]),
});
