export type RouteSnapshot = {
  pathname: string;
  search: string;
};

export type RouteAdapter = {
  getSnapshot: () => RouteSnapshot;
  subscribe: (listener: () => void) => () => void;
};

const NAVIGATION_EVENT = "convex-dev-panel:navigation";

declare global {
  interface Window {
    __convexDevPanelHistoryPatched?: boolean;
  }
}

function canUseDOM() {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function patchHistoryNavigationEvents() {
  if (!canUseDOM()) {
    return;
  }

  if (window.__convexDevPanelHistoryPatched) {
    return;
  }

  window.__convexDevPanelHistoryPatched = true;

  const originalPushState = window.history.pushState.bind(window.history);
  const originalReplaceState = window.history.replaceState.bind(window.history);

  window.history.pushState = (...args) => {
    originalPushState(...args);
    window.dispatchEvent(new Event(NAVIGATION_EVENT));
  };

  window.history.replaceState = (...args) => {
    originalReplaceState(...args);
    window.dispatchEvent(new Event(NAVIGATION_EVENT));
  };
}

function readSnapshot(): RouteSnapshot {
  if (!canUseDOM()) {
    return {
      pathname: "/",
      search: "",
    };
  }

  return {
    pathname: window.location.pathname,
    search: window.location.search,
  };
}

function isSameSnapshot(a: RouteSnapshot, b: RouteSnapshot): boolean {
  return a.pathname === b.pathname && a.search === b.search;
}

export function createBrowserRouteAdapter(): RouteAdapter {
  patchHistoryNavigationEvents();

  let snapshot = readSnapshot();

  return {
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      if (!canUseDOM()) {
        return () => {};
      }

      const onChange = () => {
        const nextSnapshot = readSnapshot();
        if (isSameSnapshot(snapshot, nextSnapshot)) {
          return;
        }
        snapshot = nextSnapshot;
        listener();
      };

      window.addEventListener("popstate", onChange);
      window.addEventListener("hashchange", onChange);
      window.addEventListener(NAVIGATION_EVENT, onChange);

      return () => {
        window.removeEventListener("popstate", onChange);
        window.removeEventListener("hashchange", onChange);
        window.removeEventListener(NAVIGATION_EVENT, onChange);
      };
    },
  };
}
