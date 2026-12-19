export const CATEGORIES = [
  "Varmt",
  "Kött",
  "Kallt",
  "Bröd",
  "Tillbehör",
  "Dessert",
  "Dryck",
  "Vego",
] as const;

export type Category = (typeof CATEGORIES)[number];
export type ItemList = "active" | "on_hold";

export type Group = {
  id: string;
  title: string;
  lead: string;
  sortOrder: number;
};

export type Item = {
  id: string;
  title: string;
  detail: string | null;
  category: Category;
  groupId: string | null;
  list: ItemList;
  sortOrder: number;
  updatedAt: string;
};

export type Board = {
  revision: number;
  updatedAt: string;
  groups: Group[];
  items: Item[];
};

export const MAX_ITEMS = 150;
export const MAX_TITLE = 80;
export const MAX_DETAIL = 400;
