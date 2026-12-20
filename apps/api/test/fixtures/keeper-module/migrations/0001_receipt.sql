CREATE TABLE receipt (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  photo_id uuid,
  photo_bytes integer
);
