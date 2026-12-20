CREATE TABLE ping_log (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  text text NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT now()
);

CREATE INDEX ping_log_user_id_created_at_idx ON ping_log (user_id, created_at DESC);
