import type {
  DevPanelEntityConfig,
  GeneratorOverrides,
  RouteContext,
  ShapeDescriptor,
} from "./config.js";

type GenerationState = {
  index: number;
  entityKey: string;
  path: string;
  route: RouteContext;
  nextRandom: () => number;
};

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createRandom(seedText: string): () => number {
  let state = hashString(seedText) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 1_000_000) / 1_000_000;
  };
}

function numberInRange(
  nextRandom: () => number,
  min: number,
  max: number,
  integer: boolean,
): number {
  if (integer) {
    const low = Math.ceil(min);
    const high = Math.floor(max);
    if (high < low) {
      throw new Error(`Invalid integer range: min=${min}, max=${max}`);
    }
    return low + Math.floor(nextRandom() * (high - low + 1));
  }

  const normalized = min + nextRandom() * (max - min);
  return normalized;
}

function generateValue(descriptor: ShapeDescriptor, state: GenerationState): unknown {
  switch (descriptor.type) {
    case "string": {
      const prefix = descriptor.prefix ?? "Lorem ipsum";
      return `${prefix} ${state.entityKey} #${state.index}`;
    }
    case "number": {
      const min = descriptor.min ?? 0;
      const max = descriptor.max ?? 10_000;
      const integer = descriptor.integer ?? true;
      return numberInRange(state.nextRandom, min, max, integer);
    }
    case "boolean": {
      return state.index % 2 === 0;
    }
    case "literal": {
      return descriptor.value;
    }
    case "array": {
      const min = descriptor.minLength ?? 1;
      const max = descriptor.maxLength ?? 3;
      const length =
        descriptor.length ??
        numberInRange(state.nextRandom, min, Math.max(min, max), true);
      const values = [];
      for (let i = 0; i < length; i += 1) {
        values.push(
          generateValue(descriptor.item, {
            ...state,
            path: `${state.path}[${i}]`,
          }),
        );
      }
      return values;
    }
    case "object": {
      const output: Record<string, unknown> = {};
      const optional = new Set(descriptor.optional ?? []);
      for (const [key, value] of Object.entries(descriptor.fields)) {
        if (optional.has(key) && state.nextRandom() < 0.2) {
          continue;
        }
        output[key] = generateValue(value, {
          ...state,
          path: state.path ? `${state.path}.${key}` : key,
        });
      }
      return output;
    }
  }
}

function applyOverrides<Row extends Record<string, unknown>>(
  row: Row,
  overrides: GeneratorOverrides<Row> | undefined,
  state: GenerationState,
): Row {
  if (!overrides) {
    return row;
  }

  const nextRow = { ...row };
  for (const [key, override] of Object.entries(overrides)) {
    if (!override) {
      continue;
    }
    (nextRow as any)[key] = override({
      index: state.index,
      entityKey: state.entityKey,
      route: state.route,
      nextRandom: state.nextRandom,
    });
  }

  return nextRow;
}

function stripSystemFields<Row extends Record<string, unknown>>(row: Row): Row {
  const nextRow = { ...row };
  delete (nextRow as any)._id;
  delete (nextRow as any)._creationTime;
  return nextRow;
}

export function generateRows<Row extends Record<string, unknown>>(
  entity: DevPanelEntityConfig<any, Row>,
  route: RouteContext,
  count: number,
  seed: string | undefined,
): Row[] {
  const rows: Row[] = [];
  const baseSeed = seed ?? "default-seed";

  for (let index = 0; index < count; index += 1) {
    const nextRandom = createRandom(
      `${route.pathname}:${entity.key}:${baseSeed}:${index}`,
    );

    const state: GenerationState = {
      index,
      entityKey: entity.key,
      path: "",
      route,
      nextRandom,
    };

    const generated = generateValue(entity.docShape, state);
    if (!generated || typeof generated !== "object" || Array.isArray(generated)) {
      throw new Error(
        `Entity ${entity.key} must use an object docShape for row generation.`,
      );
    }

    const withOverrides = applyOverrides(
      generated as Row,
      entity.generators,
      state,
    );
    rows.push(stripSystemFields(withOverrides));
  }

  return rows;
}

export function hashScope(scope: unknown): string {
  return String(hashString(JSON.stringify(scope)));
}
