import type { DevPanelEntityConfig } from "./config.js";

export type EntityMatch = {
  entity: DevPanelEntityConfig<any, any>;
  pattern: string;
  params: Record<string, string>;
};

function normalizePathname(input: string): string {
  if (!input) {
    return "/";
  }

  const withLeadingSlash = input.startsWith("/") ? input : `/${input}`;
  if (withLeadingSlash.length > 1 && withLeadingSlash.endsWith("/")) {
    return withLeadingSlash.slice(0, -1);
  }
  return withLeadingSlash;
}

export function matchRoutePattern(
  routePattern: string,
  pathname: string,
): Record<string, string> | null {
  const normalizedPattern = normalizePathname(routePattern);
  const normalizedPath = normalizePathname(pathname);

  if (normalizedPattern === "*") {
    return {};
  }

  const patternSegments = normalizedPattern.split("/").filter(Boolean);
  const pathSegments = normalizedPath.split("/").filter(Boolean);

  const wildcardIndex = patternSegments.indexOf("*");
  const hasWildcard = wildcardIndex >= 0;

  if (!hasWildcard && patternSegments.length !== pathSegments.length) {
    return null;
  }

  if (hasWildcard && pathSegments.length < wildcardIndex) {
    return null;
  }

  const params: Record<string, string> = {};
  const checkLength = hasWildcard ? wildcardIndex : patternSegments.length;

  for (let i = 0; i < checkLength; i += 1) {
    const patternSegment = patternSegments[i];
    const pathSegment = pathSegments[i];

    if (patternSegment.startsWith(":")) {
      params[patternSegment.slice(1)] = decodeURIComponent(pathSegment);
      continue;
    }

    if (patternSegment !== pathSegment) {
      return null;
    }
  }

  if (hasWildcard) {
    params["*"] = pathSegments.slice(wildcardIndex).join("/");
  }

  return params;
}

export function findEntitiesForPath(
  entities: DevPanelEntityConfig<any, any>[],
  pathname: string,
): EntityMatch[] {
  const matches: EntityMatch[] = [];

  for (const entity of entities) {
    for (const routePattern of entity.routePatterns) {
      const params = matchRoutePattern(routePattern, pathname);
      if (params) {
        matches.push({
          entity,
          pattern: routePattern,
          params,
        });
      }
    }
  }

  return matches;
}

export function findEntityByKeyForPath(
  entities: DevPanelEntityConfig<any, any>[],
  pathname: string,
  entityKey: string,
): EntityMatch | null {
  const matches = findEntitiesForPath(entities, pathname);
  return matches.find((match) => match.entity.key === entityKey) ?? null;
}
