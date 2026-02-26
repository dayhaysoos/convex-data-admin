import type { FunctionReference } from "convex/server";
import { useMutation, useQuery } from "convex/react";
import { useEffect, useMemo, useState } from "react";
import { useDevPanelContext } from "./useDevPanelContext.js";

type DevPanelApiRefs = {
  capabilities: FunctionReference<"query">;
  listRows: FunctionReference<"query">;
  populate: FunctionReference<"mutation">;
  updateRow: FunctionReference<"mutation">;
  deleteScoped: FunctionReference<"mutation">;
  runHistory: FunctionReference<"query">;
};

type DevPanelProps = {
  api: DevPanelApiRefs;
  title?: string;
  defaultCount?: number;
};

type EntityInfo = {
  key: string;
  label: string;
  deleteMode: "hard" | "soft" | "both";
};

type RowRecord = {
  id: string;
  doc: Record<string, unknown>;
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function DevPanel({
  api,
  title = "Convex Dev Panel",
  defaultCount = 10,
}: DevPanelProps) {
  const { enabled, route } = useDevPanelContext();
  const [visible, setVisible] = useState(true);
  const [selectedEntity, setSelectedEntity] = useState("");
  const [count, setCount] = useState(defaultCount);
  const [seed, setSeed] = useState("default-seed");
  const [selectedRowId, setSelectedRowId] = useState("");
  const [patchText, setPatchText] = useState("{}");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const capabilityArgs = enabled
    ? {
        pathname: route.pathname,
        search: route.search,
      }
    : ("skip" as any);

  const capabilities = useQuery(api.capabilities as any, capabilityArgs as any);
  const entities = useMemo(() => {
    return ((capabilities?.entities ?? []) as EntityInfo[]).sort((a, b) =>
      a.label.localeCompare(b.label),
    );
  }, [capabilities]);

  useEffect(() => {
    if (entities.length === 0) {
      setSelectedEntity("");
      return;
    }

    if (!entities.some((entity) => entity.key === selectedEntity)) {
      setSelectedEntity(entities[0].key);
    }
  }, [entities, selectedEntity]);

  const listArgs = enabled && selectedEntity
    ? {
        pathname: route.pathname,
        search: route.search,
        entityKey: selectedEntity,
        limit: 20,
      }
    : ("skip" as any);

  const listed = useQuery(api.listRows as any, listArgs as any);
  const rows = useMemo(() => {
    const source = listed?.rows ?? listed ?? [];
    if (!Array.isArray(source)) {
      return [] as RowRecord[];
    }

    return source
      .map((entry: any, index: number) => {
        if (entry && typeof entry === "object" && "id" in entry && "doc" in entry) {
          return {
            id: String(entry.id),
            doc: (entry.doc ?? {}) as Record<string, unknown>,
          };
        }

        if (entry && typeof entry === "object" && "_id" in entry) {
          const { _id, _creationTime, ...doc } = entry;
          return {
            id: String(_id),
            doc: doc as Record<string, unknown>,
          };
        }

        return {
          id: `row-${index}`,
          doc: (entry ?? {}) as Record<string, unknown>,
        };
      })
      .slice(0, 20);
  }, [listed]);

  const runHistory = useQuery(
    api.runHistory as any,
    enabled ? { limit: 10 } : ("skip" as any),
  ) as any[] | undefined;

  const populate = useMutation(api.populate as any);
  const updateRow = useMutation(api.updateRow as any);
  const deleteScoped = useMutation(api.deleteScoped as any);

  useEffect(() => {
    if (!selectedRowId) {
      return;
    }

    const row = rows.find((entry) => entry.id === selectedRowId);
    if (!row) {
      return;
    }

    setPatchText(JSON.stringify(row.doc, null, 2));
  }, [rows, selectedRowId]);

  if (!enabled) {
    return null;
  }

  if (!visible) {
    return (
      <button
        type="button"
        onClick={() => setVisible(true)}
        style={{
          position: "fixed",
          bottom: 16,
          right: 16,
          zIndex: 1000,
          borderRadius: 999,
          border: "1px solid #c6ced8",
          background: "#ffffff",
          padding: "8px 12px",
          fontSize: 12,
          cursor: "pointer",
        }}
      >
        Open Dev Panel
      </button>
    );
  }

  const selectedEntityConfig = entities.find((entity) => entity.key === selectedEntity);

  return (
    <section
      style={{
        position: "fixed",
        left: 16,
        right: 16,
        bottom: 16,
        zIndex: 1000,
        border: "1px solid #d6dbe4",
        borderRadius: 12,
        background: "#f7f9fc",
        boxShadow: "0 10px 28px rgba(0, 0, 0, 0.16)",
        padding: 12,
        fontFamily: "Menlo, Monaco, Consolas, monospace",
        fontSize: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          marginBottom: 8,
        }}
      >
        <strong>{title}</strong>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span>{route.pathname || "/"}</span>
          <button
            type="button"
            onClick={() => setVisible(false)}
            style={{
              border: "1px solid #c6ced8",
              borderRadius: 8,
              background: "#ffffff",
              padding: "4px 8px",
              cursor: "pointer",
            }}
          >
            Hide
          </button>
        </div>
      </div>

      {entities.length === 0 ? (
        <div>No entities configured for this route.</div>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr 2fr auto auto auto",
              gap: 8,
              alignItems: "center",
              marginBottom: 8,
            }}
          >
            <select
              value={selectedEntity}
              onChange={(event) => {
                setSelectedEntity(event.target.value);
                setSelectedRowId("");
                setPatchText("{}");
              }}
            >
              {entities.map((entity) => (
                <option key={entity.key} value={entity.key}>
                  {entity.label}
                </option>
              ))}
            </select>

            <input
              type="number"
              min={1}
              value={count}
              onChange={(event) => setCount(Number(event.target.value))}
            />

            <input
              type="text"
              value={seed}
              onChange={(event) => setSeed(event.target.value)}
              placeholder="seed"
            />

            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                if (!selectedEntity) {
                  return;
                }

                setBusy(true);
                setMessage("");
                try {
                  const result = await populate({
                    pathname: route.pathname,
                    search: route.search,
                    entityKey: selectedEntity,
                    count,
                    seed,
                  });
                  setMessage(`Populate complete: ${result.inserted} rows inserted.`);
                } catch (error) {
                  setMessage(`Populate failed: ${getErrorMessage(error)}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Populate
            </button>

            <button
              type="button"
              disabled={busy || !selectedEntity}
              onClick={async () => {
                if (!selectedEntity) {
                  return;
                }

                const token =
                  typeof window === "undefined"
                    ? ""
                    : window.prompt("Type DELETE to confirm scoped delete") ?? "";
                if (token !== "DELETE") {
                  return;
                }

                setBusy(true);
                setMessage("");
                try {
                  const mode = selectedEntityConfig?.deleteMode === "soft" ? "soft" : "hard";
                  const result = await deleteScoped({
                    pathname: route.pathname,
                    search: route.search,
                    entityKey: selectedEntity,
                    mode,
                  });
                  setMessage(`Delete complete: ${result.deleted} rows deleted.`);
                } catch (error) {
                  setMessage(`Delete failed: ${getErrorMessage(error)}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Delete Scoped
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 8,
            }}
          >
            <div
              style={{
                border: "1px solid #d6dbe4",
                borderRadius: 8,
                background: "#ffffff",
                maxHeight: 220,
                overflow: "auto",
                padding: 8,
              }}
            >
              <strong>Rows</strong>
              {rows.length === 0 ? (
                <div style={{ marginTop: 6 }}>No rows returned.</div>
              ) : (
                <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0 }}>
                  {rows.map((row) => (
                    <li key={row.id} style={{ marginBottom: 4 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRowId(row.id);
                          setPatchText(JSON.stringify(row.doc, null, 2));
                        }}
                        style={{
                          width: "100%",
                          textAlign: "left",
                          border: "1px solid #d6dbe4",
                          borderRadius: 6,
                          background:
                            selectedRowId === row.id ? "#e8f0ff" : "#ffffff",
                          padding: "4px 6px",
                          cursor: "pointer",
                        }}
                      >
                        {row.id}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div
              style={{
                border: "1px solid #d6dbe4",
                borderRadius: 8,
                background: "#ffffff",
                padding: 8,
              }}
            >
              <strong>JSON Patch</strong>
              <textarea
                value={patchText}
                onChange={(event) => setPatchText(event.target.value)}
                rows={9}
                style={{
                  width: "100%",
                  marginTop: 6,
                  resize: "vertical",
                  fontFamily: "inherit",
                  fontSize: 12,
                }}
              />
              <button
                type="button"
                disabled={busy || !selectedEntity || !selectedRowId}
                onClick={async () => {
                  if (!selectedEntity || !selectedRowId) {
                    return;
                  }

                  let patch: unknown;
                  try {
                    patch = JSON.parse(patchText);
                  } catch {
                    setMessage("Patch is not valid JSON.");
                    return;
                  }

                  setBusy(true);
                  setMessage("");
                  try {
                    await updateRow({
                      pathname: route.pathname,
                      search: route.search,
                      entityKey: selectedEntity,
                      id: selectedRowId,
                      patch,
                    });
                    setMessage(`Updated row ${selectedRowId}.`);
                  } catch (error) {
                    setMessage(`Update failed: ${getErrorMessage(error)}`);
                  } finally {
                    setBusy(false);
                  }
                }}
                style={{ marginTop: 6 }}
              >
                Update Row
              </button>
            </div>
          </div>

          <div style={{ marginTop: 8 }}>
            <strong>Recent runs</strong>
            <div style={{ maxHeight: 100, overflow: "auto", marginTop: 4 }}>
              {(runHistory ?? []).map((run: any) => (
                <div key={run._id}>
                  {run.operation} {run.entityKey} {run.status} ({run.processedCount})
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {message ? <div style={{ marginTop: 8 }}>{message}</div> : null}
    </section>
  );
}
