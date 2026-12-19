"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { FirRow, Snowfall } from "@/components/WinterDecor";
import {
  CATEGORIES,
  type Board as BoardData,
  type Category,
  type Group,
  type Item,
  type ItemList,
} from "@/lib/types";

const STORAGE_KEY = "julknytkalas-group";
const POLL_MS = 2500;

type View = "alla" | "kvar" | "sallskap";

type Draft = {
  id?: string;
  title: string;
  detail: string;
  category: Category;
  groupId: string;
  list: ItemList;
};

const emptyDraft = (groupId = ""): Draft => ({
  title: "",
  detail: "",
  category: "Varmt",
  groupId,
  list: "active",
});

async function readBoard(response: Response): Promise<BoardData> {
  const data = (await response.json()) as BoardData & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || "Något gick fel.");
  }
  return data;
}

const groupListeners = new Set<() => void>();

function subscribeGroup(onStoreChange: () => void) {
  groupListeners.add(onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    groupListeners.delete(onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

function readStoredGroup() {
  return window.localStorage.getItem(STORAGE_KEY) ?? "";
}

function writeStoredGroup(id: string) {
  if (id) window.localStorage.setItem(STORAGE_KEY, id);
  else window.localStorage.removeItem(STORAGE_KEY);
  groupListeners.forEach((listener) => listener());
}

function formatUpdated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return "";
  return new Intl.DateTimeFormat("sv-SE", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function Board({
  initialBoard,
  accessToken,
}: {
  initialBoard: BoardData;
  accessToken?: string;
}) {
  const [board, setBoard] = useState<BoardData>(initialBoard);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("alla");
  const myGroup = useSyncExternalStore(subscribeGroup, readStoredGroup, () => "");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Item | null>(null);
  const [saving, setSaving] = useState(false);

  const authHeaders = useCallback(
    (extra?: HeadersInit): HeadersInit => {
      const headers = new Headers(extra);
      if (accessToken) headers.set("x-board-token", accessToken);
      return headers;
    },
    [accessToken],
  );

  const load = useCallback(async (silent = false) => {
    try {
      const next = await readBoard(
        await fetch("/api/board", { cache: "no-store", headers: authHeaders() }),
      );
      setBoard((current) => (current && current.revision === next.revision ? current : next));
      if (!silent) setError(null);
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Kunde inte hämta listan.");
    }
  }, [authHeaders]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    const id = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load]);

  const groups = useMemo(() => board?.groups ?? [], [board]);
  const items = useMemo(() => board?.items ?? [], [board]);
  const activeItems = items.filter((item) => item.list === "active");
  const holdItems = items.filter((item) => item.list === "on_hold");
  const unassigned = activeItems.filter((item) => !item.groupId);

  const groupById = useMemo(() => {
    return new Map(groups.map((group) => [group.id, group]));
  }, [groups]);

  function rememberGroup(id: string) {
    writeStoredGroup(id);
  }

  async function mutate(path: string, init: RequestInit, itemId?: string) {
    setBusyId(itemId ?? "board");
    setError(null);
    try {
      const next = await readBoard(
        await fetch(path, { ...init, headers: authHeaders(init.headers) }),
      );
      setBoard(next);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ändringen sparades inte.");
      await load(true);
      return false;
    } finally {
      setBusyId(null);
    }
  }

  async function assign(item: Item, groupId: string | null) {
    await mutate(
      `/api/items/${item.id}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ groupId }),
      },
      item.id,
    );
  }

  async function move(item: Item, list: ItemList) {
    await mutate(
      `/api/items/${item.id}`,
      {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ list }),
      },
      item.id,
    );
  }

  async function saveDraft(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    setSaving(true);
    const payload = {
      title: draft.title,
      detail: draft.detail,
      category: draft.category,
      groupId: draft.groupId || null,
      list: draft.list,
    };
    const ok = draft.id
      ? await mutate(`/api/items/${draft.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        })
      : await mutate("/api/items", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
    setSaving(false);
    if (ok) setDraft(null);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const ok = await mutate(`/api/items/${pendingDelete.id}`, { method: "DELETE" }, pendingDelete.id);
    if (ok) setPendingDelete(null);
  }

  const myGroupTitle = myGroup ? groupById.get(myGroup)?.title : null;

  return (
    <div className="page">
      <Snowfall page />
      <header className="hero">
        <div className="hero-lights" aria-hidden="true" />
        <Snowfall />
        <div className="hero-ornament" aria-hidden="true">
          <svg viewBox="0 0 220 36" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M10 18H84M136 18H210" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1" />
            <path d="M58 18C66 12 73 11 81 18C73 25 66 24 58 18Z" fill="currentColor" fillOpacity="0.18" />
            <path d="M162 18C154 12 147 11 139 18C147 25 154 24 162 18Z" fill="currentColor" fillOpacity="0.18" />
            <circle cx="48" cy="18" r="2.2" fill="currentColor" fillOpacity="0.6" />
            <circle cx="172" cy="18" r="2.2" fill="currentColor" fillOpacity="0.6" />
            <path
              d="M110 2L113.8 12.2L124 8L117.8 16.2L128 18L117.8 19.8L124 28L113.8 23.8L110 34L106.2 23.8L96 28L102.2 19.8L92 18L102.2 16.2L96 8L106.2 12.2L110 2Z"
              fill="currentColor"
            />
          </svg>
        </div>
        <p className="eyebrow">Hemma hos Jenny & Christian</p>
        <h1>Julknytkalas 2026</h1>
        <p className="lede">
          Fyra sällskap delar på julbordet — välj vad ni tar med, så ser alla ändringarna direkt.
        </p>
        <div className="hero-meta">
          <span>4 sällskap</span>
          <span>{unassigned.length} kvar att fördela</span>
          <span>Uppdaterad {formatUpdated(board.updatedAt)}</span>
        </div>
        <FirRow className="hero-fir" />
      </header>

      <section className="toolbar" aria-label="Snabbval">
        <label className="field">
          <span>Jag är från…</span>
          <select value={myGroup} onChange={(event) => rememberGroup(event.target.value)}>
            <option value="">Välj sällskap</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.title}
              </option>
            ))}
          </select>
        </label>
        <div className="filters" role="tablist" aria-label="Visa">
          {(
            [
              ["alla", "Alla"],
              ["kvar", "Kvar att fördela"],
              ["sallskap", "Per sällskap"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              className={view === id ? "chip active" : "chip"}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="primary add-inline"
          onClick={() => setDraft(emptyDraft(myGroup))}
        >
          Lägg till rätt
        </button>
      </section>

      {error ? (
        <p className="banner" role="alert">
          {error}
        </p>
      ) : null}

      <>
          {view !== "kvar" ? (
            <section className="section">
              <div className="section-head">
                <h2>Sällskapen</h2>
                <p>Vem tar med vad just nu</p>
              </div>
              <div className="group-grid">
                {groups.map((group) => (
                  <GroupCard
                    key={group.id}
                    group={group}
                    items={activeItems.filter((item) => item.groupId === group.id)}
                    mine={myGroup === group.id}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {view === "sallskap" ? (
            <section className="section">
              <div className="section-head">
                <h2>Fördelat per sällskap</h2>
                <p>Byt ansvar direkt på varje rätt</p>
              </div>
              {groups.map((group) => {
                const claimed = activeItems.filter((item) => item.groupId === group.id);
                return (
                  <div key={group.id} className="stack">
                    <h3>
                      {group.title}
                      <span>{group.lead}</span>
                    </h3>
                    {claimed.length === 0 ? (
                      <p className="empty">Inte bestämt än</p>
                    ) : (
                      claimed.map((item) => (
                        <DishCard
                          key={item.id}
                          item={item}
                          groups={groups}
                          myGroup={myGroup}
                          busy={busyId === item.id}
                          onAssign={assign}
                          onEdit={() =>
                            setDraft({
                              id: item.id,
                              title: item.title,
                              detail: item.detail ?? "",
                              category: item.category,
                              groupId: item.groupId ?? "",
                              list: item.list,
                            })
                          }
                          onMove={move}
                          onDelete={() => setPendingDelete(item)}
                        />
                      ))
                    )}
                  </div>
                );
              })}
              <div className="stack">
                <h3>
                  Ingen ansvarig än
                  <span>{unassigned.length} punkter</span>
                </h3>
                {unassigned.length === 0 ? (
                  <p className="empty">Allt aktivt är fördelat.</p>
                ) : (
                  unassigned.map((item) => (
                    <DishCard
                      key={item.id}
                      item={item}
                      groups={groups}
                      myGroup={myGroup}
                      busy={busyId === item.id}
                      onAssign={assign}
                      onEdit={() =>
                        setDraft({
                          id: item.id,
                          title: item.title,
                          detail: item.detail ?? "",
                          category: item.category,
                          groupId: item.groupId ?? "",
                          list: item.list,
                        })
                      }
                      onMove={move}
                      onDelete={() => setPendingDelete(item)}
                    />
                  ))
                )}
              </div>
            </section>
          ) : (
            <section className="section">
              <div className="section-head">
                <h2>{view === "kvar" ? "Kvar att fördela" : "Julbordet"}</h2>
                <p>
                  {view === "kvar"
                    ? `${unassigned.length} punkter utan ansvarig än`
                    : `${activeItems.length} aktiva rätter och tillbehör`}
                </p>
              </div>
              {(view === "kvar" ? unassigned : activeItems).length === 0 ? (
                <p className="empty">
                  {view === "kvar" ? "Inget kvar att fördela just nu." : "Inga rätter på listan än."}
                </p>
              ) : (
                (view === "kvar" ? unassigned : activeItems).map((item) => (
                  <DishCard
                    key={item.id}
                    item={item}
                    groups={groups}
                    myGroup={myGroup}
                    busy={busyId === item.id}
                    onAssign={assign}
                    onEdit={() =>
                      setDraft({
                        id: item.id,
                        title: item.title,
                        detail: item.detail ?? "",
                        category: item.category,
                        groupId: item.groupId ?? "",
                        list: item.list,
                      })
                    }
                    onMove={move}
                    onDelete={() => setPendingDelete(item)}
                  />
                ))
              )}
            </section>
          )}

          {view !== "kvar" ? (
            <section className="section hold">
              <div className="section-head">
                <h2>Avvaktar tills ni vet mer</h2>
                <p>Flytta tillbaka när ni har bestämt er</p>
              </div>
              {holdItems.length === 0 ? (
                <p className="empty">Inget ligger på vänt just nu.</p>
              ) : (
                holdItems.map((item) => (
                  <DishCard
                    key={item.id}
                    item={item}
                    groups={groups}
                    myGroup={myGroup}
                    busy={busyId === item.id}
                    onAssign={assign}
                    onEdit={() =>
                      setDraft({
                        id: item.id,
                        title: item.title,
                        detail: item.detail ?? "",
                        category: item.category,
                        groupId: item.groupId ?? "",
                        list: item.list,
                      })
                    }
                    onMove={move}
                    onDelete={() => setPendingDelete(item)}
                  />
                ))
              )}
            </section>
          ) : null}
      </>

      {draft ? (
        <div className="overlay" role="presentation" onClick={() => setDraft(null)}>
          <form
            className="sheet"
            onClick={(event) => event.stopPropagation()}
            onSubmit={saveDraft}
          >
            <h2>{draft.id ? "Ändra rätt" : "Ny rätt eller tillbehör"}</h2>
            <label className="field">
              <span>Namn</span>
              <input
                required
                maxLength={80}
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                placeholder="Till exempel köttbullar"
              />
            </label>
            <label className="field">
              <span>Kategori</span>
              <select
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value as Category })}
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Anteckning</span>
              <textarea
                maxLength={400}
                rows={3}
                value={draft.detail}
                onChange={(event) => setDraft({ ...draft, detail: event.target.value })}
                placeholder="Valfritt, till exempel ingredienser"
              />
            </label>
            <label className="field">
              <span>Ansvarig</span>
              <select
                value={draft.groupId}
                onChange={(event) => setDraft({ ...draft, groupId: event.target.value })}
              >
                <option value="">Ingen ansvarig än</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Lista</span>
              <select
                value={draft.list}
                onChange={(event) => setDraft({ ...draft, list: event.target.value as ItemList })}
              >
                <option value="active">På julbordet</option>
                <option value="on_hold">Avvaktar tills ni vet mer</option>
              </select>
            </label>
            <div className="sheet-actions">
              <button type="button" className="ghost" onClick={() => setDraft(null)}>
                Avbryt
              </button>
              <button type="submit" className="primary" disabled={saving}>
                {saving ? "Sparar…" : "Spara"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {pendingDelete ? (
        <div className="overlay" role="presentation" onClick={() => setPendingDelete(null)}>
          <div className="sheet" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <h2>Ta bort {pendingDelete.title}?</h2>
            <p className="lede">Rätten försvinner från listan för alla. Det går inte att ångra.</p>
            <div className="sheet-actions">
              <button type="button" className="ghost" onClick={() => setPendingDelete(null)}>
                Behåll
              </button>
              <button type="button" className="danger" onClick={() => void confirmDelete()}>
                Ta bort
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <FirRow className="page-fir" />
      <footer className="foot">
        <p>
          Ändringar sparas automatiskt
          {myGroupTitle ? ` · du tar från ${myGroupTitle}` : ""}.
        </p>
        <p className="god-jul">God jul och ett gott nytt år ❄</p>
      </footer>
    </div>
  );
}

function GroupCard({ group, items, mine }: { group: Group; items: Item[]; mine: boolean }) {
  const roleClass =
    group.lead === "Värdar" ? "role-host" : group.lead === "Vego" ? "role-vego" : "role-guest";
  return (
    <article className={`group-card ${roleClass}${mine ? " mine" : ""}`}>
      <p className="lead">{group.lead}</p>
      <h3>{group.title}</h3>
      {items.length === 0 ? (
        <p className="empty">Inte bestämt än</p>
      ) : (
        <ul>
          {items.map((item) => (
            <li key={item.id}>{item.title}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

function DishCard({
  item,
  groups,
  myGroup,
  busy,
  onAssign,
  onEdit,
  onMove,
  onDelete,
}: {
  item: Item;
  groups: Group[];
  myGroup: string;
  busy: boolean;
  onAssign: (item: Item, groupId: string | null) => Promise<void>;
  onEdit: () => void;
  onMove: (item: Item, list: ItemList) => Promise<void>;
  onDelete: () => void;
}) {
  const assigned = groups.find((group) => group.id === item.groupId);
  return (
    <article className={item.list === "on_hold" ? "dish hold-dish" : "dish"}>
      <div className="dish-top">
        <p className="lead">{item.category}</p>
        <h3>{item.title}</h3>
        {item.detail ? <p className="detail">{item.detail}</p> : null}
        <p className="assignee">{assigned ? assigned.title : "Ingen ansvarig än"}</p>
      </div>
      <div className="dish-actions">
        {myGroup && item.groupId !== myGroup && item.list === "active" ? (
          <button
            type="button"
            className="primary compact"
            disabled={busy}
            onClick={() => void onAssign(item, myGroup)}
          >
            Jag tar den
          </button>
        ) : null}
        <label className="assign">
          <span className="sr-only">Ansvarig för {item.title}</span>
          <select
            value={item.groupId ?? ""}
            disabled={busy}
            onChange={(event) => void onAssign(item, event.target.value || null)}
          >
            <option value="">Ingen ansvarig än</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.title}
              </option>
            ))}
          </select>
        </label>
        <div className="row-actions">
          <button type="button" className="ghost compact" onClick={onEdit}>
            Ändra
          </button>
          <button
            type="button"
            className="ghost compact"
            disabled={busy}
            onClick={() => void onMove(item, item.list === "active" ? "on_hold" : "active")}
          >
            {item.list === "active" ? "Avvakta" : "Tillbaka till listan"}
          </button>
          <button type="button" className="ghost compact danger-text" onClick={onDelete}>
            Ta bort
          </button>
        </div>
      </div>
    </article>
  );
}
