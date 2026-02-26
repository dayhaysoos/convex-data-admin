import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { resolveScopeFromPath } from "./routeScope";

export const listForRoute = query({
  args: {
    pathname: v.string(),
    search: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  returns: v.array(
    v.object({
      _id: v.id("todos"),
      _creationTime: v.number(),
      text: v.string(),
      done: v.boolean(),
      priority: v.number(),
      notes: v.array(v.string()),
      listKey: v.string(),
      userKey: v.string(),
      deletedAt: v.optional(v.number()),
    }),
  ),
  handler: async (ctx, args) => {
    const scope = resolveScopeFromPath(args.pathname, args.search);
    const limit = args.limit ?? 100;

    const docs = await ctx.db
      .query("todos")
      .withIndex("by_scope", (q) =>
        q.eq("listKey", scope.listKey).eq("userKey", scope.userKey),
      )
      .order("desc")
      .take(limit);

    return docs.filter((doc) => typeof doc.deletedAt === "undefined");
  },
});

export const addOne = mutation({
  args: {
    pathname: v.string(),
    search: v.optional(v.string()),
    text: v.optional(v.string()),
  },
  returns: v.id("todos"),
  handler: async (ctx, args) => {
    const scope = resolveScopeFromPath(args.pathname, args.search);
    return await ctx.db.insert("todos", {
      text: args.text ?? "Manual todo",
      done: false,
      priority: 1,
      notes: [],
      listKey: scope.listKey,
      userKey: scope.userKey,
    });
  },
});

export const toggleDone = mutation({
  args: {
    id: v.id("todos"),
  },
  returns: v.object({
    done: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const doc = await ctx.db.get(args.id);
    if (!doc) {
      throw new Error(`Todo '${args.id}' not found.`);
    }

    await ctx.db.patch(args.id, {
      done: !doc.done,
    });

    return {
      done: !doc.done,
    };
  },
});
