import { afterEach, describe, expect, test, vi } from "vitest";
import { assertDevPanelAccess } from "./guards.js";
import type { MakeDevPanelAPIOptions } from "./config.js";

const ENV_FLAG = "CONVEX_DEV_PANEL_ENABLED";

const originalEnvFlag = process.env[ENV_FLAG];

afterEach(() => {
  if (typeof originalEnvFlag === "undefined") {
    delete process.env[ENV_FLAG];
  } else {
    process.env[ENV_FLAG] = originalEnvFlag;
  }
  vi.restoreAllMocks();
});

function createOptions(overrides: Partial<MakeDevPanelAPIOptions> = {}): MakeDevPanelAPIOptions {
  return {
    entities: [],
    authorizeAdmin: async () => ({ actorId: "admin-user" }),
    getDeploymentName: () => "dev:test",
    deploymentAllowlist: [/^dev:/],
    ...overrides,
  };
}

describe("assertDevPanelAccess", () => {
  test("allows access when env, deployment, and auth checks pass", async () => {
    process.env[ENV_FLAG] = "1";

    const result = await assertDevPanelAccess(
      { auth: {} },
      createOptions(),
      "write",
    );

    expect(result).toEqual({
      actorId: "admin-user",
      deploymentName: "dev:test",
    });
  });

  test("blocks access when env flag is missing", async () => {
    delete process.env[ENV_FLAG];

    await expect(
      assertDevPanelAccess({ auth: {} }, createOptions(), "read"),
    ).rejects.toThrowError("Convex Dev Panel disabled");
  });

  test("blocks access when deployment is not allowlisted", async () => {
    process.env[ENV_FLAG] = "1";

    await expect(
      assertDevPanelAccess(
        { auth: {} },
        createOptions({
          getDeploymentName: () => "prod:main",
          deploymentAllowlist: [/^dev:/],
        }),
        "destructive",
      ),
    ).rejects.toThrowError("blocked for deployment");
  });
});
