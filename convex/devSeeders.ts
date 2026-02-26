import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { scopeValidator } from "./routeScope";

function readText(input: unknown, fallback: string): string {
  if (typeof input === "string" && input.trim().length > 0) {
    return input;
  }
  return fallback;
}

function readDone(input: unknown): boolean {
  return typeof input === "boolean" ? input : false;
}

function readPriority(input: unknown): number {
  if (typeof input === "number" && Number.isFinite(input)) {
    return input;
  }
  return 0;
}

function readNotes(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return [];
  }
  return input.filter((item): item is string => typeof item === "string");
}

function isInScope(
  doc: { listKey: string; userKey: string },
  scope: { listKey: string; userKey: string },
) {
  return doc.listKey === scope.listKey && doc.userKey === scope.userKey;
}

export const listScoped = internalQuery({
  args: {
    scope: scopeValidator,
    limit: v.optional(v.number()),
    cursor: v.optional(v.string()),
  },
  returns: v.object({
    rows: v.array(
      v.object({
        id: v.string(),
        doc: v.any(),
      }),
    ),
    nextCursor: v.optional(v.string()),
  }),
  handler: async (ctx, args) => {
    const limit = args.limit ?? 50;
    const page = await ctx.db
      .query("todos")
      .withIndex("by_scope", (q) =>
        q.eq("listKey", args.scope.listKey).eq("userKey", args.scope.userKey),
      )
      .order("desc")
      .paginate({
        numItems: limit,
        cursor: args.cursor ?? null,
      });

    const rows = page.page
      .filter((doc) => typeof doc.deletedAt === "undefined")
      .map((doc) => {
        const { _id, _creationTime, ...data } = doc;
        return {
          id: String(_id),
          doc: data,
        };
      });

    return {
      rows,
      nextCursor: page.isDone ? undefined : page.continueCursor,
    };
  },
});

export const createManyScoped = internalMutation({
  args: {
    scope: scopeValidator,
    docs: v.array(v.any()),
  },
  returns: v.object({
    inserted: v.number(),
  }),
  handler: async (ctx, args) => {
    let inserted = 0;

    for (const input of args.docs) {
      const source =
        input && typeof input === "object" && !Array.isArray(input)
          ? (input as Record<string, unknown>)
          : {};

      await ctx.db.insert("todos", {
        text: readText(source.text, `Lorem ipsum todo #${inserted}`),
        done: readDone(source.done),
        priority: readPriority(source.priority),
        notes: readNotes(source.notes),
        listKey: args.scope.listKey,
        userKey: args.scope.userKey,
      });

      inserted += 1;
    }

    return { inserted };
  },
});

export const updateOneScoped = internalMutation({
  args: {
    scope: scopeValidator,
    id: v.string(),
    patch: v.any(),
  },
  returns: v.object({
    updated: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const doc = await ctx.db.get(args.id as Id<"todos">);
    if (!doc) {
      throw new Error(`Todo ${args.id} not found.`);
    }

    if (!isInScope(doc, args.scope)) {
      throw new Error("Cannot update row outside current route scope.");
    }

    const source =
      args.patch && typeof args.patch === "object" && !Array.isArray(args.patch)
        ? (args.patch as Record<string, unknown>)
        : null;

    if (!source) {
      return { updated: false };
    }

    const nextPatch: Record<string, unknown> = {};
    if (typeof source.text === "string") {
      nextPatch.text = source.text;
    }
    if (typeof source.done === "boolean") {
      nextPatch.done = source.done;
    }
    if (typeof source.priority === "number") {
      nextPatch.priority = source.priority;
    }
    if (Array.isArray(source.notes)) {
      nextPatch.notes = readNotes(source.notes);
    }

    if (Object.keys(nextPatch).length === 0) {
      return { updated: false };
    }

    await ctx.db.patch(doc._id, nextPatch as any);
    return { updated: true };
  },
});

export const deleteScoped = internalMutation({
  args: {
    scope: scopeValidator,
    mode: v.union(v.literal("hard"), v.literal("soft")),
  },
  returns: v.object({
    deleted: v.number(),
  }),
  handler: async (ctx, args) => {
    const docs = await ctx.db
      .query("todos")
      .withIndex("by_scope", (q) =>
        q.eq("listKey", args.scope.listKey).eq("userKey", args.scope.userKey),
      )
      .collect();

    let deleted = 0;

    for (const doc of docs) {
      if (!isInScope(doc, args.scope)) {
        continue;
      }

      if (args.mode === "soft") {
        await ctx.db.patch(doc._id, {
          deletedAt: Date.now(),
        });
      } else {
        await ctx.db.delete(doc._id);
      }

      deleted += 1;
    }

    return { deleted };
  },
});
