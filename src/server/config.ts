import type { FunctionReference } from "convex/server";

export type SearchParamsMap = Record<string, string | string[]>;

export type RouteContext = {
  pathname: string;
  search: SearchParamsMap;
  params: Record<string, string>;
};

export type ShapeDescriptor =
  | {
      type: "string";
      prefix?: string;
    }
  | {
      type: "number";
      min?: number;
      max?: number;
      integer?: boolean;
    }
  | {
      type: "boolean";
    }
  | {
      type: "literal";
      value: unknown;
    }
  | {
      type: "array";
      item: ShapeDescriptor;
      length?: number;
      minLength?: number;
      maxLength?: number;
    }
  | {
      type: "object";
      fields: Record<string, ShapeDescriptor>;
      optional?: string[];
    };

export type GeneratorContext = {
  index: number;
  entityKey: string;
  route: RouteContext;
  nextRandom: () => number;
};

export type GeneratorOverrides<Row extends Record<string, unknown>> = Partial<{
  [K in keyof Row]: (ctx: GeneratorContext) => Row[K];
}>;

type QueryRef = FunctionReference<"query", "public" | "internal">;
type MutationRef = FunctionReference<"mutation", "public" | "internal">;

export type DevPanelEntityConfig<
  Scope,
  Row extends Record<string, unknown>,
> = {
  key: string;
  label?: string;
  routePatterns: string[];
  docShape: ShapeDescriptor;
  resolveScope: (route: RouteContext) => Scope;
  operations: {
    list: QueryRef;
    createMany: MutationRef;
    updateOne: MutationRef;
    deleteScoped: MutationRef;
  };
  deleteMode: "hard" | "soft" | "both";
  limits?: {
    maxPopulate?: number;
    chunkSize?: number;
    scheduleAbove?: number;
  };
  generators?: GeneratorOverrides<Row>;
};

export type DevPanelOperation = "read" | "write" | "destructive";

export type MakeDevPanelAPIOptions = {
  entities: DevPanelEntityConfig<any, any>[];
  authorizeAdmin: (
    ctx: { auth: unknown },
    operation: DevPanelOperation,
  ) => Promise<{ actorId: string }>;
  envFlagName?: string;
  deploymentAllowlist?: RegExp[];
  getDeploymentName?: () => string | undefined;
  maxHistoryRuns?: number;
};

export type DevPanelComponentApi = {
  runs: {
    start: MutationRef;
    progress: MutationRef;
    finish: MutationRef;
    list: QueryRef;
  };
};
