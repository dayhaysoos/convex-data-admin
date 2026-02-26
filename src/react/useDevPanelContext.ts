import { useContext } from "react";
import { DevPanelContext, type DevPanelContextValue } from "./context.js";

export function useDevPanelContext(): DevPanelContextValue {
  const value = useContext(DevPanelContext);
  if (!value) {
    throw new Error("useDevPanelContext must be used inside DevPanelProvider.");
  }
  return value;
}
