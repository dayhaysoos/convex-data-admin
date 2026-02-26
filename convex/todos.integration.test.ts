/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import { api, internal } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.*s");

describe("todos route integration", () => {
  test("route parser isolates user and list scopes", async () => {
    const t = convexTest(schema, modules);

    await t.mutation(api.todos.addOne, {
      pathname: "/users/alice",
      search: "?list=work",
      text: "Alice work todo",
    });
    await t.mutation(api.todos.addOne, {
      pathname: "/users/bob",
      search: "?list=work",
      text: "Bob work todo",
    });
    await t.mutation(api.todos.addOne, {
      pathname: "/users/alice",
      search: "?list=home",
      text: "Alice home todo",
    });

    const aliceWork = await t.query(api.todos.listForRoute, {
      pathname: "/users/alice",
      search: "?list=work",
      limit: 20,
    });
    const bobWork = await t.query(api.todos.listForRoute, {
      pathname: "/users/bob",
      search: "?list=work",
      limit: 20,
    });
    const aliceHome = await t.query(api.todos.listForRoute, {
      pathname: "/users/alice",
      search: "?list=home",
      limit: 20,
    });

    expect(aliceWork.map((todo) => todo.text)).toEqual(["Alice work todo"]);
    expect(bobWork.map((todo) => todo.text)).toEqual(["Bob work todo"]);
    expect(aliceHome.map((todo) => todo.text)).toEqual(["Alice home todo"]);
  });

  test("soft-deleted rows do not leak into route query", async () => {
    const t = convexTest(schema, modules);

    await t.mutation(api.todos.addOne, {
      pathname: "/users/alice",
      search: "?list=work",
      text: "Needs delete",
    });

    await t.mutation(internal.devSeeders.deleteScoped, {
      scope: {
        listKey: "work",
        userKey: "alice",
      },
      mode: "soft",
    });

    const listAfterDelete = await t.query(api.todos.listForRoute, {
      pathname: "/users/alice",
      search: "?list=work",
      limit: 20,
    });

    expect(listAfterDelete).toEqual([]);
  });
});
