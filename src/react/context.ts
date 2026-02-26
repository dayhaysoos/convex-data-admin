import { createContext } from "react";
import type { RouteSnapshot } from "./routeAdapter.js";

export type DevPanelContextValue = {
  enabled: boolean;
  route: RouteSnapshot;
};

export const DevPanelContext = createContext<DevPanelContextValue | null>(null);
