/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

describe("devSeeders integration", () => {
  test("listScoped cursor returns stable subsequent pages", async () => {
    const t = convexTest(schema, modules);

    await t.mutation(internal.devSeeders.createManyScoped, {
      scope: {
        listKey: "paged",
        userKey: "alice",
      },
      docs: [{}, {}, {}, {}],
    });

    const page1 = await t.query(internal.devSeeders.listScoped, {
      scope: {
        listKey: "paged",
        userKey: "alice",
      },
      limit: 2,
    });

    expect(page1.rows).toHaveLength(2);
    expect(typeof page1.nextCursor).toBe("string");

    const page2 = await t.query(internal.devSeeders.listScoped, {
      scope: {
        listKey: "paged",
        userKey: "alice",
      },
      limit: 2,
      cursor: page1.nextCursor,
    });

    expect(page2.rows).toHaveLength(2);

    const page1Ids = new Set(page1.rows.map((row) => row.id));
    expect(page2.rows.every((row) => !page1Ids.has(row.id))).toBe(true);

    if (page2.nextCursor) {
      const page3 = await t.query(internal.devSeeders.listScoped, {
        scope: {
          listKey: "paged",
          userKey: "alice",
        },
        limit: 2,
        cursor: page2.nextCursor,
      });

      expect(page3.rows).toEqual([]);
      expect(page3.nextCursor).toBe(undefined);
    }
  });

  test("scope boundaries prevent out-of-scope updates", async () => {
    const t = convexTest(schema, modules);

    await t.mutation(internal.devSeeders.createManyScoped, {
      scope: {
        listKey: "alpha",
        userKey: "alice",
      },
      docs: [
        {
          text: "alpha row",
          done: false,
          priority: 1,
          notes: ["n1"],
        },
      ],
    });

    const listed = await t.query(internal.devSeeders.listScoped, {
      scope: {
        listKey: "alpha",
        userKey: "alice",
      },
      limit: 10,
    });

    const row = listed.rows[0];

    await expect(
      t.mutation(internal.devSeeders.updateOneScoped, {
        scope: {
          listKey: "alpha",
          userKey: "bob",
        },
        id: row.id,
        patch: {
          text: "malicious edit",
        },
      }),
    ).rejects.toThrowError("outside current route scope");

    const unchanged = await t.query(internal.devSeeders.listScoped, {
      scope: {
        listKey: "alpha",
        userKey: "alice",
      },
      limit: 10,
    });

    expect(unchanged.rows[0].doc.text).toBe("alpha row");
  });

  test("hard delete removes only the targeted scope", async () => {
    const t = convexTest(schema, modules);

    await t.mutation(internal.devSeeders.createManyScoped, {
      scope: {
        listKey: "target",
        userKey: "alice",
      },
      docs: [{}, {}],
    });

    await t.mutation(internal.devSeeders.createManyScoped, {
      scope: {
        listKey: "other",
        userKey: "alice",
      },
      docs: [{}],
    });

    const deleted = await t.mutation(internal.devSeeders.deleteScoped, {
      scope: {
        listKey: "target",
        userKey: "alice",
      },
      mode: "hard",
    });

    expect(deleted.deleted).toBe(2);

    const targetRows = await t.query(internal.devSeeders.listScoped, {
      scope: {
        listKey: "target",
        userKey: "alice",
      },
      limit: 10,
    });
    const otherRows = await t.query(internal.devSeeders.listScoped, {
      scope: {
        listKey: "other",
        userKey: "alice",
      },
      limit: 10,
    });

    expect(targetRows.rows).toEqual([]);
    expect(otherRows.rows).toHaveLength(1);
  });
});
