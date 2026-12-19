import { sql } from "./db";
import {
  CATEGORIES,
  MAX_DETAIL,
  MAX_ITEMS,
  MAX_TITLE,
  type Board,
  type Category,
  type Group,
  type Item,
  type ItemList,
} from "./types";

type GroupRow = {
  id: string;
  title: string;
  lead: string;
  sort_order: number;
};

type ItemRow = {
  id: string;
  title: string;
  detail: string | null;
  category: string;
  group_id: string | null;
  list: ItemList;
  sort_order: number;
  updated_at: Date | string;
};

type MetaRow = {
  revision: number;
  updated_at: Date | string;
};

function asIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapGroup(row: GroupRow): Group {
  return {
    id: row.id,
    title: row.title,
    lead: row.lead,
    sortOrder: row.sort_order,
  };
}

function mapItem(row: ItemRow): Item {
  return {
    id: row.id,
    title: row.title,
    detail: row.detail,
    category: row.category as Category,
    groupId: row.group_id,
    list: row.list,
    sortOrder: row.sort_order,
    updatedAt: asIso(row.updated_at),
  };
}

export async function getBoard(): Promise<Board> {
  const [meta] = await sql<MetaRow>("select revision, updated_at from board_meta where id = 1");
  const groups = await sql<GroupRow>("select id, title, lead, sort_order from groups order by sort_order");
  const items = await sql<ItemRow>(
    "select id, title, detail, category, group_id, list, sort_order, updated_at from items order by sort_order, title",
  );
  return {
    revision: meta?.revision ?? 0,
    updatedAt: meta ? asIso(meta.updated_at) : new Date(0).toISOString(),
    groups: groups.map(mapGroup),
    items: items.map(mapItem),
  };
}

async function bumpRevision(): Promise<void> {
  await sql("update board_meta set revision = revision + 1, updated_at = now() where id = 1");
}

function cleanText(value: unknown, max: number, field: string): string {
  if (typeof value !== "string") {
    throw new BoardError(`${field} saknas`, 400);
  }
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (trimmed.length === 0) {
    throw new BoardError(`${field} får inte vara tom`, 400);
  }
  if (trimmed.length > max) {
    throw new BoardError(`${field} är för lång`, 400);
  }
  return trimmed;
}

function cleanDetail(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new BoardError("Anteckningen är ogiltig", 400);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > MAX_DETAIL) {
    throw new BoardError("Anteckningen är för lång", 400);
  }
  return trimmed;
}

function cleanCategory(value: unknown): Category {
  if (typeof value !== "string" || !CATEGORIES.includes(value as Category)) {
    throw new BoardError("Välj en giltig kategori", 400);
  }
  return value as Category;
}

function cleanList(value: unknown): ItemList {
  if (value !== "active" && value !== "on_hold") {
    throw new BoardError("Ogiltig lista", 400);
  }
  return value;
}

async function cleanGroupId(value: unknown): Promise<string | null> {
  if (value == null || value === "") return null;
  if (typeof value !== "string") {
    throw new BoardError("Ogiltigt sällskap", 400);
  }
  const rows = await sql<{ id: string }>("select id from groups where id = $1", [value]);
  if (rows.length === 0) {
    throw new BoardError("Sällskapet finns inte", 400);
  }
  return value;
}

export class BoardError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function createItem(input: Record<string, unknown>): Promise<Board> {
  const countRows = await sql<{ count: string | number }>("select count(*)::int as count from items");
  const count = Number(countRows[0]?.count ?? 0);
  if (count >= MAX_ITEMS) {
    throw new BoardError("Det finns redan för många rätter på listan", 400);
  }

  const title = cleanText(input.title, MAX_TITLE, "Namnet");
  const detail = cleanDetail(input.detail);
  const category = cleanCategory(input.category);
  const groupId = await cleanGroupId(input.groupId);
  const list = input.list == null ? "active" : cleanList(input.list);
  const id = crypto.randomUUID();
  const sortRows = await sql<{ max: number | null }>("select max(sort_order) as max from items");
  const sortOrder = Number(sortRows[0]?.max ?? 0) + 1;

  await sql(
    `insert into items (id, title, detail, category, group_id, list, sort_order)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [id, title, detail, category, groupId, list, sortOrder],
  );
  await bumpRevision();
  return getBoard();
}

export async function updateItem(id: string, input: Record<string, unknown>): Promise<Board> {
  if (!id || id.length > 80) {
    throw new BoardError("Ogiltig rätt", 400);
  }
  const existing = await sql<ItemRow>(
    "select id, title, detail, category, group_id, list, sort_order, updated_at from items where id = $1",
    [id],
  );
  if (existing.length === 0) {
    throw new BoardError("Rätten finns inte längre", 404);
  }

  const current = existing[0];
  const title = input.title === undefined ? current.title : cleanText(input.title, MAX_TITLE, "Namnet");
  const detail = input.detail === undefined ? current.detail : cleanDetail(input.detail);
  const category = input.category === undefined ? current.category : cleanCategory(input.category);
  const groupId = input.groupId === undefined ? current.group_id : await cleanGroupId(input.groupId);
  const list = input.list === undefined ? current.list : cleanList(input.list);

  await sql(
    `update items
     set title = $2, detail = $3, category = $4, group_id = $5, list = $6, updated_at = now()
     where id = $1`,
    [id, title, detail, category, groupId, list],
  );
  await bumpRevision();
  return getBoard();
}

export async function deleteItem(id: string): Promise<Board> {
  if (!id || id.length > 80) {
    throw new BoardError("Ogiltig rätt", 400);
  }
  const deleted = await sql<{ id: string }>("delete from items where id = $1 returning id", [id]);
  if (deleted.length === 0) {
    throw new BoardError("Rätten finns inte längre", 404);
  }
  await bumpRevision();
  return getBoard();
}
