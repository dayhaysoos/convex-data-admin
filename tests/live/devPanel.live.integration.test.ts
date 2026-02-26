import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { ConvexHttpClient } from "convex/browser";
import { describe, expect, test } from "vitest";

import { api } from "../../convex/_generated/api";

function readEnvFromDotLocal(key: string): string | undefined {
  const envPath = resolve(process.cwd(), ".env.local");
  let content: string;
  try {
    content = readFileSync(envPath, "utf8");
  } catch {
    return undefined;
  }

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const separator = line.indexOf("=");
    if (separator < 0) {
      continue;
    }

    const left = line.slice(0, separator).trim();
    if (left !== key) {
      continue;
    }

    const right = line.slice(separator + 1).trim();
    const withoutInlineComment = right.split(" #")[0].trim();

    if (
      (withoutInlineComment.startsWith("\"") && withoutInlineComment.endsWith("\"")) ||
      (withoutInlineComment.startsWith("'") && withoutInlineComment.endsWith("'"))
    ) {
      return withoutInlineComment.slice(1, -1);
    }

    return withoutInlineComment;
  }

  return undefined;
}

const convexUrl =
  process.env.VITE_CONVEX_URL ??
  process.env.NEXT_PUBLIC_CONVEX_URL ??
  readEnvFromDotLocal("VITE_CONVEX_URL") ??
  readEnvFromDotLocal("NEXT_PUBLIC_CONVEX_URL");

const runLive = process.env.RUN_LIVE_TESTS === "1" && Boolean(convexUrl);
const describeLive = runLive ? describe : describe.skip;

describeLive("devPanel live integration", () => {
  if (!convexUrl) {
    return;
  }

  const client = new ConvexHttpClient(convexUrl);

  test("populate, update, and scoped delete work through deployed API", async () => {
    const unique = randomUUID().slice(0, 8);
    const listKey = `live-${unique}`;
    const pathname = `/users/live-${unique}`;
    const search = `?list=${listKey}`;

    const capabilities = await client.query(api.devPanel.capabilities, {
      pathname,
      search,
    });
    expect(capabilities.entities.some((entity: any) => entity.key === "todos")).toBe(true);

    const populateResult = await client.mutation(api.devPanel.populate, {
      pathname,
      search,
      entityKey: "todos",
      count: 3,
      seed: "live-seed",
    });
    expect(populateResult.inserted).toBe(3);

    const listedAfterPopulate = await client.query(api.devPanel.listRows, {
      pathname,
      search,
      entityKey: "todos",
      limit: 20,
    });
    expect(listedAfterPopulate.rows).toHaveLength(3);

    const firstRow = listedAfterPopulate.rows[0];
    await client.mutation(api.devPanel.updateRow, {
      pathname,
      search,
      entityKey: "todos",
      id: firstRow.id,
      patch: {
        text: "live-updated",
      },
    });

    const listedAfterUpdate = await client.query(api.devPanel.listRows, {
      pathname,
      search,
      entityKey: "todos",
      limit: 20,
    });
    expect(
      listedAfterUpdate.rows.some(
        (row: any) => row.id === firstRow.id && row.doc.text === "live-updated",
      ),
    ).toBe(true);

    const deleteResult = await client.mutation(api.devPanel.deleteScoped, {
      pathname,
      search,
      entityKey: "todos",
      mode: "hard",
    });
    expect(deleteResult.deleted).toBe(3);

    const listedAfterDelete = await client.query(api.devPanel.listRows, {
      pathname,
      search,
      entityKey: "todos",
      limit: 20,
    });
    expect(listedAfterDelete.rows).toEqual([]);
  });
});
