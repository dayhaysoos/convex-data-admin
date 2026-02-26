# Convex Dev Panel Component Plan

_Last updated: 2026-02-25_

## Objective

Build a reusable Convex + React dev tooling package that enables route-scoped data population, row editing, and scoped deletion from the localhost app UI, with strict safeguards so it never works in production.

## Source Reference

- Convex component authoring docs: <https://docs.convex.dev/components/authoring>

## Confirmed Product Decisions

- Safety: require both an explicit env flag and a deployment allowlist.
- Framework support: React-framework agnostic; no hard dependency on React Router or Next router APIs.
- Packaging: structured for npm publishing.
- Populate: deterministic bulk generation.
- Edit: row-level editing with JSON editor fallback.
- Delete: scoped by route/filter function, not global by default.
- Chunking defaults: chunk size `100`; schedule async when requested count is greater than `500`.
- Deterministic strings: `Lorem ipsum ...` pattern.
- Panel visibility: visible by default; user can hide it.
- Route/entity ownership: app integrator defines all route/entity access.
- Auth: local admin auth required when auth is enabled.
- Delete mode: configurable per entity (`hard`, `soft`, or both).
- Operation logs: persist a small history.

## High-Level Architecture

Use a hybrid package:

1. Convex component for orchestration metadata and operation history.
2. App-side Convex wrappers for actual table mutation/list/query handlers.
3. React panel package for UI.

Important boundary:

- Component does **not** directly mutate app tables.
- App explicitly registers handlers/endpoints per entity and route.
- Component/wrappers coordinate execution and logging.

## Package Layout (NPM-Ready)

- `src/component/convex.config.ts`
- `src/component/schema.ts`
- `src/component/runs.ts`
- `src/server/config.ts`
- `src/server/guards.ts`
- `src/server/matcher.ts`
- `src/server/generator.ts`
- `src/server/makeDevPanelAPI.ts`
- `src/react/DevPanelProvider.tsx`
- `src/react/DevPanel.tsx`
- `src/react/routeAdapter.ts`
- `src/test.ts`

Expected exports:

- `.`
- `./react`
- `./convex.config.js`
- `./_generated/component.js`
- `./test`

## Integration Contract (App-Owned Configuration)

App supplies route/entity config with:

- Route patterns (supports dynamic params like `/users/:userId`).
- Entity key/label.
- Scope resolver from route and query params.
- Operations:
  - `list`
  - `createMany`
  - `updateOne`
  - `deleteScoped`
- Shape descriptor or validator metadata for deterministic generation and edit validation.
- Generator overrides for special fields (especially foreign keys and IDs).
- Delete mode config per entity (`hard`, `soft`, `both`).
- Limits (`maxPopulate`, `chunkSize`, `scheduleAbove`).

## Safety Model (Fail Closed)

Backend checks (all required):

- `CONVEX_DEV_PANEL_ENABLED === "1"` (or configured flag).
- Deployment name matches allowlist regex (default includes only dev deployments).
- `authorizeAdmin` passes for read/write/destructive operations.

Frontend checks (all required):

- Explicit frontend enable flag.
- Localhost host allowlist (`localhost`, `127.0.0.1`, `::1` by default).

If any check fails:

- Panel does not render or operations hard-fail with deterministic errors.

## Route/Framework Agnostic Strategy

- Panel accepts a route adapter:
  - `getPathname(): string`
  - `subscribe(listener): unsubscribe`
- Provide default browser adapter based on `window.location` and history events.
- Allow optional adapters for React Router / Next / Remix without requiring them.

## Deterministic Generation Rules (v1)

Seed composition:

- `pathname + entity + runSeed + index`

Defaults:

- `string`: `"Lorem ipsum <entity> #<index>"`
- `number`: deterministic sequence.
- `boolean`: deterministic alternating pattern.
- `array`/`object`: deterministic recursive fill.

Constraints:

- `_id` and `_creationTime` excluded from generated payload.
- Unresolved foreign keys require explicit generator override or resolver.
- Generator throws clear config error if required fields are missing.

## Operation Behavior

Populate:

- Validate route/entity permission.
- Resolve scoped context.
- Generate deterministic docs.
- Write in chunks of `100`.
- If count is greater than `500`, schedule async batches and report progress.

Edit:

- Route-scoped row list.
- Select row.
- JSON editor fallback for patch.
- Validate patch before `updateOne`.

Delete:

- Always scope via route-derived filter.
- Execute `deleteScoped` with entity-configured mode (`hard`/`soft`).
- Never perform implicit global delete.

## UI Specification

Bottom-docked panel:

- Visible by default.
- Collapse/hide toggle with local persistence.
- Shows current route and allowed entities.
- Inputs: count, optional seed.
- Actions: populate, update row, delete scoped.
- Destructive confirmation step for delete.
- Progress and recent run status shown inline.

## Operation History Persistence

Persist small run history in component table:

- operation type
- entity
- route snapshot
- actor ID
- requested count
- processed count
- status (`running`, `success`, `failed`)
- error details (if failed)
- timestamps
- optional scope hash

Retention:

- Keep latest N runs (default `200`).
- Prune oldest on insert/finish.

## Testing Plan

Unit tests:

- route matcher plus dynamic params
- deterministic generator stability
- guard checks (env, deployment, admin auth)
- delete scoping guarantees

Integration tests (`convex-test`):

- registered entity operations execute with scope
- chunking and scheduling thresholds
- history persistence and pruning

UI tests:

- panel gating by env/local host
- route-scoped entity visibility
- edit JSON flow
- destructive confirmation behavior

## Build and Publish Workflow

Development watchers:

1. `convex codegen --component-dir ./src/component --watch`
2. package build watch (`tsup`/`tsc`)
3. example app `convex dev --typecheck-components`

Publishing readiness:

- expose required entrypoints
- include README with quickstart
- include `./test` helper export

## Milestone Tracker

- [x] M1: scaffold package structure and component config
- [x] M2: define app config DSL and type-safe contract
- [x] M3: implement safety guards and authorization hooks
- [x] M4: implement route matching with dynamic params
- [x] M5: implement deterministic generator and overrides
- [x] M6: implement populate/delete/update wrappers and chunking
- [x] M7: implement operation history persistence and pruning
- [x] M8: build React panel and route adapter API
- [x] M9: add tests (unit, integration, UI smoke)
- [x] M10: publish docs and example integration

## Future Enhancements (Post-v1)

- AI-assisted data generation mode (optional, non-deterministic)
- saved operation presets per route/entity
- CSV/JSON import for deterministic templated seeding
- richer per-field form editor beyond JSON fallback
