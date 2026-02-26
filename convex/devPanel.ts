import { components, internal } from "./_generated/api";
import { makeDevPanelAPI } from "../src/server/makeDevPanelAPI.js";

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function deploymentNameFromUrl(url: string | undefined): string | undefined {
  if (!url) {
    return undefined;
  }

  try {
    const parsed = new URL(url);
    return parsed.hostname.split(".")[0] || undefined;
  } catch {
    return undefined;
  }
}

const configuredDeploymentName =
  process.env.CONVEX_DEPLOYMENT ??
  deploymentNameFromUrl(process.env.CONVEX_CLOUD_URL) ??
  deploymentNameFromUrl(process.env.NEXT_PUBLIC_CONVEX_URL);

const deploymentAllowlist = configuredDeploymentName
  ? [new RegExp(`^${escapeRegex(configuredDeploymentName)}$`), /^dev:/]
  : [/^dev:/];

const devPanel = makeDevPanelAPI(components.devPanel as any, {
  entities: [
    {
      key: "todos",
      label: "Todos",
      routePatterns: ["/todos", "/users/:userId"],
      docShape: {
        type: "object",
        fields: {
          text: {
            type: "string",
            prefix: "Lorem ipsum",
          },
          done: {
            type: "boolean",
          },
          priority: {
            type: "number",
            min: 1,
            max: 5,
            integer: true,
          },
          notes: {
            type: "array",
            item: {
              type: "string",
              prefix: "Lorem ipsum note",
            },
            minLength: 0,
            maxLength: 2,
          },
        },
      },
      resolveScope: (route) => {
        const rawList = route.search.list;
        const listKey =
          typeof rawList === "string"
            ? rawList
            : Array.isArray(rawList)
              ? (rawList[0] ?? "default")
              : "default";

        return {
          listKey,
          userKey: route.params.userId ?? "global",
        };
      },
      operations: {
        list: internal.devSeeders.listScoped,
        createMany: internal.devSeeders.createManyScoped,
        updateOne: internal.devSeeders.updateOneScoped,
        deleteScoped: internal.devSeeders.deleteScoped,
      },
      deleteMode: "both",
      limits: {
        maxPopulate: 2000,
        chunkSize: 100,
        scheduleAbove: 500,
      },
    },
  ],
  authorizeAdmin: async (ctx) => {
    const identity = await (ctx.auth as any)?.getUserIdentity?.();
    if (process.env.DEV_PANEL_REQUIRE_AUTH === "1" && !identity) {
      throw new Error("Dev panel requires an authenticated admin in this environment.");
    }

    return {
      actorId:
        identity?.subject ?? identity?.tokenIdentifier ?? identity?.email ?? "local-dev-admin",
    };
  },
  envFlagName: "CONVEX_DEV_PANEL_ENABLED",
  deploymentAllowlist,
  getDeploymentName: () => configuredDeploymentName,
  maxHistoryRuns: 200,
});

export const {
  capabilities,
  listRows,
  populate,
  updateRow,
  deleteScoped,
  runHistory,
} = devPanel;
