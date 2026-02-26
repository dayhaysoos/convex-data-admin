import { describe, expect, test } from "vitest";

import type { DevPanelEntityConfig, RouteContext } from "./config.js";
import { generateRows } from "./generator.js";

describe("generateRows", () => {
  test("number descriptors treat max as inclusive for integer ranges", () => {
    const route: RouteContext = {
      pathname: "/todos",
      search: {},
      params: {},
    };

    const entity: DevPanelEntityConfig<any, Record<string, unknown>> = {
      key: "todos",
      routePatterns: ["/todos"],
      docShape: {
        type: "object",
        fields: {
          priority: {
            type: "number",
            min: 1,
            max: 5,
            integer: true,
          },
        },
      },
      resolveScope: () => ({}),
      operations: {
        list: {} as any,
        createMany: {} as any,
        updateOne: {} as any,
        deleteScoped: {} as any,
      },
      deleteMode: "hard",
    };

    const rows = generateRows(entity, route, 300, "inclusion-seed");
    const priorities = rows.map((row) => Number(row.priority));
    expect(priorities.every((value) => value >= 1 && value <= 5)).toBe(true);
    expect(priorities.includes(5)).toBe(true);
  });
});
