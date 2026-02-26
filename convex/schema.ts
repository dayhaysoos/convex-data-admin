import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  todos: defineTable({
    text: v.string(),
    done: v.boolean(),
    priority: v.number(),
    notes: v.array(v.string()),
    listKey: v.string(),
    userKey: v.string(),
    deletedAt: v.optional(v.number()),
  })
    .index("by_scope", ["listKey", "userKey"])
    .index("by_userKey", ["userKey"]),
});
