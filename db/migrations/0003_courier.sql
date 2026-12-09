-- Livreurs : une commande en livraison peut être prise par un livreur, récupérée au magasin puis livrée.
ALTER TABLE orders ADD COLUMN courier_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN courier_status text CHECK (courier_status IN ('assigned','picked_up','delivered'));
ALTER TABLE orders ADD COLUMN picked_up_at timestamptz;
ALTER TABLE orders ADD COLUMN delivered_at timestamptz;
CREATE INDEX orders_courier_idx ON orders(courier_id, created_at DESC);
