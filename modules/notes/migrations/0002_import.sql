-- an import of notes from another service: uploaded in pieces, read in the worker, shown to the owner, then applied
CREATE TABLE import_job (
  id uuid PRIMARY KEY DEFAULT uuidv7(),
  user_id uuid NOT NULL,
  source text NOT NULL CHECK (source IN ('keep', 'telegram')),
  file_name text NOT NULL,
  bytes integer NOT NULL CHECK (bytes > 0),
  chunks integer NOT NULL CHECK (chunks > 0),
  status text NOT NULL DEFAULT 'uploading'
    CHECK (status IN ('uploading', 'queued', 'ready', 'applying', 'done', 'failed')),
  error_code text,
  found integer NOT NULL DEFAULT 0,
  known integer NOT NULL DEFAULT 0,
  created integer NOT NULL DEFAULT 0,
  trashed integer NOT NULL DEFAULT 0,
  empty integer NOT NULL DEFAULT 0,
  attachments integer NOT NULL DEFAULT 0,
  broken integer NOT NULL DEFAULT 0,
  created_at timestamptz(3) NOT NULL DEFAULT now(),
  updated_at timestamptz(3) NOT NULL DEFAULT now()
);

CREATE INDEX import_job_user_id_created_at_idx ON import_job (user_id, created_at DESC);

-- the uploaded file until it has been read
CREATE TABLE import_chunk (
  import_id uuid NOT NULL REFERENCES import_job (id) ON DELETE CASCADE,
  n integer NOT NULL CHECK (n >= 0),
  data bytea NOT NULL,
  PRIMARY KEY (import_id, n)
);

-- what the file holds, waiting for the owner's yes
CREATE TABLE import_item (
  import_id uuid NOT NULL REFERENCES import_job (id) ON DELETE CASCADE,
  position integer NOT NULL,
  key text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  pinned boolean NOT NULL,
  archived boolean NOT NULL,
  created_at timestamptz(3) NOT NULL,
  updated_at timestamptz(3) NOT NULL,
  PRIMARY KEY (import_id, position),
  UNIQUE (import_id, key)
);

-- everything ever imported: the next export of the same service adds only what is new, and a note the owner deleted
-- stays deleted, so the row outlives it
CREATE TABLE imported_key (
  user_id uuid NOT NULL,
  source text NOT NULL,
  key text NOT NULL,
  note_id uuid NOT NULL,
  created_at timestamptz(3) NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, source, key)
);
