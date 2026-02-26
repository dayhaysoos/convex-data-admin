import {
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  createBrowserRouteAdapter,
  type RouteAdapter,
} from "./routeAdapter.js";
import { DevPanelContext } from "./context.js";

type DevPanelProviderProps = {
  children: ReactNode;
  routeAdapter?: RouteAdapter;
  enabled?: boolean;
};

export function DevPanelProvider({
  children,
  routeAdapter,
  enabled = true,
}: DevPanelProviderProps) {
  const adapter = useMemo(() => routeAdapter ?? createBrowserRouteAdapter(), [routeAdapter]);
  const route = useSyncExternalStore(
    adapter.subscribe,
    adapter.getSnapshot,
    adapter.getSnapshot,
  );

  const value = useMemo(
    () => ({
      enabled,
      route,
    }),
    [enabled, route],
  );

  return (
    <DevPanelContext.Provider value={value}>{children}</DevPanelContext.Provider>
  );
}
