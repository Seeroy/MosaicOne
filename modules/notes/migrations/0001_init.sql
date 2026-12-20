CREATE TABLE note (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  pinned boolean NOT NULL DEFAULT false,
  archived_at timestamptz(3),
  created_at timestamptz(3) NOT NULL DEFAULT now(),
  updated_at timestamptz(3) NOT NULL DEFAULT now()
);

-- the list: pinned first, then the latest edited
CREATE INDEX note_user_id_listing_idx ON note (user_id, archived_at, pinned DESC, updated_at DESC);
