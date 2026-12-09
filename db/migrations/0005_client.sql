-- Espace client : magasins sponsorisés, montage par un mécanicien (à domicile ou à l'atelier).

ALTER TABLE stores ADD COLUMN sponsored_until timestamptz;

ALTER TABLE orders ADD COLUMN service text NOT NULL DEFAULT 'none' CHECK (service IN ('none','install_home','install_workshop'));
ALTER TABLE orders ADD COLUMN mechanic_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN mechanic_status text CHECK (mechanic_status IN ('requested','accepted','declined','done'));
ALTER TABLE orders ADD COLUMN appointment_at timestamptz;
CREATE INDEX orders_mechanic_idx ON orders(mechanic_id, created_at DESC);
