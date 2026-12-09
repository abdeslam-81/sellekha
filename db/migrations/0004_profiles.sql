-- Profils détaillés (mécanicien, livreur), fichiers (photos, diplômes) et avis.

-- Fichiers envoyés par les utilisateurs. Les images sont ré-encodées côté serveur
-- (métadonnées GPS supprimées) avant d'arriver ici.
CREATE TABLE files (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('avatar','photo','diploma','vehicle')),
  mime        text NOT NULL CHECK (mime IN ('image/webp','application/pdf')),
  size        int  NOT NULL,
  data        bytea NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX files_user_idx ON files(user_id, kind);

CREATE TABLE profiles (
  user_id           uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  avatar_id         uuid REFERENCES files(id) ON DELETE SET NULL,
  headline          text,
  bio               text,
  birth_year        int CHECK (birth_year BETWEEN 1940 AND 2015),
  commune           text,
  languages         text[] NOT NULL DEFAULT '{}',
  experience_years  int CHECK (experience_years BETWEEN 0 AND 60),
  -- Mécanicien
  specialties       text[] NOT NULL DEFAULT '{}',
  car_brands        text[] NOT NULL DEFAULT '{}',
  workshop_name     text,
  workshop_address  text,
  hours             text,
  mobile            boolean NOT NULL DEFAULT false,   -- se déplace chez le client
  towing            boolean NOT NULL DEFAULT false,   -- dépannage / remorquage
  -- Livreur
  vehicle_type      text CHECK (vehicle_type IN ('moto','voiture','fourgon','camion')),
  vehicle_brand     text,
  vehicle_model     text,
  vehicle_year      int CHECK (vehicle_year BETWEEN 1970 AND 2030),
  capacity_kg       int CHECK (capacity_kg BETWEEN 0 AND 40000),
  license           text,
  zones             text[] NOT NULL DEFAULT '{}',
  availability      text,
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- Diplômes, stages et expériences ("chez qui", où, quand).
CREATE TABLE trainings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('diploma','internship','job')),
  title       text NOT NULL,
  org         text,
  city        text,
  start_year  int CHECK (start_year BETWEEN 1950 AND 2035),
  end_year    int CHECK (end_year BETWEEN 1950 AND 2035),
  file_id     uuid REFERENCES files(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX trainings_user_idx ON trainings(user_id);

-- Avis étoilés. Sur une commande livrée (magasin, livreur) ou directement sur un mécanicien.
CREATE TABLE reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id    uuid REFERENCES orders(id) ON DELETE CASCADE,
  user_id     uuid REFERENCES users(id) ON DELETE CASCADE,   -- livreur ou mécanicien noté
  store_id    uuid REFERENCES stores(id) ON DELETE CASCADE,  -- magasin noté
  rating      int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CHECK ((user_id IS NULL) <> (store_id IS NULL)),
  CHECK (user_id IS NULL OR user_id <> author_id)
);
CREATE UNIQUE INDEX reviews_order_user_uq  ON reviews(author_id, order_id, user_id)  WHERE order_id IS NOT NULL AND user_id IS NOT NULL;
CREATE UNIQUE INDEX reviews_order_store_uq ON reviews(author_id, order_id, store_id) WHERE order_id IS NOT NULL AND store_id IS NOT NULL;
CREATE UNIQUE INDEX reviews_direct_uq      ON reviews(author_id, user_id)            WHERE order_id IS NULL;
CREATE INDEX reviews_user_idx  ON reviews(user_id, created_at DESC);
CREATE INDEX reviews_store_idx ON reviews(store_id, created_at DESC);
