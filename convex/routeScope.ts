import { v } from "convex/values";

export const scopeValidator = v.object({
  listKey: v.string(),
  userKey: v.string(),
});

export type RouteScope = {
  listKey: string;
  userKey: string;
};

function readSearchValue(
  searchParams: URLSearchParams,
  key: string,
  fallback: string,
): string {
  const raw = searchParams.get(key);
  if (!raw) {
    return fallback;
  }
  return raw;
}

export function resolveScopeFromPath(
  pathname: string,
  search: string | undefined,
): RouteScope {
  const userMatch = pathname.match(/^\/users\/([^/]+)$/);
  const userKey = userMatch ? decodeURIComponent(userMatch[1]) : "global";

  const params = new URLSearchParams(
    search ? (search.startsWith("?") ? search : `?${search}`) : "",
  );

  const listKey = readSearchValue(params, "list", "default");

  return {
    listKey,
    userKey,
  };
}
