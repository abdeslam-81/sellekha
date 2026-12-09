-- Commandes des mécaniciens (pro, B2B) et des clients (B2C) chez les magasins.

ALTER TABLE users ADD COLUMN company text;     -- nom du garage pour un pro
ALTER TABLE users ADD COLUMN wilaya text;

CREATE TABLE orders (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number       text NOT NULL UNIQUE,
  buyer_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id  uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  store_id     uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('B2B','B2C')),
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','ready','delivered','refused','cancelled')),
  delivery     text NOT NULL CHECK (delivery IN ('pickup','delivery')),
  address      text,
  phone        text NOT NULL,
  note         text,
  store_note   text,
  total        int NOT NULL,
  sale_id      uuid REFERENCES sales(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_store_idx ON orders(store_id, created_at DESC);
CREATE INDEX orders_buyer_idx ON orders(buyer_id, created_at DESC);

CREATE TABLE order_lines (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  part_id     uuid REFERENCES parts(id) ON DELETE SET NULL,
  ref         text NOT NULL,
  name        text NOT NULL,
  qty         int NOT NULL CHECK (qty > 0),
  unit_price  int NOT NULL CHECK (unit_price >= 0)
);
CREATE INDEX order_lines_order_idx ON order_lines(order_id);

-- La vente créée quand le magasin accepte une commande garde sa trace.
ALTER TABLE sales ADD COLUMN order_id uuid REFERENCES orders(id) ON DELETE SET NULL;
