create table groups (
  id text primary key,
  title text not null,
  lead text not null,
  sort_order integer not null
);

create table items (
  id text primary key,
  title text not null,
  detail text,
  category text not null,
  group_id text references groups(id) on delete set null,
  list text not null check (list in ('active', 'on_hold')),
  sort_order integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table board_meta (
  id integer primary key check (id = 1),
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);

create index items_list_sort_idx on items (list, sort_order);
create index items_group_idx on items (group_id);

insert into groups (id, title, lead, sort_order) values
  ('jenny-christian', 'Jenny & Christian', 'Värdar', 1),
  ('cecilia', 'Cecilia', 'Vego', 2),
  ('maggan-janne', 'Maggan & Janne', 'Gäster', 3),
  ('eva-per', 'Eva & Per', 'Gäster', 4);

insert into items (id, title, detail, category, group_id, list, sort_order) values
  ('dricka', 'Dricka', null, 'Dryck', 'jenny-christian', 'active', 1),
  ('agghalvor', 'Ägghalvor', null, 'Kallt', 'jenny-christian', 'active', 2),
  ('smor', 'Smör', null, 'Tillbehör', 'jenny-christian', 'active', 3),
  ('vego-ratter', 'Alla veganska och vegetariska rätter', null, 'Vego', 'cecilia', 'active', 4),
  ('kottbullar', 'Köttbullar', null, 'Varmt', null, 'active', 10),
  ('prinskorv', 'Prinskorv', null, 'Varmt', null, 'active', 11),
  ('potatisgratang', 'Potatisgratäng', null, 'Varmt', null, 'active', 12),
  ('revbensspjall', 'Revbensspjäll', null, 'Varmt', null, 'active', 13),
  ('stuvad-gronkal', 'Stuvad grönkål', null, 'Varmt', null, 'active', 14),
  ('risgrynsgrot', 'Risgrynsgröt', null, 'Varmt', null, 'active', 15),
  ('julskinka', 'Julskinka', 'Inklusive julsenap', 'Kött', null, 'active', 16),
  ('majviar', 'Majviar', 'Vispad grädde, olika kaviarer (t.ex. Kalles kaviar) och nedklippt gräslök', 'Kallt', null, 'active', 17),
  ('sill', 'Sill', null, 'Kallt', null, 'active', 18),
  ('lax', 'Gravad eller kallrökt lax', 'Med hovmästarsås', 'Kallt', null, 'active', 19),
  ('rodbetssallad', 'Rödbetssallad', null, 'Kallt', null, 'active', 20),
  ('ost', 'Ost', 'T.ex. cheddar eller edamer', 'Kallt', null, 'active', 21),
  ('brod', 'Bröd', 'Vörtbröd, knäckebröd och barkis', 'Bröd', null, 'active', 22),
  ('gronkalschips', 'Grönkålschips', null, 'Tillbehör', null, 'active', 23),
  ('ris-a-la-malta', 'Ris à la Malta', null, 'Dessert', null, 'active', 24),
  ('janssons', 'Janssons frestelse', null, 'Varmt', null, 'on_hold', 30),
  ('kokt-potatis', 'Kokt potatis', null, 'Tillbehör', null, 'on_hold', 31),
  ('rodkal-brysselkal', 'Eventuellt rödkål eller brysselkål', null, 'Tillbehör', null, 'on_hold', 32);

insert into board_meta (id, revision) values (1, 1);
