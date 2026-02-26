import { useMutation, useQuery } from "convex/react";
import { DevPanel, DevPanelProvider, useDevPanelContext } from "../../src/react/index.js";

const api = {
  todos: {
    listForRoute: "todos:listForRoute",
    addOne: "todos:addOne",
    toggleDone: "todos:toggleDone",
  },
  devPanel: {
    capabilities: "devPanel:capabilities",
    listRows: "devPanel:listRows",
    populate: "devPanel:populate",
    updateRow: "devPanel:updateRow",
    deleteScoped: "devPanel:deleteScoped",
    runHistory: "devPanel:runHistory",
  },
} as const;

const ROUTES = [
  "/todos?list=default",
  "/todos?list=backlog",
  "/users/alice?list=default",
  "/users/bob?list=default",
];

function isLocalhost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function navigate(path: string) {
  window.history.pushState({}, "", path);
}

function PageContent() {
  const { route } = useDevPanelContext();
  const addOne = useMutation(api.todos.addOne as any);
  const toggleDone = useMutation(api.todos.toggleDone as any);

  const todos = useQuery(api.todos.listForRoute as any, {
    pathname: route.pathname,
    search: route.search,
    limit: 100,
  }) as any[] | undefined;

  return (
    <main className="app-shell">
      <header className="hero">
        <p className="eyebrow">Local Convex playground</p>
        <h1>Dev Panel Example</h1>
        <p>
          Switch route context, then use the panel to populate, edit, and clear route-scoped data.
        </p>
        <div className="route-grid">
          {ROUTES.map((routePath) => {
            const active = `${route.pathname}${route.search}` === routePath;
            return (
              <button
                type="button"
                className={active ? "route-chip active" : "route-chip"}
                key={routePath}
                onClick={() => navigate(routePath)}
              >
                {routePath}
              </button>
            );
          })}
        </div>
      </header>

      <section className="panel">
        <div className="panel-header">
          <h2>Current Route</h2>
          <code>{route.pathname || "/"}{route.search}</code>
        </div>
        <div className="panel-actions">
          <button
            type="button"
            onClick={() =>
              addOne({
                pathname: route.pathname,
                search: route.search,
                text: "Manually added todo",
              })
            }
          >
            Add One Todo Manually
          </button>
        </div>

        <ul className="todo-list">
          {(todos ?? []).map((todo) => (
            <li key={todo._id} className="todo-item">
              <label>
                <input
                  type="checkbox"
                  checked={todo.done}
                  onChange={() => toggleDone({ id: todo._id })}
                />
                <span>{todo.text}</span>
              </label>
              <small>
                priority {todo.priority} - list {todo.listKey} - user {todo.userKey}
              </small>
            </li>
          ))}
          {todos?.length === 0 ? (
            <li className="empty">No todos yet. Use the Dev Panel to populate data.</li>
          ) : null}
        </ul>
      </section>
    </main>
  );
}

export function App() {
  const enabled =
    import.meta.env.DEV &&
    import.meta.env.VITE_DEV_PANEL_ENABLED === "1" &&
    isLocalhost(window.location.hostname);

  return (
    <DevPanelProvider enabled={enabled}>
      <PageContent />
      <DevPanel api={api.devPanel as any} />
    </DevPanelProvider>
  );
}
