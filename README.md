# convex-dev-panel

Route-scoped local dev panel for Convex apps.

## What is in this repo

- Component package source:
  - `src/component` (component schema and run history)
  - `src/server` (route matching, deterministic generators, safety guards, API wrapper)
  - `src/react` (framework-agnostic route adapter and panel UI)
- A runnable example app:
  - `convex/` (example backend)
  - `example/` (example React + Vite frontend)

## Current status

This implementation currently supports:

- strict backend safety checks:
  - env flag (`CONVEX_DEV_PANEL_ENABLED=1`)
  - deployment allowlist (`^dev:`)
  - app-provided admin authorization callback
- deterministic bulk generation for route-scoped entities
- dynamic route params (`/users/:userId`) via route pattern matching
- row-level updates with JSON patch editing
- scoped delete with `hard`/`soft` mode rules
- persisted operation run history

## Run the example

1. Install dependencies:

   ```bash
   npm install
   ```

2. Start Convex and Vite together:

   ```bash
   npm run example:dev
   ```

3. Open `http://localhost:5173`.

Notes:

- `npm run example:dev` first runs:
  - `npx convex env set CONVEX_DEV_PANEL_ENABLED 1`
  - then starts Vite with `VITE_DEV_PANEL_ENABLED=1`
- Deployment allowlist in the example auto-includes the currently configured deployment name.
- On first run, Convex may ask you to configure or select a project/deployment.
- The panel renders only when all frontend checks pass:
  - `import.meta.env.DEV`
  - `VITE_DEV_PANEL_ENABLED=1`
  - localhost host check

### Troubleshooting: "Cannot prompt for input in non-interactive terminals"

If you previously saw this error, it came from running `convex dev` in a subprocess that did not allow interactive prompts.

Use this flow instead:

1. Run `npm run example:dev` directly in your terminal.
2. Complete any Convex setup prompts.
3. Keep that process running while you use the example app.

### Troubleshooting: "Convex Dev Panel disabled"

If backend logs say the panel is disabled, set the env var on your selected dev deployment:

```bash
npx convex env set CONVEX_DEV_PANEL_ENABLED 1
```

Then restart:

```bash
npm run example:dev
```

## Minimal vertical slice (implemented in example)

- Route patterns: `/todos`, `/users/:userId`
- One entity: `todos`
- Scoped operations:
  - `list`
  - `createMany`
  - `updateOne`
  - `deleteScoped`
- Panel mounted at app root through:
  - `DevPanelProvider`
  - `DevPanel`

## Testing

This repo uses:

- `vitest` as the test runner
- `convex-test` for backend integration tests in `convex/`

Run tests:

```bash
npm run test:run
```

Run the live backend integration test (executes against your configured dev deployment):

```bash
npm run test:live
```

Current integration coverage focuses on behavior rather than TypeScript typing:

- route scoping for todos (`convex/todos.integration.test.ts`)
- scoped mutation safety and delete boundaries (`convex/devSeeders.integration.test.ts`)
- backend guardrails (env + deployment + auth checks) (`src/server/guards.integration.test.ts`)
- component-boundary path via deployed API (`tests/live/devPanel.live.integration.test.ts`)

Note: `convex-test` does not currently support the nested `runUdf` syscall path used by component-boundary `ctx.runMutation` calls. That path is covered by `npm run test:live` instead.

## Known limitations (intentional for first pass)

- populate chunking is synchronous inside one mutation path
- async scheduled chunk processing for very large inserts is not wired yet
- package publishing workflow still needs final polish

## Follow-up backlog

- generator integer ranges currently treat `max` as exclusive when `integer: true` (for example `min: 1, max: 5` yields `1..4`)

## License

MIT
