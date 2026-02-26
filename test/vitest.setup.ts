import { beforeAll, afterAll, vi } from "vitest";

const CONVEX_TEST_WARNING =
  "Convex functions should not directly call other Convex functions";

beforeAll(() => {
  const originalError = console.error.bind(console);
  const originalWarn = console.warn.bind(console);

  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    if (
      typeof args[0] === "string" &&
      args[0].includes(CONVEX_TEST_WARNING)
    ) {
      return;
    }

    originalError(...args);
  });

  vi.spyOn(console, "warn").mockImplementation((...args: unknown[]) => {
    if (
      typeof args[0] === "string" &&
      args[0].includes(CONVEX_TEST_WARNING)
    ) {
      return;
    }

    originalWarn(...args);
  });
});

afterAll(() => {
  vi.restoreAllMocks();
});
