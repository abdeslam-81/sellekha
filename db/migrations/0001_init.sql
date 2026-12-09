-- Sellekha : schéma initial (PostgreSQL). Montants en dinars entiers (DA).

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  phone         text,
  full_name     text NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('client','magasin','livreur','pro','admin')),
  locale        text NOT NULL DEFAULT 'fr' CHECK (locale IN ('fr','ar','en')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id          text PRIMARY KEY,            -- SHA-256 du jeton, jamais le jeton lui-même
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_idx ON sessions(user_id);

CREATE TABLE login_attempts (
  key           text PRIMARY KEY,
  count         int NOT NULL DEFAULT 0,
  window_start  timestamptz NOT NULL DEFAULT now()
);

-- Freemium : la gestion de magasin est gratuite ; les autres espaces ont 3 mois d'essai puis abonnement mensuel (Slick Pay).
CREATE TABLE subscriptions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  space          text NOT NULL CHECK (space IN ('magasin','client','livreur','pro','marketplace')),
  status         text NOT NULL CHECK (status IN ('free','trial','active','expired')),
  trial_ends_at  timestamptz,
  paid_until     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, space)
);

CREATE TABLE businesses (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        text NOT NULL,
  sales_mode  text NOT NULL DEFAULT 'both' CHECK (sales_mode IN ('b2c','b2b','both')),
  wilaya      text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX businesses_owner_idx ON businesses(owner_id);

CREATE TABLE stores (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  code         text NOT NULL,
  name         text NOT NULL,
  wilaya       text,
  commune      text,
  phone        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, code)
);

CREATE TABLE suppliers (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name         text NOT NULL,
  kind         text,
  city         text,
  phone        text,
  website      text,
  lead_days    int,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE parts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  ref          text NOT NULL,
  name         text NOT NULL,
  category     text,
  brand        text,
  mfr_ref      text,
  buy_price    int CHECK (buy_price >= 0),
  b2b_price    int CHECK (b2b_price >= 0),
  b2c_price    int CHECK (b2c_price >= 0),
  min_qty      int NOT NULL DEFAULT 0 CHECK (min_qty >= 0),
  supplier_id  uuid REFERENCES suppliers(id) ON DELETE SET NULL,
  condition    text NOT NULL DEFAULT 'new' CHECK (condition IN ('new','used','refurb','unknown')),
  location     text,
  source_url   text,
  note         text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, ref)
);

CREATE TABLE part_vehicles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  part_id    uuid NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
  make       text,
  model      text,
  engine     text,
  year_from  int,
  year_to    int
);
CREATE INDEX part_vehicles_part_idx ON part_vehicles(part_id);

CREATE TABLE stock (
  part_id   uuid NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
  store_id  uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  qty       int NOT NULL DEFAULT 0 CHECK (qty >= 0),
  PRIMARY KEY (part_id, store_id)
);

CREATE TABLE movements (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  part_id      uuid NOT NULL REFERENCES parts(id) ON DELETE CASCADE,
  store_id     uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('in','out','transfer','count','sale')),
  qty          int NOT NULL,              -- variation pour store_id (négative = sortie)
  to_store_id  uuid REFERENCES stores(id) ON DELETE SET NULL,
  unit_price   int,
  note         text,
  user_id      uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX movements_store_idx ON movements(store_id, created_at DESC);
CREATE INDEX movements_to_store_idx ON movements(to_store_id, created_at DESC);

CREATE TABLE sales (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  store_id     uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  number       text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('B2C','B2B')),
  payment      text NOT NULL CHECK (payment IN ('cash','slickpay','transfer','credit')),
  customer     text,
  phone        text,
  total        int NOT NULL,
  margin       int NOT NULL DEFAULT 0,
  user_id      uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, number)
);
CREATE INDEX sales_store_idx ON sales(store_id, created_at DESC);

CREATE TABLE sale_lines (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id     uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  part_id     uuid REFERENCES parts(id) ON DELETE SET NULL,
  ref         text NOT NULL,
  name        text NOT NULL,
  qty         int NOT NULL CHECK (qty > 0),
  unit_price  int NOT NULL CHECK (unit_price >= 0),
  buy_price   int NOT NULL DEFAULT 0
);
CREATE INDEX sale_lines_sale_idx ON sale_lines(sale_id);
